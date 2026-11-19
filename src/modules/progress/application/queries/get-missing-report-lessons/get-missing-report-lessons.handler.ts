import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IProgressReadRepository } from '../../../domain';
import { GetMissingReportLessonsQuery } from './get-missing-report-lessons.query';
import { MissingReportLessonItemDto } from './missing-report-lessons.dto';

@QueryHandler(GetMissingReportLessonsQuery)
export class GetMissingReportLessonsHandler
  implements
    IQueryHandler<GetMissingReportLessonsQuery, MissingReportLessonItemDto[]>
{
  constructor(private readonly progressReadRepo: IProgressReadRepository) {}

  async execute(
    query: GetMissingReportLessonsQuery,
  ): Promise<MissingReportLessonItemDto[]> {
    const { orgId, filters } = query;

    const { orgSubjects, lessons, users } =
      await this.progressReadRepo.getMissingReportLessonsData(orgId, filters);

    if (lessons.length === 0) {
      return [];
    }

    const subjectMap = new Map(orgSubjects.map((s) => [s.id, s.name]));
    const userMap = new Map(users.map((u) => [u.id, u]));

    let items: MissingReportLessonItemDto[] = lessons.map((l) => {
      const teacher = userMap.get(l.teacherId);
      const teacherName = teacher
        ? `${teacher.firstName} ${teacher.lastName}`.trim()
        : 'Instructor';

      const students = l.classroom.enrollments
        .map((e) => userMap.get(e.studentId))
        .filter((u): u is NonNullable<typeof u> => Boolean(u))
        .map((u) => ({
          id: u.id,
          firstName: u.firstName,
          lastName: u.lastName,
          email: u.email,
          image: u.image ?? null,
        }));

      return {
        lessonId: l.id,
        classroomId: l.classroomId,
        classroomName: l.classroom.name,
        subjectId: l.classroom.subjectId,
        subjectName: subjectMap.get(l.classroom.subjectId) ?? 'Subject',
        teacherId: l.teacherId,
        teacherName,
        teacherAvatar: teacher?.image ?? null,
        scheduledAt: l.scheduledAt.toISOString(),
        durationMins: l.durationMins,
        status: l.status,
        students,
      };
    });

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(
        (i) =>
          i.classroomName.toLowerCase().includes(q) ||
          i.subjectName.toLowerCase().includes(q) ||
          i.teacherName.toLowerCase().includes(q) ||
          i.students.some(
            (s) =>
              `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
              s.email.toLowerCase().includes(q),
          ),
      );
    }

    return items;
  }
}
