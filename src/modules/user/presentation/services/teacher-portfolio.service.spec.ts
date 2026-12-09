import { NotFoundException } from '@nestjs/common';
import { TeacherPortfolioService } from './teacher-portfolio.service';

describe('TeacherPortfolioService', () => {
  it('computes cross-organization career stats and public affiliations by userId', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'teacher-1',
          userType: 'teacher',
          firstName: 'Ada',
          lastName: 'Okafor',
          image: null,
          createdAt: new Date('2025-01-01T00:00:00.000Z'),
        }),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'teacher-1',
            firstName: 'Ada',
            lastName: 'Okafor',
            image: null,
            createdAt: new Date('2025-01-01T00:00:00.000Z'),
          },
        ]),
      },
      teacherProfile: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'tp-1',
            userId: 'teacher-1',
            headline: 'IGCSE Mathematics Lead',
            bio: 'Passionate STEM educator.',
            avatarUrl: null,
            qualification: 'M.Sc. Mathematics',
            yearOfExperience: 7,
            subjects: ['Mathematics', 'Physics'],
            accomplishments: [
              { title: 'Cambridge Examiner', issuer: 'CIE', year: '2023' },
            ],
          },
        ]),
      },
      lesson: {
        findMany: jest.fn().mockResolvedValue([
          {
            teacherId: 'teacher-1',
            coverTeacherId: null,
            classroomId: 'cls-1',
            orgId: 'org-1',
            durationMins: 60,
          },
          {
            teacherId: 'teacher-1',
            coverTeacherId: null,
            classroomId: 'cls-2',
            orgId: 'org-2',
            durationMins: 90,
          },
        ]),
      },
      lessonReport: {
        findMany: jest.fn().mockResolvedValue([
          {
            teacherId: 'teacher-1',
            studentId: 'stu-1',
            overallRating: 5,
            orgId: 'org-1',
          },
          {
            teacherId: 'teacher-1',
            studentId: 'stu-2',
            overallRating: 4,
            orgId: 'org-2',
          },
        ]),
      },
      classroom: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'cls-1', primaryTeacherId: 'teacher-1' },
        ]),
      },
      studentEnrollment: {
        findMany: jest.fn().mockResolvedValue([
          { classroomId: 'cls-1', studentId: 'stu-1' },
          { classroomId: 'cls-2', studentId: 'stu-3' },
        ]),
      },
      organizationMembership: {
        findMany: jest.fn().mockResolvedValue([
          { userId: 'teacher-1', orgId: 'org-1', role: 'Teacher' },
          { userId: 'teacher-1', orgId: 'org-2', role: 'LeadTeacher' },
        ]),
      },
      organization: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            { id: 'org-1', ownerId: 'teacher-1' },
          ])
          .mockResolvedValueOnce([
            {
              id: 'org-1',
              ownerId: 'teacher-1',
              name: 'Apex STEM',
              slug: 'apex-stem',
              logoUrl: null,
              country: 'NG',
            },
          ])
          .mockResolvedValueOnce([
            {
              id: 'org-2',
              name: 'Bright Future Academy',
              slug: 'bright-future',
              logoUrl: null,
              country: 'GB',
            },
          ]),
      },
    };

    const service = new TeacherPortfolioService(prisma as never);
    const profile = await service.getPublicTeacherProfile('teacher-1');

    expect(profile.careerStats).toEqual({
      completedLessonsCount: 2,
      teachingHours: 2.5,
      studentsTaughtCount: 3,
      academiesCount: 2,
      reportsSubmittedCount: 2,
      averageRating: 4.5,
    });
    expect(profile.affiliations).toHaveLength(2);
    expect(profile.accomplishments).toEqual([
      { title: 'Cambridge Examiner', issuer: 'CIE', year: '2023' },
    ]);
  });

  it('throws NotFoundException when public educator user is missing', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };

    const service = new TeacherPortfolioService(prisma as never);
    await expect(service.getPublicTeacherProfile('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
