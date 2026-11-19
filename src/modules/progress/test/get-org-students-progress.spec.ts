import { GetOrgStudentsProgressHandler } from '../application/queries/get-org-students-progress/get-org-students-progress.handler';
import { GetOrgStudentsProgressQuery } from '../application/queries/get-org-students-progress/get-org-students-progress.query';

describe('GetOrgStudentsProgressHandler mastery scale normalization', () => {
  it('normalizes 0-1 mastery decimals to 0-100 percentages for tier classification', async () => {
    const mockPrisma: any = {
      classroom: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'c1', name: 'Math', subjectId: 's1' }]),
      },
      organizationSubject: {
        findMany: jest.fn().mockResolvedValue([{ id: 's1', name: 'Math' }]),
      },
      studentEnrollment: {
        findMany: jest.fn().mockResolvedValue([
          {
            studentId: 'stu-1',
            classroom: { id: 'c1', name: 'Math', subjectId: 's1' },
          },
          {
            studentId: 'stu-2',
            classroom: { id: 'c1', name: 'Math', subjectId: 's1' },
          },
        ]),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'stu-1', firstName: 'Alice', lastName: 'A', email: 'a@t.com', image: null },
          { id: 'stu-2', firstName: 'Bob', lastName: 'B', email: 'b@t.com', image: null },
        ]),
      },
      studentProfile: { findMany: jest.fn().mockResolvedValue([]) },
      studentProgressSummary: {
        findMany: jest.fn().mockResolvedValue([
          {
            studentId: 'stu-1',
            totalLessonsAttended: 4,
            totalLessonsMissed: 0,
            totalAssessments: 2,
            masteredTopicsCount: 2,
            inProgressTopicsCount: 0,
            notStartedTopicsCount: 0,
            averageScorePercent: 88,
            overallMasteryLevel: 0.85,
            lastLessonAt: new Date(),
            lastUpdatedAt: new Date(),
          },
          {
            studentId: 'stu-2',
            totalLessonsAttended: 2,
            totalLessonsMissed: 1,
            totalAssessments: 1,
            masteredTopicsCount: 0,
            inProgressTopicsCount: 1,
            notStartedTopicsCount: 0,
            averageScorePercent: 35,
            overallMasteryLevel: 35,
            lastLessonAt: new Date(),
            lastUpdatedAt: new Date(),
          },
        ]),
      },
      lessonReport: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const handler = new GetOrgStudentsProgressHandler(mockPrisma);
    const result = await handler.execute(new GetOrgStudentsProgressQuery('org-1'));

    const alice = result.students.find((s) => s.studentId === 'stu-1')!;
    const bob = result.students.find((s) => s.studentId === 'stu-2')!;

    expect(alice.summary.overallMasteryLevel).toBe(85);
    expect(alice.summary.masteryTier).toBe('Mastered');
    expect(bob.summary.overallMasteryLevel).toBe(35);
    expect(bob.summary.masteryTier).toBe('Needs Support');
  });
});
