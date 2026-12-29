/**
 * Purpose: Lists classrooms in an organization (optionally scoped to a lead teacher).
 * Responsibilities: Queries classrooms via IClassroomRepository and enriches each DTO with active enrolled studentCount.
 * Non-responsibilities: Does not enforce HTTP RBAC (handled by ClassroomController).
 * Collaborators: IClassroomRepository, IStudentEnrollmentRepository.
 */
import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ListClassroomsQuery } from './list-classrooms.query';
import { ClassroomDto } from '../get-classroom-by-id/get-classroom-by-id.dto';
import {
  IClassroomRepository,
  IStudentEnrollmentRepository,
} from '../../../domain';

@QueryHandler(ListClassroomsQuery)
export class ListClassroomsHandler
  implements IQueryHandler<ListClassroomsQuery, ClassroomDto[]>
{
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    @Optional()
    private readonly enrollmentRepository?: IStudentEnrollmentRepository,
  ) {}

  async execute(query: ListClassroomsQuery): Promise<ClassroomDto[]> {
    const classrooms = query.teacherId
      ? await this.classroomRepository.findByTeacherId(
          query.orgId,
          query.teacherId,
        )
      : await this.classroomRepository.findByOrgId(query.orgId);

    const activeCountByClassroom = new Map<string, number>();
    if (this.enrollmentRepository && classrooms.length > 0) {
      const enrollments = await this.enrollmentRepository.findByOrganizationId(
        query.orgId,
      );
      for (const e of enrollments) {
        if (e.status === 'active') {
          activeCountByClassroom.set(
            e.classroomId,
            (activeCountByClassroom.get(e.classroomId) ?? 0) + 1,
          );
        }
      }
    }

    return classrooms.map((classroom) => ({
      id: classroom.id.value,
      orgId: classroom.orgId,
      name: classroom.name,
      subjectId: classroom.subjectId,
      primaryTeacherId: classroom.primaryTeacherId,
      status: classroom.status,
      lessonDurationMins: classroom.lessonDurationMins,
      maxStudents: classroom.maxStudents,
      studentCount: activeCountByClassroom.get(classroom.id.value) ?? 0,
      recurrence: {
        daysOfWeek: [...classroom.recurrence.daysOfWeek],
        dayOfWeek: classroom.recurrence.dayOfWeek,
        startTime: classroom.recurrence.startTime,
        timezone: classroom.recurrence.timezone,
        intervalWeeks: classroom.recurrence.intervalWeeks,
        effectiveFrom: classroom.recurrence.effectiveFrom,
        effectiveUntil: classroom.recurrence.effectiveUntil,
      },
      createdAt: classroom.createdAt,
      updatedAt: classroom.updatedAt,
    }));
  }
}
