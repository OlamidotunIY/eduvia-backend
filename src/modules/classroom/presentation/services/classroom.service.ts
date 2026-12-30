import { Injectable } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  CreateClassroomCommand,
  CreateClassroomResult,
  PauseClassroomCommand,
  CloseClassroomCommand,
  DeleteClassroomCommand,
  ReopenClassroomCommand,
  UpdateClassroomCommand,
  EnrollStudentCommand,
  RemoveStudentCommand,
  ScheduleLessonCommand,
  RescheduleLessonCommand,
  StartLessonCommand,
  CompleteLessonCommand,
  CancelLessonCommand,
  MarkStudentNoShowCommand,
  MarkTeacherNoShowCommand,
  AssignCoverTeacherCommand,
  type TeacherOwnershipActor,
} from '../../application/commands';
import {
  GetClassroomByIdQuery,
  ListClassroomsQuery,
  GetLessonByIdQuery,
  ListLessonsQuery,
  ListClassroomLessonsQuery,
  ClassroomDto,
  LessonDto,
  ClassroomStudentDTO,
  GetClassroomStudentsQuery,
  ListClassroomLearnerCandidatesQuery,
  ClassroomLearnerCandidateDTO,
} from '../../application/queries';
import {
  CreateClassroomDto,
  UpdateClassroomDto,
  AddStudentDto,
  ScheduleLessonDto,
  RescheduleLessonDto,
  CancelLessonDto,
  AssignCoverTeacherDto,
} from '../dto';
import { LessonFilters } from '../../domain';

@Injectable()
export class ClassroomService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  async createClassroom(
    orgId: string,
    dto: CreateClassroomDto,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<CreateClassroomResult> {
    return this.commandBus.execute(
      new CreateClassroomCommand({
        orgId,
        name: dto.name,
        subjectId: dto.subjectId,
        countryCode: dto.countryCode,
        jurisdictionCode: dto.jurisdictionCode,
        primaryTeacherId: dto.primaryTeacherId,
        lessonDurationMins: dto.lessonDurationMins,
        maxStudents: dto.maxStudents,
        recurrenceDaysOfWeek: this.resolveRecurrenceDays(
          dto.recurrenceDaysOfWeek,
          dto.recurrenceDayOfWeek,
        ),
        recurrenceStartTime: dto.recurrenceStartTime,
        recurrenceTimezone: dto.recurrenceTimezone,
        recurrenceIntervalWeeks: dto.recurrenceIntervalWeeks,
        recurrenceEffectiveFrom: new Date(dto.recurrenceEffectiveFrom),
        recurrenceEffectiveUntil: dto.recurrenceEffectiveUntil
          ? new Date(dto.recurrenceEffectiveUntil)
          : null,
        correlationId,
        ...actor,
      }),
    );
  }

  async listClassrooms(
    orgId: string,
    teacherId?: string,
  ): Promise<ClassroomDto[]> {
    return this.queryBus.execute(new ListClassroomsQuery(orgId, teacherId));
  }

  async getClassroom(
    orgId: string,
    classroomId: string,
  ): Promise<ClassroomDto> {
    return this.queryBus.execute(new GetClassroomByIdQuery(classroomId, orgId));
  }

  async getClassroomStudents(
    orgId: string,
    classroomId: string,
  ): Promise<ClassroomStudentDTO[]> {
    return this.queryBus.execute(
      new GetClassroomStudentsQuery(classroomId, orgId),
    );
  }

  async listLearnerCandidates(
    orgId: string,
    classroomId: string,
  ): Promise<ClassroomLearnerCandidateDTO[]> {
    return this.queryBus.execute(
      new ListClassroomLearnerCandidatesQuery(classroomId, orgId),
    );
  }

  async updateClassroom(
    orgId: string,
    classroomId: string,
    dto: UpdateClassroomDto,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new UpdateClassroomCommand({
        classroomId,
        orgId,
        name: dto.name,
        lessonDurationMins: dto.lessonDurationMins,
        maxStudents: dto.maxStudents,
        primaryTeacherId: dto.primaryTeacherId,
        recurrenceDaysOfWeek:
          dto.recurrenceDaysOfWeek === undefined &&
          dto.recurrenceDayOfWeek === undefined
            ? undefined
            : this.resolveRecurrenceDays(
                dto.recurrenceDaysOfWeek,
                dto.recurrenceDayOfWeek,
              ),
        recurrenceStartTime: dto.recurrenceStartTime,
        recurrenceTimezone: dto.recurrenceTimezone,
        recurrenceIntervalWeeks: dto.recurrenceIntervalWeeks,
        recurrenceEffectiveFrom: dto.recurrenceEffectiveFrom
          ? new Date(dto.recurrenceEffectiveFrom)
          : undefined,
        recurrenceEffectiveUntil:
          dto.recurrenceEffectiveUntil === undefined
            ? undefined
            : dto.recurrenceEffectiveUntil
              ? new Date(dto.recurrenceEffectiveUntil)
              : null,
        correlationId,
        ...actor,
      }),
    );
  }

  async pauseClassroom(
    orgId: string,
    classroomId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new PauseClassroomCommand({
        classroomId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async closeClassroom(
    orgId: string,
    classroomId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new CloseClassroomCommand({
        classroomId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async deleteClassroom(
    orgId: string,
    classroomId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new DeleteClassroomCommand({
        classroomId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async reopenClassroom(
    orgId: string,
    classroomId: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new ReopenClassroomCommand({ classroomId, orgId, ...actor }),
    );
  }

  async enrollStudent(
    orgId: string,
    classroomId: string,
    dto: AddStudentDto,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ id: string }> {
    return this.commandBus.execute(
      new EnrollStudentCommand({
        classroomId,
        studentId: dto.studentId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async removeStudent(
    orgId: string,
    classroomId: string,
    studentId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new RemoveStudentCommand({
        classroomId,
        studentId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async listLessons(
    orgId: string,
    filters?: LessonFilters,
  ): Promise<LessonDto[]> {
    return this.queryBus.execute(new ListLessonsQuery(orgId, filters));
  }

  async listClassroomLessons(
    orgId: string,
    classroomId: string,
    fromDate?: string,
    toDate?: string,
  ): Promise<LessonDto[]> {
    return this.queryBus.execute(
      new ListClassroomLessonsQuery(
        classroomId,
        orgId,
        fromDate ? new Date(fromDate) : undefined,
        toDate ? new Date(toDate) : undefined,
      ),
    );
  }

  async getLesson(orgId: string, lessonId: string): Promise<LessonDto> {
    return this.queryBus.execute(new GetLessonByIdQuery(lessonId, orgId));
  }

  async scheduleLesson(
    orgId: string,
    classroomId: string,
    dto: ScheduleLessonDto,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ id: string }> {
    return this.commandBus.execute(
      new ScheduleLessonCommand({
        classroomId,
        orgId,
        scheduledAt: new Date(dto.scheduledAt),
        durationMins: dto.durationMins,
        teacherId: dto.teacherId,
        isRecurring: dto.isRecurring,
        correlationId,
        ...actor,
      }),
    );
  }

  async rescheduleLesson(
    orgId: string,
    lessonId: string,
    dto: RescheduleLessonDto,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new RescheduleLessonCommand({
        lessonId,
        orgId,
        scheduledAt: new Date(dto.scheduledAt),
        durationMins: dto.durationMins,
        correlationId,
        ...actor,
      }),
    );
  }

  async startLesson(
    orgId: string,
    lessonId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean; meetLink: string | null }> {
    return this.commandBus.execute(
      new StartLessonCommand({
        lessonId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async completeLesson(
    orgId: string,
    lessonId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new CompleteLessonCommand({
        lessonId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async cancelLesson(
    orgId: string,
    lessonId: string,
    dto: CancelLessonDto,
    cancelledBy: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new CancelLessonCommand({
        lessonId,
        orgId,
        reason: dto.reason,
        cancelledBy,
        correlationId,
        ...actor,
      }),
    );
  }

  async markStudentNoShow(
    orgId: string,
    lessonId: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new MarkStudentNoShowCommand({
        lessonId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async markTeacherNoShow(
    orgId: string,
    lessonId: string,
    markedBy: string,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new MarkTeacherNoShowCommand({
        lessonId,
        orgId,
        markedBy,
        correlationId,
        ...actor,
      }),
    );
  }

  async assignCoverTeacher(
    orgId: string,
    lessonId: string,
    dto: AssignCoverTeacherDto,
    correlationId?: string,
    actor?: TeacherOwnershipActor,
  ): Promise<{ success: boolean }> {
    return this.commandBus.execute(
      new AssignCoverTeacherCommand({
        lessonId,
        orgId,
        coverTeacherId: dto.coverTeacherId,
        correlationId,
        ...actor,
      }),
    );
  }

  private resolveRecurrenceDays(
    daysOfWeek: number[] | undefined,
    dayOfWeek: number | undefined,
  ): number[] {
    return daysOfWeek ?? (dayOfWeek === undefined ? [] : [dayOfWeek]);
  }
}
