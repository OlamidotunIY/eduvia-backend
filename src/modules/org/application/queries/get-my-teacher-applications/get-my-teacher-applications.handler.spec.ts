import { GetMyTeacherApplicationsHandler } from './get-my-teacher-applications.handler';
import { GetMyTeacherApplicationsQuery } from './get-my-teacher-applications.query';

describe('GetMyTeacherApplicationsHandler', () => {
  it('returns submitted teacher applications enriched with organization and subject names', async () => {
    const createdAt = new Date('2026-11-20T10:00:00Z');
    const applicationRepo = {
      findAllByApplicantUserId: jest.fn().mockResolvedValue([
        {
          getId: () => 'app-1',
          orgId: { toString: () => 'org-1' },
          appliedSubjects: ['sub-1'],
          status: 'pending_review',
          rejectionReason: null,
          coverLetter: 'Excited to teach STEM.',
          qualifications: 'B.Sc Physics',
          reviewedAt: null,
          createdAt,
          updatedAt: createdAt,
        },
      ]),
    };

    const prisma = {
      organization: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'org-1',
            name: 'Apex STEM Tutors',
            slug: 'apex-stem',
            logoUrl: null,
            country: 'NG',
          },
        ]),
      },
      organizationSubject: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'sub-1', orgId: 'org-1', name: 'Physics' },
        ]),
      },
    };

    const handler = new GetMyTeacherApplicationsHandler(
      applicationRepo as never,
      prisma as never,
    );

    const results = await handler.execute(new GetMyTeacherApplicationsQuery('user-1'));

    expect(results).toEqual([
      {
        id: 'app-1',
        orgId: 'org-1',
        orgName: 'Apex STEM Tutors',
        orgSlug: 'apex-stem',
        orgLogoUrl: null,
        orgCountry: 'NG',
        appliedSubjects: ['sub-1'],
        appliedSubjectDetails: [{ id: 'sub-1', name: 'Physics' }],
        status: 'pending_review',
        rejectionReason: null,
        coverLetter: 'Excited to teach STEM.',
        qualifications: 'B.Sc Physics',
        reviewedAt: null,
        createdAt,
        updatedAt: createdAt,
      },
    ]);
  });
});
