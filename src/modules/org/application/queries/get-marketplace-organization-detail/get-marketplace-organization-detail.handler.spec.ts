import { NotFoundException } from '@nestjs/common';
import { GetMarketplaceOrganizationDetailHandler } from './get-marketplace-organization-detail.handler';
import { GetMarketplaceOrganizationDetailQuery } from './get-marketplace-organization-detail.query';

describe('GetMarketplaceOrganizationDetailHandler', () => {
  it('returns active listed academy detail with subjects, plans, and stats', async () => {
    const orgRepository = {
      findBySlug: jest.fn().mockResolvedValue({
        getId: () => 'org-1',
        name: 'Apex STEM Tutors',
        slug: 'apex-stem',
        description: 'Live K-12 science and maths.',
        logoUrl: null,
        websiteUrl: 'https://apex.example',
        country: 'NG',
        timezone: 'Africa/Lagos',
        status: 'active',
        marketplaceListed: true,
        acceptingTeachers: true,
        acceptingTeachersFor: [{ toString: () => 'sub-1' }],
        isActive: () => true,
      }),
      findById: jest.fn(),
    };

    const subjectRepository = {
      findActiveSubjectsByOrganizationId: jest.fn().mockResolvedValue([
        {
          getId: () => 'sub-1',
          name: 'Mathematics',
          description: 'GCSE and WAEC Maths',
        },
      ]),
    };

    const prisma = {
      subscriptionPlan: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'plan-1',
            subjectId: 'sub-1',
            name: 'Monthly Maths Cohort',
            description: '4 live classes per month',
            priceAmount: 25000,
            currency: 'NGN',
            billingInterval: 'monthly',
            lessonsPerInterval: 4,
          },
        ]),
      },
      organizationMembership: {
        count: jest.fn().mockResolvedValue(4),
      },
      classroom: {
        count: jest.fn().mockResolvedValue(3),
      },
      studentEnrollment: {
        findMany: jest.fn().mockResolvedValue([{ studentId: 's-1' }, { studentId: 's-2' }]),
      },
    };

    const handler = new GetMarketplaceOrganizationDetailHandler(
      orgRepository as never,
      subjectRepository as never,
      prisma as never,
    );

    const result = await handler.execute(
      new GetMarketplaceOrganizationDetailQuery('apex-stem'),
    );

    expect(result).toEqual({
      id: 'org-1',
      name: 'Apex STEM Tutors',
      slug: 'apex-stem',
      description: 'Live K-12 science and maths.',
      logoUrl: null,
      websiteUrl: 'https://apex.example',
      country: 'NG',
      timezone: 'Africa/Lagos',
      status: 'active',
      marketplaceListed: true,
      acceptingTeachers: true,
      acceptingTeachersFor: ['sub-1'],
      subjects: [
        { id: 'sub-1', name: 'Mathematics', description: 'GCSE and WAEC Maths' },
      ],
      plans: [
        {
          id: 'plan-1',
          subjectId: 'sub-1',
          subjectName: 'Mathematics',
          name: 'Monthly Maths Cohort',
          description: '4 live classes per month',
          priceAmount: 25000,
          currency: 'NGN',
          billingInterval: 'monthly',
          lessonsPerInterval: 4,
        },
      ],
      teacherCount: 4,
      studentCount: 2,
      activeClassroomCount: 3,
      founder: null,
      teachers: [],
    });
  });

  it('hydrates founder portfolio and verified cross-org stats when available', async () => {
    const orgRepository = {
      findBySlug: jest.fn().mockResolvedValue({
        getId: () => 'org-1',
        ownerId: 'teacher-1',
        name: 'Apex STEM Tutors',
        slug: 'apex-stem',
        description: 'Live K-12 science and maths.',
        logoUrl: null,
        coverImageUrl: null,
        marketplaceFaqs: [],
        websiteUrl: 'https://apex.example',
        country: 'NG',
        timezone: 'Africa/Lagos',
        status: 'active',
        marketplaceListed: true,
        acceptingTeachers: true,
        acceptingTeachersFor: [],
        isActive: () => true,
      }),
      findById: jest.fn(),
    };

    const subjectRepository = {
      findActiveSubjectsByOrganizationId: jest.fn().mockResolvedValue([]),
    };

    const prisma = {
      subscriptionPlan: { findMany: jest.fn().mockResolvedValue([]) },
      organizationMembership: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([{ userId: 'teacher-1' }]),
      },
      classroom: { count: jest.fn().mockResolvedValue(2) },
      studentEnrollment: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const founderProfile = {
      userId: 'teacher-1',
      firstName: 'Ada',
      lastName: 'Okafor',
      fullName: 'Ada Okafor',
      avatarUrl: null,
      headline: 'Cambridge Maths & Physics Lead',
      bio: '10 years preparing IGCSE scholars.',
      qualification: 'M.Sc. Physics',
      yearOfExperience: 10,
      subjects: ['Mathematics', 'Physics'],
      accomplishments: [{ title: 'Cambridge Certified Examiner', issuer: 'CIE', year: '2023' }],
      careerStats: {
        completedLessonsCount: 140,
        teachingHours: 140,
        studentsTaughtCount: 42,
        academiesCount: 2,
        reportsSubmittedCount: 130,
        averageRating: 4.9,
      },
      affiliations: [],
      memberSince: '2025-01-01T00:00:00.000Z',
    };

    const teacherPortfolioService = {
      getTeacherProfilesMap: jest
        .fn()
        .mockResolvedValue(new Map([['teacher-1', founderProfile]])),
    };

    const handler = new GetMarketplaceOrganizationDetailHandler(
      orgRepository as never,
      subjectRepository as never,
      prisma as never,
      teacherPortfolioService as never,
    );

    const result = await handler.execute(
      new GetMarketplaceOrganizationDetailQuery('apex-stem'),
    );

    expect(teacherPortfolioService.getTeacherProfilesMap).toHaveBeenCalledWith(['teacher-1']);
    expect(result.founder).toEqual(founderProfile);
    expect(result.teachers).toEqual([founderProfile]);
  });

  it('throws NotFoundException when organization is unlisted or missing', async () => {
    const orgRepository = {
      findBySlug: jest.fn().mockResolvedValue(null),
      findById: jest.fn().mockResolvedValue(null),
    };

    const handler = new GetMarketplaceOrganizationDetailHandler(orgRepository as never);

    await expect(
      handler.execute(new GetMarketplaceOrganizationDetailQuery('missing-slug')),
    ).rejects.toThrow(NotFoundException);
  });
});
