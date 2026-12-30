import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '@modules/shared';
import { EnrollStudentCommand } from '../../../classroom/application/commands/enroll-student/enroll-student.command';
import { IEmailNotificationPort } from '../../../notifications/domain/ports';
import {
  BillingInterval,
  calculateEnrollmentPrice,
  EnrollmentAcquisitionSource,
  ensureOrgBillingAccount,
  IOrgBillingAccountRepository,
  IPaymentGatewayPort,
  resolvePlatformFeeBps,
  TuitionClassFormat,
} from '../../domain';
import {
  CompleteParentInvitationDto,
  CreateParentInvitationDto,
  ParentInvitationBatchCheckoutDto,
  ParentInvitationBatchCompleteDto,
  ParentInvitationBillingIntervalDto,
  ParentInvitationCheckoutIntentDto,
  ParentInvitationPricingModeDto,
} from '../dto/parent-invitation.dto';

const INTERVAL_WEEKS_MULTIPLIER: Record<string, number> = {
  monthly: 4,
  quarterly: 12,
  annually: 48,
};

const INTERVAL_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  annually: 365,
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface OrgParentDirectoryItem {
  parentUserId: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl: string | null;
  phoneNumber: string | null;
  activeSubscriptionsCount: number;
  totalSubscriptionsCount: number;
  children: Array<{
    studentId: string;
    firstName: string;
    lastName: string;
    gradeLevel: string | null;
    enrollments: Array<{
      enrollmentId: string;
      classroomId: string;
      classroomName: string;
      subjectName: string;
      status: string;
    }>;
  }>;
  joinedAt: Date;
}

export interface ParentInvitationSummaryView {
  id: string;
  orgId: string;
  inviterUserId: string;
  inviteeEmail: string;
  inviteeName: string | null;
  studentNameHint: string | null;
  subjectId: string;
  subjectName: string;
  classroomId: string;
  classroomName: string;
  scheduleSummary: string;
  pricingMode: string;
  planId: string | null;
  priceAmount: number;
  currency: string;
  billingInterval: string;
  lessonsPerWeek: number;
  lessonsPerInterval: number;
  selectedFormat: string;
  personalNote: string | null;
  status: string;
  expiresAt: Date;
  sentAt: Date;
  lastResentAt: Date | null;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  enrolledStudentId: string | null;
  enrolledStudentName: string | null;
  subscriptionId: string | null;
  enrollmentId: string | null;
  createdAt: Date;
}

export interface CreateParentInvitationResult {
  invitation: ParentInvitationSummaryView;
  inviteUrl: string;
  emailSent: boolean;
}

export interface PublicParentAvailablePlan {
  id: string;
  name: string;
  description: string | null;
  priceAmount: number;
  currency: string;
  billingInterval: string;
  lessonsPerWeek: number;
  lessonsPerInterval: number;
  defaultFormat: string;
  allowOneOnOneUpgrade: boolean;
  oneOnOneUpgradeAmount: number;
  allowExtraLessons: boolean;
  maxExtraLessonsPerWeek: number;
  subjectId: string | null;
  appliesToAllSubjects: boolean;
  subjectIds: string[];
  discounts: Array<{
    id: string;
    code: string | null;
    type: string;
    amount: number;
    currency: string | null;
  }>;
}

export interface PublicParentInvitationPreview {
  id: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';
  expiresAt: Date;
  inviteeEmail: string;
  inviteeEmailMasked: string;
  inviteeName: string | null;
  studentNameHint: string | null;
  accountExists: boolean;
  organization: {
    id: string;
    name: string;
    slug: string | null;
    logoUrl: string | null;
  };
  subject: {
    id: string;
    name: string;
  };
  classroom: {
    id: string;
    name: string;
    lessonDurationMins: number;
    maxStudents: number;
    activeStudentCount: number;
    scheduleSummary: string;
    timezone: string;
    startTime: string;
  };
  offer: {
    pricingMode: string;
    planId: string | null;
    priceAmount: number;
    currency: string;
    billingInterval: string;
    lessonsPerWeek: number;
    lessonsPerInterval: number;
    selectedFormat: string;
    personalNote: string | null;
    isFree: boolean;
  };
  availablePlans: PublicParentAvailablePlan[];
}

export interface ParentInvitationCheckoutIntentResult {
  subscriptionId: string;
  stripeSubscriptionId: string;
  clientSecret: string;
  amountMinor: number;
  currency: string;
  appliedPlatformFeeBps: number;
  acquisitionSource: 'direct_invite';
}

export interface CompleteParentInvitationResult {
  invitationId: string;
  status: 'accepted';
  subscriptionId: string;
  enrollmentId: string;
  classroomId: string;
  studentId: string;
  alreadyCompleted: boolean;
}

@Injectable()
export class ParentInvitationsService {
  private readonly logger = new Logger(ParentInvitationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly commandBus: CommandBus,
    private readonly accountRepository: IOrgBillingAccountRepository,
    @Optional()
    @Inject(IPaymentGatewayPort)
    private readonly paymentGateway?: IPaymentGatewayPort,
    @Optional()
    @Inject(IEmailNotificationPort)
    private readonly emailPort?: IEmailNotificationPort,
  ) {}

  static hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken.trim()).digest('hex');
  }

  static generateRawToken(): string {
    return randomBytes(32).toString('hex');
  }

  static maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    if (!local || !domain) return email;
    if (local.length <= 2) return `${local[0] ?? '*'}*@${domain}`;
    return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
  }

  static formatScheduleSummary(classroom: {
    recurrenceDayOfWeek: number;
    recurrenceDaysOfWeek?: unknown;
    recurrenceStartTime: string;
    recurrenceTimezone: string;
    lessonDurationMins: number;
  }): string {
    let days: number[] = [];
    if (Array.isArray(classroom.recurrenceDaysOfWeek)) {
      days = classroom.recurrenceDaysOfWeek
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
    }
    if (days.length === 0 && Number.isInteger(classroom.recurrenceDayOfWeek)) {
      days = [classroom.recurrenceDayOfWeek];
    }
    const dayLabel =
      days.length > 0
        ? days.map((d) => DAY_NAMES[d] ?? `Day ${d}`).join(' & ')
        : 'Weekly';
    return `${dayLabel} at ${classroom.recurrenceStartTime} (${classroom.recurrenceTimezone}) • ${classroom.lessonDurationMins} min`;
  }

  private buildInviteUrl(rawToken: string): string {
    const baseUrl = (
      process.env.FRONTEND_APP_URL ||
      process.env.FRONTEND_URL ||
      process.env.APP_URL ||
      'https://app.eduvia.name.ng'
    ).replace(/\/+$/, '');
    return `${baseUrl}/invite/parent/${rawToken}`;
  }

  private formatPriceLabel(
    priceAmount: number,
    currency: string,
    billingInterval: string,
    pricingMode: string,
  ): string {
    if (pricingMode === 'waived_offline' || priceAmount <= 0) {
      return 'Free / Billed Offline ($0 due online)';
    }
    const major = (priceAmount / 100).toFixed(2);
    const intervalLabel =
      billingInterval === 'annually'
        ? '/ year'
        : billingInterval === 'quarterly'
          ? '/ quarter'
          : '/ month';
    return `${currency.toUpperCase()} ${major} ${intervalLabel}`;
  }

  private async ensureOrgMembershipOrThrow(
    orgId: string,
    userId: string,
  ): Promise<void> {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        orgId,
        userId,
        status: 'active',
      },
      select: { id: true, role: true },
    });
    if (!membership) {
      throw new ForbiddenException(
        'You do not have active access to manage invitations for this organization.',
      );
    }
  }

  private async resolveSubjectName(subjectId: string): Promise<string> {
    const orgSubject = await this.prisma.organizationSubject.findUnique({
      where: { id: subjectId },
      select: { name: true },
    });
    if (orgSubject?.name) return orgSubject.name;
    return 'Tutoring Subject';
  }

  private async sendInviteEmailSafe(params: {
    to: string;
    inviteeName?: string | null;
    orgName: string;
    subjectName: string;
    classroomName: string;
    scheduleSummary: string;
    formatLabel: string;
    priceLabel: string;
    personalNote?: string | null;
    inviteUrl: string;
    expiresAt: Date;
  }): Promise<boolean> {
    if (!this.emailPort) {
      this.logger.warn(
        `Email port unavailable; skipping parent invite email to ${params.to}`,
      );
      return false;
    }

    try {
      await this.emailPort.sendEmail({
        to: params.to,
        subject: `${params.orgName} invited you to enroll in ${params.subjectName}`,
        template: 'parent-enrollment-invite',
        context: {
          inviteeName: params.inviteeName ?? undefined,
          orgName: params.orgName,
          subjectName: params.subjectName,
          classroomName: params.classroomName,
          scheduleSummary: params.scheduleSummary,
          formatLabel: params.formatLabel,
          priceLabel: params.priceLabel,
          personalNote: params.personalNote ?? undefined,
          inviteUrl: params.inviteUrl,
          expiresAt: params.expiresAt.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }),
        },
      });
      return true;
    } catch (err) {
      this.logger.warn(
        `Failed to dispatch parent invite email to ${params.to}: ${(err as Error).message}`,
      );
      return false;
    }
  }

  async createInvitation(
    orgId: string,
    inviterUserId: string,
    dto: CreateParentInvitationDto,
  ): Promise<CreateParentInvitationResult> {
    await this.ensureOrgMembershipOrThrow(orgId, inviterUserId);

    const [org, classroom] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { id: true, name: true, slug: true },
      }),
      this.prisma.classroom.findFirst({
        where: { id: dto.classroomId, orgId },
      }),
    ]);

    if (!org) {
      throw new NotFoundException(`Organization '${orgId}' not found.`);
    }
    if (!classroom) {
      throw new NotFoundException(
        `Classroom '${dto.classroomId}' not found in this organization.`,
      );
    }
    if (classroom.status !== 'active') {
      throw new BadRequestException(
        `Classroom '${classroom.name}' is ${classroom.status} and cannot accept new invitations.`,
      );
    }

    const activeEnrollments = await this.prisma.studentEnrollment.count({
      where: { classroomId: classroom.id, status: 'active' },
    });
    if (activeEnrollments >= classroom.maxStudents) {
      throw new BadRequestException(
        `Classroom '${classroom.name}' is already full (${activeEnrollments}/${classroom.maxStudents} seats). Create a new classroom or increase its capacity first.`,
      );
    }

    const normalizedEmail = dto.inviteeEmail.trim().toLowerCase();
    const existingPending = await this.prisma.parentEnrollmentInvitation.findFirst({
      where: {
        orgId,
        classroomId: classroom.id,
        inviteeEmail: normalizedEmail,
        status: 'pending',
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (existingPending) {
      throw new BadRequestException(
        'An active invitation is already pending for this parent and classroom. Use Resend instead.',
      );
    }

    const subjectId = classroom.subjectId;
    const subjectName = await this.resolveSubjectName(subjectId);

    let planId: string | null = null;
    let priceAmount = 0;
    let currency = (dto.currency || 'USD').toUpperCase();
    let billingInterval: ParentInvitationBillingIntervalDto =
      dto.billingInterval ?? ParentInvitationBillingIntervalDto.monthly;
    let lessonsPerWeek = dto.lessonsPerWeek ?? 2;
    let lessonsPerInterval =
      lessonsPerWeek * (INTERVAL_WEEKS_MULTIPLIER[billingInterval] ?? 4);
    let selectedFormat =
      dto.selectedFormat || (classroom.maxStudents === 1 ? 'one_on_one' : 'group');

    if (dto.pricingMode === ParentInvitationPricingModeDto.existing_plan) {
      if (!dto.planId) {
        throw new BadRequestException(
          'planId is required when pricingMode is existing_plan.',
        );
      }
      const plan = await this.prisma.subscriptionPlan.findFirst({
        where: { id: dto.planId, orgId, isActive: true },
      });
      if (!plan) {
        throw new NotFoundException(
          `Active tuition plan '${dto.planId}' not found in this organization.`,
        );
      }
      planId = plan.id;
      priceAmount = plan.priceAmount;
      currency = plan.currency.toUpperCase();
      billingInterval =
        plan.billingInterval as ParentInvitationBillingIntervalDto;
      lessonsPerWeek = dto.lessonsPerWeek ?? plan.lessonsPerWeek;
      lessonsPerInterval =
        dto.lessonsPerWeek != null
          ? lessonsPerWeek * (INTERVAL_WEEKS_MULTIPLIER[billingInterval] ?? 4)
          : plan.lessonsPerInterval;
      selectedFormat = dto.selectedFormat ?? plan.defaultFormat;
    } else if (dto.pricingMode === ParentInvitationPricingModeDto.custom_price) {
      if (dto.priceAmount == null || dto.priceAmount < 50) {
        throw new BadRequestException(
          'Custom direct-invite price must be at least 50 minor units (e.g. $0.50). For $0 enrollments, choose waived_offline.',
        );
      }
      priceAmount = dto.priceAmount;
    } else {
      // waived_offline
      priceAmount = 0;
    }

    const rawToken = ParentInvitationsService.generateRawToken();
    const tokenHash = ParentInvitationsService.hashToken(rawToken);
    const expiresInDays = dto.expiresInDays ?? 7;
    const expiresAt = new Date(
      Date.now() + expiresInDays * 24 * 60 * 60 * 1000,
    );

    const record = await this.prisma.parentEnrollmentInvitation.create({
      data: {
        id: randomUUID(),
        orgId,
        inviterUserId,
        inviteeEmail: normalizedEmail,
        inviteeName: dto.inviteeName?.trim() || null,
        studentNameHint: dto.studentNameHint?.trim() || null,
        subjectId,
        classroomId: classroom.id,
        pricingMode: dto.pricingMode,
        planId,
        priceAmount,
        currency,
        billingInterval,
        lessonsPerWeek,
        lessonsPerInterval,
        selectedFormat,
        personalNote: dto.personalNote?.trim() || null,
        tokenHash,
        status: 'pending',
        expiresAt,
      },
    });

    const inviteUrl = this.buildInviteUrl(rawToken);
    const scheduleSummary =
      ParentInvitationsService.formatScheduleSummary(classroom);
    const formatLabel =
      selectedFormat === 'one_on_one'
        ? `1-on-1 Private (${lessonsPerWeek}x/week)`
        : `Group Class (${lessonsPerWeek}x/week)`;
    const priceLabel = this.formatPriceLabel(
      priceAmount,
      currency,
      billingInterval,
      dto.pricingMode,
    );

    const emailSent = await this.sendInviteEmailSafe({
      to: normalizedEmail,
      inviteeName: record.inviteeName,
      orgName: org.name,
      subjectName,
      classroomName: classroom.name,
      scheduleSummary,
      formatLabel,
      priceLabel,
      personalNote: record.personalNote,
      inviteUrl,
      expiresAt,
    });

    return {
      invitation: {
        id: record.id,
        orgId: record.orgId,
        inviterUserId: record.inviterUserId,
        inviteeEmail: record.inviteeEmail,
        inviteeName: record.inviteeName,
        studentNameHint: record.studentNameHint,
        subjectId: record.subjectId,
        subjectName,
        classroomId: record.classroomId,
        classroomName: classroom.name,
        scheduleSummary,
        pricingMode: record.pricingMode,
        planId: record.planId,
        priceAmount: record.priceAmount,
        currency: record.currency,
        billingInterval: record.billingInterval,
        lessonsPerWeek: record.lessonsPerWeek,
        lessonsPerInterval: record.lessonsPerInterval,
        selectedFormat: record.selectedFormat,
        personalNote: record.personalNote,
        status: record.status,
        expiresAt: record.expiresAt,
        sentAt: record.sentAt,
        lastResentAt: record.lastResentAt,
        acceptedAt: record.acceptedAt,
        revokedAt: record.revokedAt,
        enrolledStudentId: record.enrolledStudentId,
        enrolledStudentName: null,
        subscriptionId: record.subscriptionId,
        enrollmentId: record.enrollmentId,
        createdAt: record.createdAt,
      },
      inviteUrl,
      emailSent,
    };
  }

  async listOrgParents(
    orgId: string,
    actorUserId: string,
  ): Promise<OrgParentDirectoryItem[]> {
    await this.ensureOrgMembershipOrThrow(orgId, actorUserId);

    // Gather all parent IDs from subscriptions, accepted invitations, and enrolled students in this org
    const [subscriptions, enrollments] = await Promise.all([
      this.prisma.parentSubscription.findMany({
        where: { orgId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.studentEnrollment.findMany({
        where: { orgId },
        include: { classroom: true },
        orderBy: { enrolledAt: 'desc' },
      }),
    ]);

    const enrolledStudentIds = [
      ...new Set([
        ...subscriptions.map((s) => s.studentId),
        ...enrollments.map((e) => e.studentId),
      ]),
    ];

    const studentProfiles =
      enrolledStudentIds.length > 0
        ? await this.prisma.studentProfile.findMany({
            where: { id: { in: enrolledStudentIds } },
          })
        : [];

    const rawParentIds = [
      ...new Set([
        ...subscriptions.map((s) => s.parentId),
        ...studentProfiles.map((sp) => sp.parentId),
      ]),
    ];

    if (rawParentIds.length === 0) {
      return [];
    }

    // `StudentProfile.parentId` stores `ParentProfile.id` whereas subscriptions store `User.id`.
    // Resolve both to canonical `User.id` records so linked children always appear.
    const matchedParentProfiles = await this.prisma.parentProfile.findMany({
      where: {
        OR: [{ userId: { in: rawParentIds } }, { id: { in: rawParentIds } }],
      },
      select: { id: true, userId: true, phoneNumber: true },
    });

    const profileIdToUserId = new Map(
      matchedParentProfiles.map((p) => [p.id, p.userId]),
    );
    const parentIds = [
      ...new Set(
        rawParentIds.map((pid) => profileIdToUserId.get(pid) ?? pid),
      ),
    ];

    const subjectIds = [
      ...new Set(
        enrollments
          .map((e) => e.classroom?.subjectId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    const [parentUsers, studentUsers, subjects] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: parentIds } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          image: true,
          createdAt: true,
        },
      }),
      enrolledStudentIds.length > 0
        ? this.prisma.user.findMany({
            where: { id: { in: enrolledStudentIds } },
            select: { id: true, firstName: true, lastName: true },
          })
        : Promise.resolve([]),
      subjectIds.length > 0
        ? this.prisma.organizationSubject.findMany({
            where: { id: { in: subjectIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);

    const phoneMap = new Map(
      matchedParentProfiles.map((p) => [p.userId, p.phoneNumber ?? null]),
    );
    const profileIdsByUserId = new Map<string, Set<string>>();
    for (const p of matchedParentProfiles) {
      const set = profileIdsByUserId.get(p.userId) ?? new Set<string>();
      set.add(p.id);
      profileIdsByUserId.set(p.userId, set);
    }
    const studentUserMap = new Map(studentUsers.map((u) => [u.id, u]));
    const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

    const enrollmentsByStudent = new Map<
      string,
      Array<{
        enrollmentId: string;
        classroomId: string;
        classroomName: string;
        subjectName: string;
        status: string;
      }>
    >();

    for (const enr of enrollments) {
      const list = enrollmentsByStudent.get(enr.studentId) ?? [];
      list.push({
        enrollmentId: enr.id,
        classroomId: enr.classroomId,
        classroomName: enr.classroom?.name ?? 'Classroom',
        subjectName: enr.classroom?.subjectId
          ? (subjectMap.get(enr.classroom.subjectId) ?? 'Subject')
          : 'Subject',
        status: enr.status,
      });
      enrollmentsByStudent.set(enr.studentId, list);
    }

    return parentUsers.map((parent) => {
      const parentSubs = subscriptions.filter((s) => s.parentId === parent.id);
      const activeSubs = parentSubs.filter(
        (s) => s.status === 'active' || s.status === 'trialing',
      );
      const linkedProfileIds = profileIdsByUserId.get(parent.id);
      const childrenProfiles = studentProfiles.filter(
        (sp) =>
          sp.parentId === parent.id ||
          Boolean(linkedProfileIds?.has(sp.parentId)),
      );

      const earliestSub = parentSubs[parentSubs.length - 1]?.createdAt;

      return {
        parentUserId: parent.id,
        firstName: parent.firstName,
        lastName: parent.lastName,
        email: parent.email,
        avatarUrl: parent.image ?? null,
        phoneNumber: phoneMap.get(parent.id) ?? null,
        activeSubscriptionsCount: activeSubs.length,
        totalSubscriptionsCount: parentSubs.length,
        children: childrenProfiles.map((sp) => {
          const su = studentUserMap.get(sp.id);
          return {
            studentId: sp.id,
            firstName: su?.firstName ?? 'Student',
            lastName: su?.lastName ?? '',
            gradeLevel: sp.gradeLevel ?? null,
            enrollments: enrollmentsByStudent.get(sp.id) ?? [],
          };
        }),
        joinedAt: earliestSub ?? parent.createdAt,
      };
    });
  }

  async listOrgInvitations(
    orgId: string,
    actorUserId: string,
    filters?: { status?: string; classroomId?: string },
  ): Promise<ParentInvitationSummaryView[]> {
    await this.ensureOrgMembershipOrThrow(orgId, actorUserId);

    // Lazily expire past-due pending invitations
    await this.prisma.parentEnrollmentInvitation.updateMany({
      where: {
        orgId,
        status: 'pending',
        expiresAt: { lt: new Date() },
      },
      data: { status: 'expired' },
    });

    const where: Record<string, unknown> = { orgId };
    if (
      filters?.status &&
      ['pending', 'accepted', 'expired', 'revoked'].includes(filters.status)
    ) {
      where.status = filters.status;
    }
    if (filters?.classroomId) {
      where.classroomId = filters.classroomId;
    }

    const rows = await this.prisma.parentEnrollmentInvitation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    if (rows.length === 0) return [];

    const classroomIds = [...new Set(rows.map((r) => r.classroomId))];
    const subjectIds = [...new Set(rows.map((r) => r.subjectId))];
    const studentIds = [
      ...new Set(
        rows
          .map((r) => r.enrolledStudentId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    const [classrooms, subjects, studentUsers] = await Promise.all([
      this.prisma.classroom.findMany({ where: { id: { in: classroomIds } } }),
      this.prisma.organizationSubject.findMany({
        where: { id: { in: subjectIds } },
        select: { id: true, name: true },
      }),
      studentIds.length > 0
        ? this.prisma.user.findMany({
            where: { id: { in: studentIds } },
            select: { id: true, firstName: true, lastName: true },
          })
        : Promise.resolve([]),
    ]);

    const classroomMap = new Map(classrooms.map((c) => [c.id, c]));
    const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
    const studentMap = new Map(
      studentUsers.map((u) => [
        u.id,
        `${u.firstName} ${u.lastName}`.trim() || 'Student',
      ]),
    );

    return rows.map((row) => {
      const classroom = classroomMap.get(row.classroomId);
      return {
        id: row.id,
        orgId: row.orgId,
        inviterUserId: row.inviterUserId,
        inviteeEmail: row.inviteeEmail,
        inviteeName: row.inviteeName,
        studentNameHint: row.studentNameHint,
        subjectId: row.subjectId,
        subjectName: subjectMap.get(row.subjectId) ?? 'Subject',
        classroomId: row.classroomId,
        classroomName: classroom?.name ?? 'Classroom',
        scheduleSummary: classroom
          ? ParentInvitationsService.formatScheduleSummary(classroom)
          : '',
        pricingMode: row.pricingMode,
        planId: row.planId,
        priceAmount: row.priceAmount,
        currency: row.currency,
        billingInterval: row.billingInterval,
        lessonsPerWeek: row.lessonsPerWeek,
        lessonsPerInterval: row.lessonsPerInterval,
        selectedFormat: row.selectedFormat,
        personalNote: row.personalNote,
        status: row.status,
        expiresAt: row.expiresAt,
        sentAt: row.sentAt,
        lastResentAt: row.lastResentAt,
        acceptedAt: row.acceptedAt,
        revokedAt: row.revokedAt,
        enrolledStudentId: row.enrolledStudentId,
        enrolledStudentName: row.enrolledStudentId
          ? (studentMap.get(row.enrolledStudentId) ?? null)
          : null,
        subscriptionId: row.subscriptionId,
        enrollmentId: row.enrollmentId,
        createdAt: row.createdAt,
      };
    });
  }

  async resendInvitation(
    orgId: string,
    invitationId: string,
    actorUserId: string,
  ): Promise<{ inviteUrl: string; expiresAt: Date; emailSent: boolean }> {
    await this.ensureOrgMembershipOrThrow(orgId, actorUserId);

    const existing = await this.prisma.parentEnrollmentInvitation.findFirst({
      where: { id: invitationId, orgId },
    });
    if (!existing) {
      throw new NotFoundException(`Invitation '${invitationId}' not found.`);
    }
    if (existing.status === 'accepted') {
      throw new BadRequestException('Cannot resend an already accepted invitation.');
    }
    if (existing.status === 'revoked') {
      throw new BadRequestException('Cannot resend a revoked invitation.');
    }

    const [org, classroom] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { name: true },
      }),
      this.prisma.classroom.findUnique({ where: { id: existing.classroomId } }),
    ]);

    const rawToken = ParentInvitationsService.generateRawToken();
    const tokenHash = ParentInvitationsService.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.parentEnrollmentInvitation.update({
      where: { id: existing.id },
      data: {
        tokenHash,
        status: 'pending',
        declinedAt: null,
        expiresAt,
        lastResentAt: new Date(),
      },
    });

    const inviteUrl = this.buildInviteUrl(rawToken);
    const subjectName = await this.resolveSubjectName(existing.subjectId);
    const scheduleSummary = classroom
      ? ParentInvitationsService.formatScheduleSummary(classroom)
      : 'Scheduled weekly';

    const emailSent = await this.sendInviteEmailSafe({
      to: existing.inviteeEmail,
      inviteeName: existing.inviteeName,
      orgName: org?.name ?? 'Your Learning Organization',
      subjectName,
      classroomName: classroom?.name ?? 'Classroom',
      scheduleSummary,
      formatLabel:
        existing.selectedFormat === 'one_on_one'
          ? `1-on-1 Private (${existing.lessonsPerWeek}x/week)`
          : `Group Class (${existing.lessonsPerWeek}x/week)`,
      priceLabel: this.formatPriceLabel(
        existing.priceAmount,
        existing.currency,
        existing.billingInterval,
        existing.pricingMode,
      ),
      personalNote: existing.personalNote,
      inviteUrl,
      expiresAt,
    });

    return { inviteUrl, expiresAt, emailSent };
  }

  async revokeInvitation(
    orgId: string,
    invitationId: string,
    actorUserId: string,
  ): Promise<{ id: string; status: 'revoked' }> {
    await this.ensureOrgMembershipOrThrow(orgId, actorUserId);

    const existing = await this.prisma.parentEnrollmentInvitation.findFirst({
      where: { id: invitationId, orgId },
    });
    if (!existing) {
      throw new NotFoundException(`Invitation '${invitationId}' not found.`);
    }
    if (existing.status === 'accepted') {
      throw new BadRequestException(
        'Cannot revoke an invitation that has already been accepted.',
      );
    }

    await this.prisma.parentEnrollmentInvitation.update({
      where: { id: existing.id },
      data: {
        status: 'revoked',
        revokedAt: new Date(),
      },
    });

    return { id: existing.id, status: 'revoked' };
  }

  async getPublicPreview(rawToken: string): Promise<PublicParentInvitationPreview> {
    const tokenHash = ParentInvitationsService.hashToken(rawToken);
    const invitation = await this.prisma.parentEnrollmentInvitation.findUnique({
      where: { tokenHash },
    });
    if (!invitation) {
      throw new NotFoundException(
        'This enrollment invitation link is invalid or has been replaced by a newer link.',
      );
    }

    let status = invitation.status;
    if (status === 'pending' && invitation.expiresAt < new Date()) {
      await this.prisma.parentEnrollmentInvitation.update({
        where: { id: invitation.id },
        data: { status: 'expired' },
      });
      status = 'expired';
    }

    const [org, classroom, subjectName, existingUser, activeStudentCount, orgPlans] =
      await Promise.all([
        this.prisma.organization.findUnique({
          where: { id: invitation.orgId },
          select: { id: true, name: true, slug: true, logoUrl: true },
        }),
        this.prisma.classroom.findUnique({
          where: { id: invitation.classroomId },
        }),
        this.resolveSubjectName(invitation.subjectId),
        this.prisma.user.findUnique({
          where: { email: invitation.inviteeEmail },
          select: { id: true },
        }),
        this.prisma.studentEnrollment.count({
          where: { classroomId: invitation.classroomId, status: 'active' },
        }),
        this.prisma.subscriptionPlan.findMany({
          where: { orgId: invitation.orgId, isActive: true },
          include: { discounts: { where: { isActive: true } } },
          orderBy: { priceAmount: 'asc' },
        }),
      ]);

    if (!org || !classroom) {
      throw new NotFoundException(
        'The organization or classroom for this invitation is no longer available.',
      );
    }

    const nowDate = new Date();
    const availablePlans: PublicParentAvailablePlan[] = orgPlans.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      priceAmount: p.priceAmount,
      currency: p.currency,
      billingInterval: p.billingInterval,
      lessonsPerWeek: p.lessonsPerWeek,
      lessonsPerInterval: p.lessonsPerInterval,
      defaultFormat: p.defaultFormat,
      allowOneOnOneUpgrade: p.allowOneOnOneUpgrade,
      oneOnOneUpgradeAmount: p.oneOnOneUpgradeAmount,
      allowExtraLessons: p.allowExtraLessons,
      maxExtraLessonsPerWeek: p.maxExtraLessonsPerWeek,
      subjectId: p.subjectId,
      appliesToAllSubjects: p.appliesToAllSubjects,
      subjectIds: Array.isArray(p.subjectIds)
        ? p.subjectIds.filter((s): s is string => typeof s === 'string')
        : [],
      discounts: p.discounts
        .filter((d) => !d.expiresAt || d.expiresAt > nowDate)
        .map((d) => ({
          id: d.id,
          code: d.code,
          type: d.type,
          amount: d.amount,
          currency: d.currency,
        })),
    }));

    return {
      id: invitation.id,
      status,
      expiresAt: invitation.expiresAt,
      inviteeEmail: invitation.inviteeEmail,
      inviteeEmailMasked: ParentInvitationsService.maskEmail(
        invitation.inviteeEmail,
      ),
      inviteeName: invitation.inviteeName,
      studentNameHint: invitation.studentNameHint,
      accountExists: Boolean(existingUser),
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug ?? null,
        logoUrl: org.logoUrl ?? null,
      },
      subject: {
        id: invitation.subjectId,
        name: subjectName,
      },
      classroom: {
        id: classroom.id,
        name: classroom.name,
        lessonDurationMins: classroom.lessonDurationMins,
        maxStudents: classroom.maxStudents,
        activeStudentCount,
        scheduleSummary:
          ParentInvitationsService.formatScheduleSummary(classroom),
        timezone: classroom.recurrenceTimezone,
        startTime: classroom.recurrenceStartTime,
      },
      offer: {
        pricingMode: invitation.pricingMode,
        planId: invitation.planId,
        priceAmount: invitation.priceAmount,
        currency: invitation.currency,
        billingInterval: invitation.billingInterval,
        lessonsPerWeek: invitation.lessonsPerWeek,
        lessonsPerInterval: invitation.lessonsPerInterval,
        selectedFormat: invitation.selectedFormat,
        personalNote: invitation.personalNote,
        isFree:
          invitation.pricingMode === 'waived_offline' ||
          invitation.priceAmount <= 0,
      },
      availablePlans,
    };
  }

  async declineInvitation(
    rawToken: string,
  ): Promise<{ id: string; status: 'declined' }> {
    const tokenHash = ParentInvitationsService.hashToken(rawToken);
    const invitation = await this.prisma.parentEnrollmentInvitation.findUnique({
      where: { tokenHash },
    });
    if (!invitation) {
      throw new NotFoundException('Enrollment invitation not found.');
    }
    if (invitation.status === 'declined') {
      return { id: invitation.id, status: 'declined' };
    }
    if (invitation.status !== 'pending') {
      throw new BadRequestException(
        `Cannot decline an invitation with status '${invitation.status}'.`,
      );
    }

    await this.prisma.parentEnrollmentInvitation.update({
      where: { id: invitation.id },
      data: {
        status: 'declined',
        declinedAt: new Date(),
      },
    });

    return { id: invitation.id, status: 'declined' };
  }

  private async ensureParentProfileAndCustomer(
    parentUserId: string,
    requireStripeCustomer: boolean,
  ): Promise<{ parentProfileId: string; stripeCustomerId: string | null }> {
    const user = await this.prisma.user.findUnique({
      where: { id: parentUserId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        userType: true,
        onboardingStatus: true,
        stripeCustomerId: true,
      },
    });
    if (!user) {
      throw new NotFoundException('Authenticated user account not found.');
    }

    // If a brand-new user signed up via the invite flow and is still 'pending', promote to 'parent'
    if (user.userType === 'pending' || user.onboardingStatus === 'pending') {
      await this.prisma.user.update({
        where: { id: parentUserId },
        data: {
          ...(user.userType === 'pending' ? { userType: 'parent' } : {}),
          onboardingStatus: 'completed',
        },
      });
    }

    let profile = await this.prisma.parentProfile.findUnique({
      where: { userId: parentUserId },
    });
    if (!profile) {
      profile = await this.prisma.parentProfile.create({
        data: {
          id: randomUUID(),
          userId: parentUserId,
          ...(user.stripeCustomerId
            ? { stripeCustomerId: user.stripeCustomerId }
            : {}),
        },
      });
    }

    const existingCustomerId =
      profile.stripeCustomerId ?? user.stripeCustomerId ?? null;

    if (existingCustomerId) {
      if (!profile.stripeCustomerId) {
        await this.prisma.parentProfile.update({
          where: { id: profile.id },
          data: { stripeCustomerId: existingCustomerId },
        });
      }
      if (!user.stripeCustomerId) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { stripeCustomerId: existingCustomerId },
        });
      }
      return {
        parentProfileId: profile.id,
        stripeCustomerId: existingCustomerId,
      };
    }

    if (!requireStripeCustomer) {
      return {
        parentProfileId: profile.id,
        stripeCustomerId: null,
      };
    }

    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException(
        'Stripe is not configured on this server.',
      );
    }

    const customerId = await this.paymentGateway.createCustomer({
      email: user.email,
      name: `${user.firstName} ${user.lastName}`.trim() || user.email,
      userId: user.id,
      entityType: 'parent',
      idempotencyKey: `cust_user_${user.id}`,
    });

    await Promise.all([
      this.prisma.parentProfile.update({
        where: { id: profile.id },
        data: { stripeCustomerId: customerId },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: customerId },
      }),
    ]);

    return { parentProfileId: profile.id, stripeCustomerId: customerId };
  }

  private async ensureParentOrgLink(
    parentUserId: string,
    orgId: string,
    source = 'invite',
  ): Promise<void> {
    if (!parentUserId || !orgId) return;
    let parent = await this.prisma.parentProfile.findUnique({
      where: { userId: parentUserId },
      select: { id: true },
    });
    if (!parent) {
      parent = await this.prisma.parentProfile.create({
        data: { id: randomUUID(), userId: parentUserId },
        select: { id: true },
      });
    }
    await this.prisma.parentOrganizationLink.upsert({
      where: {
        parentProfileId_orgId: { parentProfileId: parent.id, orgId },
      },
      create: {
        id: randomUUID(),
        parentProfileId: parent.id,
        orgId,
        status: 'active',
        source,
      },
      update: { status: 'active' },
    });
    await this.prisma.user.updateMany({
      where: { id: parentUserId, activeOrganizationId: null },
      data: { activeOrganizationId: orgId },
    });
  }

  private async verifyStudentOwnedByParent(
    parentUserId: string,
    studentId: string,
  ): Promise<void> {
    const parentProfile = await this.prisma.parentProfile.findFirst({
      where: { userId: parentUserId },
      select: { id: true },
    });
    const validParentIds = parentProfile
      ? [parentUserId, parentProfile.id]
      : [parentUserId];
    const student = await this.prisma.studentProfile.findFirst({
      where: { id: studentId, parentId: { in: validParentIds } },
      select: { id: true },
    });
    if (!student) {
      throw new ForbiddenException(
        'The selected student profile does not belong to your parent account.',
      );
    }
  }

  private async ensureBackingPlanForInvitation(invitation: {
    id: string;
    orgId: string;
    subjectId: string;
    classroomId: string;
    planId: string | null;
    priceAmount: number;
    currency: string;
    billingInterval: string;
    lessonsPerWeek: number;
    lessonsPerInterval: number;
    selectedFormat: string;
    pricingMode: string;
  }) {
    if (invitation.planId) {
      const existingPlan = await this.prisma.subscriptionPlan.findUnique({
        where: { id: invitation.planId },
      });
      if (existingPlan) return existingPlan;
    }

    const classroom = await this.prisma.classroom.findUnique({
      where: { id: invitation.classroomId },
      select: { name: true },
    });

    // Create a private (isActive: false so it does not pollute public marketplace catalog)
    // backing SubscriptionPlan for this direct invitation's custom/waived terms.
    const backingPlan = await this.prisma.subscriptionPlan.create({
      data: {
        id: randomUUID(),
        orgId: invitation.orgId,
        subjectId: invitation.subjectId,
        appliesToAllSubjects: false,
        name:
          invitation.pricingMode === 'waived_offline'
            ? `Direct Invite (Waived) — ${classroom?.name ?? 'Class'}`
            : `Direct Invite — ${classroom?.name ?? 'Class'}`,
        description: `Private direct-invitation tuition terms for invitation ${invitation.id}`,
        priceAmount: invitation.priceAmount,
        currency: invitation.currency,
        billingInterval: invitation.billingInterval as BillingInterval,
        lessonsPerWeek: invitation.lessonsPerWeek,
        lessonsPerInterval: invitation.lessonsPerInterval,
        defaultFormat: invitation.selectedFormat,
        allowOneOnOneUpgrade: false,
        oneOnOneUpgradeAmount: 0,
        allowExtraLessons: false,
        maxExtraLessonsPerWeek: 0,
        isActive: false,
      },
    });

    await this.prisma.parentEnrollmentInvitation.update({
      where: { id: invitation.id },
      data: { planId: backingPlan.id },
    });

    return backingPlan;
  }

  private async loadPendingInvitationByTokenOrThrow(rawToken: string) {
    const tokenHash = ParentInvitationsService.hashToken(rawToken);
    const invitation = await this.prisma.parentEnrollmentInvitation.findUnique({
      where: { tokenHash },
    });
    if (!invitation) {
      throw new NotFoundException('Enrollment invitation not found.');
    }
    if (invitation.status === 'revoked') {
      throw new BadRequestException(
        'This invitation has been revoked by the organization.',
      );
    }
    if (invitation.status === 'declined') {
      throw new BadRequestException(
        'This invitation has been declined. Please ask the organization to resend it.',
      );
    }
    if (
      invitation.status === 'expired' ||
      (invitation.status === 'pending' && invitation.expiresAt < new Date())
    ) {
      if (invitation.status === 'pending') {
        await this.prisma.parentEnrollmentInvitation.update({
          where: { id: invitation.id },
          data: { status: 'expired' },
        });
      }
      throw new BadRequestException(
        'This invitation has expired. Please ask the organization to resend it.',
      );
    }
    return invitation;
  }

  async createCheckoutIntent(
    rawToken: string,
    parentUserId: string,
    dto: ParentInvitationCheckoutIntentDto,
  ): Promise<ParentInvitationCheckoutIntentResult> {
    const invitation = await this.loadPendingInvitationByTokenOrThrow(rawToken);
    if (invitation.status === 'accepted') {
      throw new BadRequestException(
        'This invitation has already been accepted.',
      );
    }
    if (
      invitation.pricingMode === 'waived_offline' ||
      invitation.priceAmount <= 0
    ) {
      throw new BadRequestException(
        'No online payment is required for this invitation. Call /complete directly.',
      );
    }
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException(
        'Stripe is not configured on this server.',
      );
    }

    await this.verifyStudentOwnedByParent(parentUserId, dto.studentId);
    const { stripeCustomerId } = await this.ensureParentProfileAndCustomer(
      parentUserId,
      true,
    );
    if (!stripeCustomerId) {
      throw new BadRequestException(
        'Unable to initialize Stripe customer for your parent account.',
      );
    }

    const [orgAccount, plan] = await Promise.all([
      ensureOrgBillingAccount(invitation.orgId, this.accountRepository),
      this.ensureBackingPlanForInvitation(invitation),
    ]);

    const appliedPlatformFeeBps = resolvePlatformFeeBps(
      orgAccount.planTier,
      EnrollmentAcquisitionSource.direct_invite,
      {
        customMarketplaceFeeBps: orgAccount.customMarketplaceFeeBps,
        customDirectInviteFeeBps: orgAccount.customDirectInviteFeeBps,
      },
    );

    const stripeIntent =
      await this.paymentGateway.createTuitionSubscriptionIntent({
        customerId: stripeCustomerId,
        currency: invitation.currency,
        interval: invitation.billingInterval as BillingInterval,
        basePriceId:
          invitation.pricingMode === 'existing_plan' ? plan.stripePriceId : null,
        baseProductId:
          invitation.pricingMode === 'existing_plan'
            ? plan.stripeProductId
            : null,
        baseName: plan.name,
        baseAmountMinor: invitation.priceAmount,
        paymentMethodId: dto.paymentMethodId,
        metadata: {
          kind: 'parent_tuition',
          invitationId: invitation.id,
          orgId: invitation.orgId,
          planId: plan.id,
          parentId: parentUserId,
          studentId: dto.studentId,
          subjectId: invitation.subjectId,
          classroomId: invitation.classroomId,
          acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
          appliedPlatformFeeBps: String(appliedPlatformFeeBps),
        },
        idempotencyKey: `direct_invite_sub_${invitation.id}_${dto.studentId}_${Math.floor(Date.now() / 15000)}`,
      });

    const paidImmediately = stripeIntent.paymentStatus === 'succeeded';

    const subRecord = await this.prisma.parentSubscription.upsert({
      where: {
        parentId_studentId_subjectId_orgId: {
          parentId: parentUserId,
          studentId: dto.studentId,
          subjectId: invitation.subjectId,
          orgId: invitation.orgId,
        },
      },
      create: {
        id: randomUUID(),
        orgId: invitation.orgId,
        planId: plan.id,
        parentId: parentUserId,
        studentId: dto.studentId,
        subjectId: invitation.subjectId,
        provider: 'stripe',
        providerSubscriptionId: stripeIntent.stripeSubscriptionId,
        stripeCustomerId,
        acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
        appliedPlatformFeeBps,
        extraLessonsPerWeek: 0,
        selectedFormat: invitation.selectedFormat,
        totalLessonsPerWeek: invitation.lessonsPerWeek,
        totalLessonsPerInterval: invitation.lessonsPerInterval,
        status: paidImmediately ? 'active' : 'past_due',
        effectivePriceAmount: invitation.priceAmount,
        currentPeriodStart: stripeIntent.currentPeriodStart,
        currentPeriodEnd: stripeIntent.currentPeriodEnd,
        cancelAtPeriodEnd: false,
      },
      update: {
        planId: plan.id,
        providerSubscriptionId: stripeIntent.stripeSubscriptionId,
        stripeCustomerId,
        acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
        appliedPlatformFeeBps,
        selectedFormat: invitation.selectedFormat,
        totalLessonsPerWeek: invitation.lessonsPerWeek,
        totalLessonsPerInterval: invitation.lessonsPerInterval,
        status: paidImmediately ? 'active' : 'past_due',
        effectivePriceAmount: invitation.priceAmount,
        currentPeriodStart: stripeIntent.currentPeriodStart,
        currentPeriodEnd: stripeIntent.currentPeriodEnd,
        cancelAtPeriodEnd: false,
      },
    });

    return {
      subscriptionId: subRecord.id,
      stripeSubscriptionId: stripeIntent.stripeSubscriptionId,
      clientSecret: stripeIntent.clientSecret,
      amountMinor: stripeIntent.amountDue || invitation.priceAmount,
      currency: stripeIntent.currency || invitation.currency,
      appliedPlatformFeeBps,
      acquisitionSource: 'direct_invite',
    };
  }

  async completeInvitation(
    rawToken: string,
    parentUserId: string,
    dto: CompleteParentInvitationDto,
  ): Promise<CompleteParentInvitationResult> {
    const invitation = await this.loadPendingInvitationByTokenOrThrow(rawToken);

    // Idempotent retry by the same parent
    if (invitation.status === 'accepted') {
      if (
        invitation.acceptedByParentUserId === parentUserId &&
        invitation.subscriptionId &&
        invitation.enrollmentId
      ) {
        return {
          invitationId: invitation.id,
          status: 'accepted',
          subscriptionId: invitation.subscriptionId,
          enrollmentId: invitation.enrollmentId,
          classroomId: invitation.classroomId,
          studentId: invitation.enrolledStudentId ?? dto.studentId,
          alreadyCompleted: true,
        };
      }
      throw new BadRequestException(
        'This invitation has already been accepted by another account.',
      );
    }

    await this.verifyStudentOwnedByParent(parentUserId, dto.studentId);
    await this.ensureParentProfileAndCustomer(parentUserId, false);

    const isFree =
      invitation.pricingMode === 'waived_offline' ||
      invitation.priceAmount <= 0;

    let subscriptionId: string;

    if (isFree) {
      const plan = await this.ensureBackingPlanForInvitation(invitation);
      const now = new Date();
      const periodDays = INTERVAL_DAYS[invitation.billingInterval] ?? 30;
      const periodEnd = new Date(
        now.getTime() + periodDays * 24 * 60 * 60 * 1000,
      );

      const subRecord = await this.prisma.parentSubscription.upsert({
        where: {
          parentId_studentId_subjectId_orgId: {
            parentId: parentUserId,
            studentId: dto.studentId,
            subjectId: invitation.subjectId,
            orgId: invitation.orgId,
          },
        },
        create: {
          id: randomUUID(),
          orgId: invitation.orgId,
          planId: plan.id,
          parentId: parentUserId,
          studentId: dto.studentId,
          subjectId: invitation.subjectId,
          provider: 'stripe',
          providerSubscriptionId: `direct_invite_waived_${invitation.id}`,
          acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
          appliedPlatformFeeBps: 0,
          extraLessonsPerWeek: 0,
          selectedFormat: invitation.selectedFormat,
          totalLessonsPerWeek: invitation.lessonsPerWeek,
          totalLessonsPerInterval: invitation.lessonsPerInterval,
          status: 'active',
          effectivePriceAmount: 0,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: false,
        },
        update: {
          planId: plan.id,
          acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
          appliedPlatformFeeBps: 0,
          selectedFormat: invitation.selectedFormat,
          totalLessonsPerWeek: invitation.lessonsPerWeek,
          totalLessonsPerInterval: invitation.lessonsPerInterval,
          status: 'active',
          effectivePriceAmount: 0,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: false,
        },
      });
      subscriptionId = subRecord.id;
    } else {
      const existingSub = await this.prisma.parentSubscription.findUnique({
        where: {
          parentId_studentId_subjectId_orgId: {
            parentId: parentUserId,
            studentId: dto.studentId,
            subjectId: invitation.subjectId,
            orgId: invitation.orgId,
          },
        },
      });
      if (!existingSub) {
        throw new BadRequestException(
          'Checkout session not initialized. Please complete tuition payment first.',
        );
      }

      if (
        this.paymentGateway?.isConfigured() &&
        existingSub.providerSubscriptionId &&
        !existingSub.providerSubscriptionId.startsWith('direct_invite_')
      ) {
        const live = await this.paymentGateway.retrieveSubscription(
          existingSub.providerSubscriptionId,
        );
        const paid =
          live.status === 'active' ||
          live.status === 'trialing' ||
          live.latestInvoiceStatus === 'paid';
        if (!paid) {
          throw new BadRequestException(
            `Payment has not completed yet (current status: ${live.status}). Please finish checkout before enrolling.`,
          );
        }
      }

      await this.prisma.parentSubscription.update({
        where: { id: existingSub.id },
        data: { status: 'active' },
      });
      subscriptionId = existingSub.id;
    }

    // Auto-enroll child into the invitation's assigned classroom
    const enrollmentResult = await this.commandBus.execute<
      EnrollStudentCommand,
      { id: string }
    >(
      new EnrollStudentCommand({
        classroomId: invitation.classroomId,
        studentId: dto.studentId,
        orgId: invitation.orgId,
        actorUserId: parentUserId,
        enforceTeacherOwnership: false,
      }),
    );

    await this.prisma.parentEnrollmentInvitation.update({
      where: { id: invitation.id },
      data: {
        status: 'accepted',
        acceptedAt: new Date(),
        acceptedByParentUserId: parentUserId,
        enrolledStudentId: dto.studentId,
        subscriptionId,
        enrollmentId: enrollmentResult.id,
      },
    });
    await this.ensureParentOrgLink(parentUserId, invitation.orgId, 'invite');

    return {
      invitationId: invitation.id,
      status: 'accepted',
      subscriptionId,
      enrollmentId: enrollmentResult.id,
      classroomId: invitation.classroomId,
      studentId: dto.studentId,
      alreadyCompleted: false,
    };
  }

  async createBatchCheckout(
    rawToken: string,
    parentUserId: string,
    dto: ParentInvitationBatchCheckoutDto,
  ) {
    const invitation = await this.loadPendingInvitationByTokenOrThrow(rawToken);
    if (invitation.status === 'accepted') {
      throw new BadRequestException('This invitation has already been accepted.');
    }

    const uniqueIds = new Set(dto.items.map((item) => item.studentId));
    if (uniqueIds.size !== dto.items.length) {
      throw new BadRequestException(
        'Each selected child can appear only once in a batch enrollment.',
      );
    }

    for (const item of dto.items) {
      await this.verifyStudentOwnedByParent(parentUserId, item.studentId);
    }

    const [orgAccount, defaultOfferPlan, activeOrgPlans] = await Promise.all([
      ensureOrgBillingAccount(invitation.orgId, this.accountRepository),
      this.ensureBackingPlanForInvitation(invitation),
      this.prisma.subscriptionPlan.findMany({
        where: { orgId: invitation.orgId, isActive: true },
        include: { discounts: { where: { isActive: true } } },
      }),
    ]);

    const appliedPlatformFeeBps = resolvePlatformFeeBps(
      orgAccount.planTier,
      EnrollmentAcquisitionSource.direct_invite,
      {
        customMarketplaceFeeBps: orgAccount.customMarketplaceFeeBps,
        customDirectInviteFeeBps: orgAccount.customDirectInviteFeeBps,
      },
    );

    const planMap = new Map(activeOrgPlans.map((p) => [p.id, p]));
    const resolvedItems = dto.items.map((item) => {
      const selectedOrgPlan =
        item.planId && item.planId !== 'invite_offer'
          ? planMap.get(item.planId)
          : undefined;

      if (item.planId && item.planId !== 'invite_offer' && !selectedOrgPlan) {
        throw new NotFoundException(
          `Active tuition plan '${item.planId}' not found for this academy.`,
        );
      }

      if (!selectedOrgPlan) {
        const isFreeOffer =
          invitation.pricingMode === 'waived_offline' ||
          invitation.priceAmount <= 0;
        return {
          studentId: item.studentId,
          plan: defaultOfferPlan,
          isInviteOffer: true,
          isFree: isFreeOffer,
          extraLessonsPerWeek: 0,
          selectedFormat: invitation.selectedFormat as TuitionClassFormat,
          basePriceMinor: isFreeOffer ? 0 : invitation.priceAmount,
          extraLessonsCostMinor: 0,
          formatUpgradeCostMinor: 0,
          discountAmountMinor: 0,
          totalPriceMinor: isFreeOffer ? 0 : invitation.priceAmount,
          totalLessonsPerWeek: invitation.lessonsPerWeek,
          totalLessonsPerInterval: invitation.lessonsPerInterval,
          currency: invitation.currency,
          billingInterval: invitation.billingInterval as BillingInterval,
          stripeCouponId: null as string | null,
          discountId: null as string | null,
        };
      }

      const extraLessonsPerWeek = item.extraLessonsPerWeek ?? 0;
      const selectedFormat = (item.selectedFormat ??
        selectedOrgPlan.defaultFormat) as TuitionClassFormat;

      const breakdown = calculateEnrollmentPrice({
        basePriceMinor: selectedOrgPlan.priceAmount,
        baseLessonsPerWeek: selectedOrgPlan.lessonsPerWeek,
        billingInterval: selectedOrgPlan.billingInterval as BillingInterval,
        extraLessonsPerWeek,
        maxExtraLessonsPerWeek: selectedOrgPlan.maxExtraLessonsPerWeek,
        allowExtraLessons: selectedOrgPlan.allowExtraLessons,
        selectedFormat,
        defaultFormat: selectedOrgPlan.defaultFormat as TuitionClassFormat,
        allowOneOnOneUpgrade: selectedOrgPlan.allowOneOnOneUpgrade,
        oneOnOneUpgradeAmountMinor: selectedOrgPlan.oneOnOneUpgradeAmount,
      });

      const matchedDiscount = item.discountCode?.trim()
        ? selectedOrgPlan.discounts.find(
            (d) =>
              d.code?.toLowerCase() === item.discountCode?.trim().toLowerCase() &&
              (!d.expiresAt || d.expiresAt > new Date()),
          )
        : undefined;

      let discountAmountMinor = 0;
      if (matchedDiscount) {
        if (matchedDiscount.type === 'percentage') {
          discountAmountMinor = Math.round(
            (breakdown.totalPriceMinor * matchedDiscount.amount) / 100,
          );
        } else {
          discountAmountMinor = Math.min(
            breakdown.totalPriceMinor,
            matchedDiscount.amount,
          );
        }
      }
      const finalPriceMinor = Math.max(
        0,
        breakdown.totalPriceMinor - discountAmountMinor,
      );

      return {
        studentId: item.studentId,
        plan: selectedOrgPlan,
        isInviteOffer: false,
        isFree: finalPriceMinor <= 0,
        extraLessonsPerWeek,
        selectedFormat,
        basePriceMinor: selectedOrgPlan.priceAmount,
        extraLessonsCostMinor: breakdown.extraLessonsCostMinor,
        formatUpgradeCostMinor: breakdown.formatUpgradeCostMinor,
        discountAmountMinor,
        totalPriceMinor: finalPriceMinor,
        totalLessonsPerWeek: breakdown.totalLessonsPerWeek,
        totalLessonsPerInterval: breakdown.totalLessonsPerInterval,
        currency: selectedOrgPlan.currency,
        billingInterval: selectedOrgPlan.billingInterval as BillingInterval,
        stripeCouponId: matchedDiscount?.stripeCouponId ?? null,
        discountId: matchedDiscount?.id ?? null,
      };
    });

    const anyPaid = resolvedItems.some((r) => !r.isFree);
    if (anyPaid && !this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException(
        'Stripe is not configured on this server.',
      );
    }

    const { stripeCustomerId } = await this.ensureParentProfileAndCustomer(
      parentUserId,
      anyPaid,
    );
    if (anyPaid && !stripeCustomerId) {
      throw new BadRequestException(
        'Unable to initialize Stripe customer for your parent account.',
      );
    }

    const results = [];
    const now = new Date();
    for (const item of resolvedItems) {
      if (item.isFree) {
        const periodDays = INTERVAL_DAYS[item.billingInterval] ?? 30;
        const periodEnd = new Date(
          now.getTime() + periodDays * 24 * 60 * 60 * 1000,
        );
        const subRecord = await this.prisma.parentSubscription.upsert({
          where: {
            parentId_studentId_subjectId_orgId: {
              parentId: parentUserId,
              studentId: item.studentId,
              subjectId: item.plan.subjectId ?? invitation.subjectId,
              orgId: invitation.orgId,
            },
          },
          create: {
            id: randomUUID(),
            orgId: invitation.orgId,
            planId: item.plan.id,
            parentId: parentUserId,
            studentId: item.studentId,
            subjectId: item.plan.subjectId ?? invitation.subjectId,
            provider: 'stripe',
            providerSubscriptionId: `direct_invite_waived_${invitation.id}_${item.studentId}`,
            stripeCustomerId,
            acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
            appliedPlatformFeeBps: 0,
            extraLessonsPerWeek: item.extraLessonsPerWeek,
            selectedFormat: item.selectedFormat,
            totalLessonsPerWeek: item.totalLessonsPerWeek,
            totalLessonsPerInterval: item.totalLessonsPerInterval,
            status: 'active',
            discountId: item.discountId,
            effectivePriceAmount: 0,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            cancelAtPeriodEnd: false,
          },
          update: {
            planId: item.plan.id,
            acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
            appliedPlatformFeeBps: 0,
            extraLessonsPerWeek: item.extraLessonsPerWeek,
            selectedFormat: item.selectedFormat,
            totalLessonsPerWeek: item.totalLessonsPerWeek,
            totalLessonsPerInterval: item.totalLessonsPerInterval,
            status: 'active',
            discountId: item.discountId,
            effectivePriceAmount: 0,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            cancelAtPeriodEnd: false,
          },
        });
        results.push({
          studentId: item.studentId,
          planId: item.plan.id,
          planName: item.plan.name,
          subscriptionId: subRecord.id,
          stripeSubscriptionId: subRecord.providerSubscriptionId,
          basePriceMinor: item.basePriceMinor,
          extraLessonsCostMinor: item.extraLessonsCostMinor,
          formatUpgradeCostMinor: item.formatUpgradeCostMinor,
          discountAmountMinor: item.discountAmountMinor,
          totalPriceMinor: 0,
          totalLessonsPerWeek: item.totalLessonsPerWeek,
          totalLessonsPerInterval: item.totalLessonsPerInterval,
          currency: item.currency,
          status: 'succeeded',
          requiresAction: false,
          clientSecret: '',
        });
        continue;
      }

      const stripeIntent =
        await this.paymentGateway!.createTuitionSubscriptionIntent({
          customerId: stripeCustomerId!,
          currency: item.currency,
          interval: item.billingInterval,
          basePriceId:
            !item.isInviteOffer || invitation.pricingMode === 'existing_plan'
              ? item.plan.stripePriceId
              : null,
          baseProductId:
            !item.isInviteOffer || invitation.pricingMode === 'existing_plan'
              ? item.plan.stripeProductId
              : null,
          baseName: item.plan.name,
          baseAmountMinor: item.basePriceMinor,
          extraLessonsAmountMinor: item.extraLessonsCostMinor,
          extraLessonsLabel: `+${item.extraLessonsPerWeek} extra lesson(s)/week`,
          oneOnOneAmountMinor: item.formatUpgradeCostMinor,
          oneOnOneLabel: '1-on-1 private instruction upgrade',
          stripeCouponId: item.stripeCouponId,
          paymentMethodId: dto.paymentMethodId,
          metadata: {
            kind: 'parent_tuition',
            invitationId: invitation.id,
            orgId: invitation.orgId,
            planId: item.plan.id,
            parentId: parentUserId,
            studentId: item.studentId,
            subjectId: item.plan.subjectId ?? invitation.subjectId,
            classroomId: invitation.classroomId,
            acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
            appliedPlatformFeeBps: String(appliedPlatformFeeBps),
          },
          idempotencyKey: `direct_invite_batch_${invitation.id}_${item.studentId}_${item.plan.id}_${Math.floor(Date.now() / 15000)}`,
        });

      const paidImmediately = stripeIntent.paymentStatus === 'succeeded';
      const subRecord = await this.prisma.parentSubscription.upsert({
        where: {
          parentId_studentId_subjectId_orgId: {
            parentId: parentUserId,
            studentId: item.studentId,
            subjectId: item.plan.subjectId ?? invitation.subjectId,
            orgId: invitation.orgId,
          },
        },
        create: {
          id: randomUUID(),
          orgId: invitation.orgId,
          planId: item.plan.id,
          parentId: parentUserId,
          studentId: item.studentId,
          subjectId: item.plan.subjectId ?? invitation.subjectId,
          provider: 'stripe',
          providerSubscriptionId: stripeIntent.stripeSubscriptionId,
          stripeCustomerId,
          acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
          appliedPlatformFeeBps,
          extraLessonsPerWeek: item.extraLessonsPerWeek,
          selectedFormat: item.selectedFormat,
          totalLessonsPerWeek: item.totalLessonsPerWeek,
          totalLessonsPerInterval: item.totalLessonsPerInterval,
          status: paidImmediately ? 'active' : 'past_due',
          discountId: item.discountId,
          effectivePriceAmount: item.totalPriceMinor,
          currentPeriodStart: stripeIntent.currentPeriodStart,
          currentPeriodEnd: stripeIntent.currentPeriodEnd,
          cancelAtPeriodEnd: false,
        },
        update: {
          planId: item.plan.id,
          providerSubscriptionId: stripeIntent.stripeSubscriptionId,
          stripeCustomerId,
          acquisitionSource: EnrollmentAcquisitionSource.direct_invite,
          appliedPlatformFeeBps,
          extraLessonsPerWeek: item.extraLessonsPerWeek,
          selectedFormat: item.selectedFormat,
          totalLessonsPerWeek: item.totalLessonsPerWeek,
          totalLessonsPerInterval: item.totalLessonsPerInterval,
          status: paidImmediately ? 'active' : 'past_due',
          discountId: item.discountId,
          effectivePriceAmount: item.totalPriceMinor,
          currentPeriodStart: stripeIntent.currentPeriodStart,
          currentPeriodEnd: stripeIntent.currentPeriodEnd,
          cancelAtPeriodEnd: false,
        },
      });

      results.push({
        studentId: item.studentId,
        planId: item.plan.id,
        planName: item.plan.name,
        subscriptionId: subRecord.id,
        stripeSubscriptionId: stripeIntent.stripeSubscriptionId,
        basePriceMinor: item.basePriceMinor,
        extraLessonsCostMinor: item.extraLessonsCostMinor,
        formatUpgradeCostMinor: item.formatUpgradeCostMinor,
        discountAmountMinor: item.discountAmountMinor,
        totalPriceMinor: stripeIntent.amountDue || item.totalPriceMinor,
        totalLessonsPerWeek: item.totalLessonsPerWeek,
        totalLessonsPerInterval: item.totalLessonsPerInterval,
        currency: stripeIntent.currency || item.currency,
        status: stripeIntent.paymentStatus ?? (paidImmediately ? 'succeeded' : 'requires_action'),
        requiresAction: Boolean(stripeIntent.requiresAction),
        clientSecret: stripeIntent.clientSecret,
      });
    }

    const totalAmountMinor = results.reduce(
      (sum, r) => sum + r.totalPriceMinor,
      0,
    );
    const allPaid = results.every((r) => r.status === 'succeeded');

    return {
      invitationId: invitation.id,
      currency: results[0]?.currency ?? invitation.currency,
      totalAmountMinor,
      allPaid,
      items: results,
    };
  }

  async completeBatchInvitation(
    rawToken: string,
    parentUserId: string,
    dto: ParentInvitationBatchCompleteDto,
  ) {
    const invitation = await this.loadPendingInvitationByTokenOrThrow(rawToken);
    if (invitation.status === 'accepted') {
      return {
        invitationId: invitation.id,
        status: 'accepted',
        classroomId: invitation.classroomId,
        enrolledStudentIds: invitation.enrolledStudentId
          ? [invitation.enrolledStudentId]
          : dto.items.map((i) => i.studentId),
        alreadyCompleted: true,
      };
    }

    const uniqueIds = Array.from(new Set(dto.items.map((i) => i.studentId)));
    for (const studentId of uniqueIds) {
      await this.verifyStudentOwnedByParent(parentUserId, studentId);
    }
    await this.ensureParentProfileAndCustomer(parentUserId, false);

    const enrolled: Array<{
      studentId: string;
      subscriptionId: string;
      enrollmentId: string;
    }> = [];

    for (const item of dto.items) {
      const sub = item.subscriptionId
        ? await this.prisma.parentSubscription.findFirst({
            where: { id: item.subscriptionId, parentId: parentUserId },
          })
        : await this.prisma.parentSubscription.findFirst({
            where: {
              parentId: parentUserId,
              studentId: item.studentId,
              orgId: invitation.orgId,
            },
            orderBy: { updatedAt: 'desc' },
          });

      if (!sub) {
        throw new BadRequestException(
          `Subscription not initialized for student '${item.studentId}'. Run batch checkout first.`,
        );
      }

      if (
        sub.effectivePriceAmount > 0 &&
        this.paymentGateway?.isConfigured() &&
        sub.providerSubscriptionId &&
        !sub.providerSubscriptionId.startsWith('direct_invite_')
      ) {
        const live = await this.paymentGateway.retrieveSubscription(
          sub.providerSubscriptionId,
        );
        const paid =
          live.status === 'active' ||
          live.status === 'trialing' ||
          live.latestInvoiceStatus === 'paid';
        if (!paid) {
          throw new BadRequestException(
            `Payment for student '${item.studentId}' has not completed yet (${live.status}).`,
          );
        }
      }

      await this.prisma.parentSubscription.update({
        where: { id: sub.id },
        data: { status: 'active' },
      });

      const enrollmentResult = await this.commandBus.execute<
        EnrollStudentCommand,
        { id: string }
      >(
        new EnrollStudentCommand({
          classroomId: invitation.classroomId,
          studentId: item.studentId,
          orgId: invitation.orgId,
          actorUserId: parentUserId,
          enforceTeacherOwnership: false,
        }),
      );

      enrolled.push({
        studentId: item.studentId,
        subscriptionId: sub.id,
        enrollmentId: enrollmentResult.id,
      });
    }

    const first = enrolled[0];
    await this.prisma.parentEnrollmentInvitation.update({
      where: { id: invitation.id },
      data: {
        status: 'accepted',
        acceptedAt: new Date(),
        acceptedByParentUserId: parentUserId,
        enrolledStudentId: first?.studentId ?? null,
        subscriptionId: first?.subscriptionId ?? null,
        enrollmentId: first?.enrollmentId ?? null,
      },
    });
    await this.ensureParentOrgLink(parentUserId, invitation.orgId, 'invite');

    return {
      invitationId: invitation.id,
      status: 'accepted',
      classroomId: invitation.classroomId,
      enrolled,
      alreadyCompleted: false,
    };
  }
}
