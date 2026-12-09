jest.mock('@nestjs/swagger', () => ({
  ApiProperty: () => () => {},
  ApiPropertyOptional: () => () => {},
}));

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { EnrollStudentCommand } from '../../classroom/application/commands/enroll-student/enroll-student.command';
import { ParentInvitationsService } from '../presentation/services/parent-invitations.service';
import {
  ParentInvitationBillingIntervalDto,
  ParentInvitationPricingModeDto,
} from '../presentation/dto/parent-invitation.dto';

describe('ParentInvitationsService', () => {
  const mockPrisma = {
    organizationMembership: { findFirst: jest.fn() },
    organization: { findUnique: jest.fn() },
    classroom: { findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
    studentEnrollment: { count: jest.fn() },
    organizationSubject: { findUnique: jest.fn(), findMany: jest.fn() },
    subscriptionPlan: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
    parentEnrollmentInvitation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    user: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    parentProfile: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    studentProfile: { findFirst: jest.fn() },
    parentSubscription: { upsert: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };

  const mockCommandBus = {
    execute: jest.fn(),
  } as unknown as CommandBus;

  const mockAccountRepo = {
    findByOrgId: jest.fn(),
    save: jest.fn(),
  };

  const mockPaymentGateway = {
    isConfigured: jest.fn().mockReturnValue(true),
    createCustomer: jest.fn(),
    createTuitionSubscriptionIntent: jest.fn(),
    retrieveSubscription: jest.fn(),
  };

  const mockEmailPort = {
    sendEmail: jest.fn(),
  };

  let service: ParentInvitationsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ParentInvitationsService(
      mockPrisma as any,
      mockCommandBus,
      mockAccountRepo as any,
      mockPaymentGateway as any,
      mockEmailPort as any,
    );
  });

  it('hashes raw tokens deterministically and masks emails', () => {
    const hash1 = ParentInvitationsService.hashToken('abc123');
    const hash2 = ParentInvitationsService.hashToken('abc123');
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
    expect(ParentInvitationsService.maskEmail('ada.lovelace@example.com')).toBe(
      'ad*****@example.com',
    );
  });

  it('creates a custom_price invitation, hashes the token, and sends branded email', async () => {
    mockPrisma.organizationMembership.findFirst.mockResolvedValue({
      id: 'mem-1',
      role: 'owner',
    });
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      name: 'Apex Tutoring',
      slug: 'apex',
    });
    mockPrisma.classroom.findFirst.mockResolvedValue({
      id: 'cls-1',
      orgId: 'org-1',
      name: 'Darasimi Math 1-on-1',
      subjectId: 'subj-1',
      status: 'active',
      maxStudents: 1,
      lessonDurationMins: 60,
      recurrenceDayOfWeek: 4,
      recurrenceDaysOfWeek: [4, 6],
      recurrenceStartTime: '17:00',
      recurrenceTimezone: 'America/Toronto',
    });
    mockPrisma.studentEnrollment.count.mockResolvedValue(0);
    mockPrisma.organizationSubject.findUnique.mockResolvedValue({
      name: 'Mathematics',
    });
    mockPrisma.parentEnrollmentInvitation.create.mockImplementation(
      async ({ data }: any) => ({
        ...data,
        sentAt: new Date(),
        lastResentAt: null,
        acceptedAt: null,
        revokedAt: null,
        enrolledStudentId: null,
        subscriptionId: null,
        enrollmentId: null,
        createdAt: new Date(),
      }),
    );
    mockEmailPort.sendEmail.mockResolvedValue(undefined);

    const res = await service.createInvitation('org-1', 'user-admin', {
      inviteeEmail: 'Parent@Example.com',
      inviteeName: 'Mrs. Ade',
      studentNameHint: 'Darasimi',
      classroomId: 'cls-1',
      pricingMode: ParentInvitationPricingModeDto.custom_price,
      priceAmount: 18000,
      currency: 'USD',
      billingInterval: ParentInvitationBillingIntervalDto.monthly,
      lessonsPerWeek: 2,
      selectedFormat: 'one_on_one',
    });

    expect(res.emailSent).toBe(true);
    expect(res.inviteUrl).toContain('/invite/parent/');
    expect(res.invitation.inviteeEmail).toBe('parent@example.com');
    expect(res.invitation.priceAmount).toBe(18000);
    expect(mockEmailPort.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'parent@example.com',
        template: 'parent-enrollment-invite',
      }),
    );
  });

  it('rejects creating an invitation when the target classroom is already full', async () => {
    mockPrisma.organizationMembership.findFirst.mockResolvedValue({ id: 'mem-1' });
    mockPrisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      name: 'Apex Tutoring',
      slug: 'apex',
    });
    mockPrisma.classroom.findFirst.mockResolvedValue({
      id: 'cls-1',
      orgId: 'org-1',
      name: 'Full 1-on-1',
      subjectId: 'subj-1',
      status: 'active',
      maxStudents: 1,
    });
    mockPrisma.studentEnrollment.count.mockResolvedValue(1);

    await expect(
      service.createInvitation('org-1', 'user-admin', {
        inviteeEmail: 'parent@example.com',
        classroomId: 'cls-1',
        pricingMode: ParentInvitationPricingModeDto.waived_offline,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('completes a waived_offline invitation, activates $0 subscription, and auto-enrolls the child', async () => {
    const rawToken = 'valid-token-123';
    const tokenHash = ParentInvitationsService.hashToken(rawToken);
    const future = new Date(Date.now() + 86400000);

    mockPrisma.parentEnrollmentInvitation.findUnique.mockResolvedValue({
      id: 'inv-1',
      orgId: 'org-1',
      subjectId: 'subj-1',
      classroomId: 'cls-1',
      pricingMode: 'waived_offline',
      planId: 'plan-hidden-1',
      priceAmount: 0,
      currency: 'USD',
      billingInterval: 'monthly',
      lessonsPerWeek: 2,
      lessonsPerInterval: 8,
      selectedFormat: 'one_on_one',
      tokenHash,
      status: 'pending',
      expiresAt: future,
    });
    mockPrisma.studentProfile.findFirst.mockResolvedValue({ id: 'student-1' });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'parent-1',
      email: 'parent@example.com',
      firstName: 'Ada',
      lastName: 'Parent',
      userType: 'pending',
      onboardingStatus: 'pending',
    });
    mockPrisma.user.update.mockResolvedValue({});
    mockPrisma.parentProfile.findUnique.mockResolvedValue({
      id: 'pp-1',
      userId: 'parent-1',
      stripeCustomerId: null,
    });
    mockPrisma.subscriptionPlan.findUnique.mockResolvedValue({
      id: 'plan-hidden-1',
      name: 'Direct Invite (Waived)',
    });
    mockPrisma.parentSubscription.upsert.mockResolvedValue({ id: 'sub-1' });
    (mockCommandBus.execute as jest.Mock).mockResolvedValue({ id: 'enroll-1' });
    mockPrisma.parentEnrollmentInvitation.update.mockResolvedValue({});

    const result = await service.completeInvitation(rawToken, 'parent-1', {
      studentId: 'student-1',
    });

    expect(result).toEqual({
      invitationId: 'inv-1',
      status: 'accepted',
      subscriptionId: 'sub-1',
      enrollmentId: 'enroll-1',
      classroomId: 'cls-1',
      studentId: 'student-1',
      alreadyCompleted: false,
    });
    expect(mockCommandBus.execute).toHaveBeenCalledWith(
      expect.any(EnrollStudentCommand),
    );
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'parent-1' },
        data: { userType: 'parent', onboardingStatus: 'completed' },
      }),
    );
  });

  it('rejects completion when selected student does not belong to parent', async () => {
    const rawToken = 'valid-token-456';
    mockPrisma.parentEnrollmentInvitation.findUnique.mockResolvedValue({
      id: 'inv-2',
      orgId: 'org-1',
      status: 'pending',
      expiresAt: new Date(Date.now() + 86400000),
      pricingMode: 'waived_offline',
      priceAmount: 0,
    });
    mockPrisma.studentProfile.findFirst.mockResolvedValue(null);

    await expect(
      service.completeInvitation(rawToken, 'parent-1', {
        studentId: 'someone-elses-child',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
