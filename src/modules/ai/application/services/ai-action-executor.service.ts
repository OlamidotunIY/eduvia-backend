import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  IClassroomQueryPort,
  IOrganizationQueryPort,
  PrismaService,
} from '@modules/shared';
import {
  AiToolDescriptor,
  findAiWriteToolDescriptor,
  stripToolIdentityOverrides,
} from '../../domain';
import { CreateClassroomCommand } from '../../../classroom/application/commands/create-classroom/create-classroom.command';
import { UpdateClassroomCommand } from '../../../classroom/application/commands/update-classroom/update-classroom.command';
import { PauseClassroomCommand } from '../../../classroom/application/commands/pause-classroom/pause-classroom.command';
import { CloseClassroomCommand } from '../../../classroom/application/commands/close-classroom/close-classroom.command';
import { EnrollStudentCommand } from '../../../classroom/application/commands/enroll-student/enroll-student.command';
import { RemoveStudentCommand } from '../../../classroom/application/commands/remove-student/remove-student.command';
import { ScheduleLessonCommand } from '../../../classroom/application/commands/schedule-lesson/schedule-lesson.command';
import { RescheduleLessonCommand } from '../../../classroom/application/commands/reschedule-lesson/reschedule-lesson.command';
import { StartLessonCommand } from '../../../classroom/application/commands/start-lesson/start-lesson.command';
import { CompleteLessonCommand } from '../../../classroom/application/commands/complete-lesson/complete-lesson.command';
import { CancelLessonCommand } from '../../../classroom/application/commands/cancel-lesson/cancel-lesson.command';
import { AssignCoverTeacherCommand } from '../../../classroom/application/commands/assign-cover-teacher/assign-cover-teacher.command';
import { SaveLessonPlanCommand } from '../../../board/application/commands/save-lesson-plan/save-lesson-plan.command';
import { AttachBoardQuestionCommand } from '../../../board/application/commands/attach-board-question/attach-board-question.command';
import { SwitchBoardModeCommand } from '../../../board/application/commands/switch-board-mode/switch-board-mode.command';
import { UpsertBoardObjectCommand } from '../../../board/application/commands/upsert-board-object/upsert-board-object.command';
import { CreateQuestionCommand } from '../../../assessment/application/commands/create-question/create-question.command';
import { UpdateQuestionContentCommand } from '../../../assessment/application/commands/update-question-content/update-question-content.command';
import { PublishQuestionCommand } from '../../../assessment/application/commands/publish-question/publish-question.command';
import { CreateConversationCommand } from '../../../messaging/application/commands/create-conversation/create-conversation.command';
import { SendMessageCommand } from '../../../messaging/application/commands/send-message/send-message.command';
import { ApproveAiSummaryCommand } from '../../../progress/application/commands/approve-ai-summary/approve-ai-summary.command';
import { SubmitLessonReportCommand } from '../../../progress/application/commands/submit-lesson-report/submit-lesson-report.command';
import { GetClassroomByIdQuery } from '../../../classroom/application/queries/get-classroom-by-id/get-classroom-by-id.query';
import { GetLessonByIdQuery } from '../../../classroom/application/queries/get-lesson-by-id/get-lesson-by-id.query';
import { GetBoardByIdQuery } from '../../../board/application/queries/get-board-by-id/get-board-by-id.query';
import { GetBoardByLessonIdQuery } from '../../../board/application/queries/get-board-by-lesson-id/get-board-by-lesson-id.query';
import { GetLessonReportQuery } from '../../../progress/application/queries/get-lesson-report/get-lesson-report.query';
import { GetConversationDetailQuery } from '../../../messaging/application/queries/get-conversation-detail/get-conversation-detail.query';
import { GetUserConversationsQuery } from '../../../messaging/application/queries/get-user-conversations/get-user-conversations.query';
import {
  BoardMode,
  QuestionMode,
} from '../../../board/domain';
import {
  ProvenanceSource,
  QuestionOwnerType,
  QuestionType,
} from '../../../assessment/domain';
import { ConversationType } from '../../../messaging/domain';
import { OrganizationPermission } from '../../../org/domain';
import { AiToolExecutionScope } from './ai-tool-gateway.service';

@Injectable()
export class AiActionExecutorService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly orgQueryPort: IOrganizationQueryPort,
    @Optional()
    @Inject(IClassroomQueryPort)
    private readonly classroomQueryPort?: IClassroomQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  public sanitizeAndValidateProposal(
    livePermissions: string[],
    toolName: string,
    rawArguments: Record<string, any>,
  ): {
    descriptor: AiToolDescriptor;
    sanitizedArguments: Record<string, any>;
  } {
    const descriptor = findAiWriteToolDescriptor(toolName);
    if (!descriptor || descriptor.mode !== 'write') {
      throw new ForbiddenException(
        `Unknown or unauthorized write tool '${toolName}'.`,
      );
    }
    if (!livePermissions.includes(descriptor.requiredPermission)) {
      throw new ForbiddenException(
        `Teacher lacks permission '${descriptor.requiredPermission}' required by '${toolName}'.`,
      );
    }
    const sanitizedArguments = stripToolIdentityOverrides(rawArguments ?? {});
    this.validateRequiredArguments(toolName, sanitizedArguments);
    return { descriptor, sanitizedArguments };
  }

  public async executeApprovedAction(params: {
    scope: AiToolExecutionScope;
    toolName: string;
    arguments: Record<string, any>;
    correlationId: string;
  }): Promise<Record<string, any>> {
    const descriptor = findAiWriteToolDescriptor(params.toolName);
    if (!descriptor) {
      throw new ForbiddenException(
        `Unknown or unauthorized write tool '${params.toolName}'.`,
      );
    }
    if (!params.scope.livePermissions.includes(descriptor.requiredPermission)) {
      throw new ForbiddenException(
        `Teacher lacks permission '${descriptor.requiredPermission}' required by '${params.toolName}'.`,
      );
    }

    const args = stripToolIdentityOverrides(params.arguments ?? {});
    this.validateRequiredArguments(params.toolName, args);

    switch (params.toolName) {
      case 'create_classroom':
        return this.executeCreateClassroom(
          params.scope,
          args,
          params.correlationId,
        );
      case 'update_classroom':
        return this.executeUpdateClassroom(
          params.scope,
          args,
          params.correlationId,
        );
      case 'pause_classroom':
        return this.executePauseClassroom(
          params.scope,
          args,
          params.correlationId,
        );
      case 'close_classroom':
        return this.executeCloseClassroom(
          params.scope,
          args,
          params.correlationId,
        );
      case 'enroll_student':
        return this.executeEnrollStudent(
          params.scope,
          args,
          params.correlationId,
        );
      case 'remove_student':
        return this.executeRemoveStudent(
          params.scope,
          args,
          params.correlationId,
        );
      case 'schedule_lesson':
        return this.executeScheduleLesson(
          params.scope,
          args,
          params.correlationId,
        );
      case 'reschedule_lesson':
        return this.executeRescheduleLesson(
          params.scope,
          args,
          params.correlationId,
        );
      case 'bulk_update_lessons':
        return this.executeBulkUpdateLessons(
          params.scope,
          args,
          params.correlationId,
        );
      case 'start_lesson':
        return this.executeStartLesson(params.scope, args, params.correlationId);
      case 'complete_lesson':
        return this.executeCompleteLesson(
          params.scope,
          args,
          params.correlationId,
        );
      case 'cancel_lesson':
        return this.executeCancelLesson(
          params.scope,
          args,
          params.correlationId,
        );
      case 'assign_cover_teacher':
        return this.executeAssignCoverTeacher(
          params.scope,
          args,
          params.correlationId,
        );
      case 'save_lesson_plan':
        return this.executeSaveLessonPlan(params.scope, args);
      case 'create_assignment':
        return this.executeCreateAssignment(
          params.scope,
          args,
          params.correlationId,
        );
      case 'update_assignment':
        return this.executeUpdateAssignment(params.scope, args);
      case 'publish_assignment':
        return this.executePublishAssignment(
          params.scope,
          args,
          params.correlationId,
        );
      case 'send_classroom_message':
        return this.executeSendClassroomMessage(params.scope, args);
      case 'send_student_message':
        return this.executeSendStudentMessage(params.scope, args);
      case 'submit_lesson_report':
        return this.executeSubmitLessonReport(
          params.scope,
          args,
          params.correlationId,
        );
      case 'upsert_board_math_object':
        return this.executeUpsertBoardMathObject(params.scope, args);
      case 'upsert_board_graph_object':
        return this.executeUpsertBoardGraphObject(params.scope, args);
      default:
        throw new ForbiddenException(
          `Write tool '${params.toolName}' is not implemented.`,
        );
    }
  }

  private validateRequiredArguments(
    toolName: string,
    args: Record<string, any>,
  ): void {
    switch (toolName) {
      case 'create_classroom':
        this.requireString(args, 'name');
        if (
          !(typeof args.subjectCode === 'string' && args.subjectCode.trim()) &&
          !(typeof args.subjectId === 'string' && args.subjectId.trim()) &&
          !(typeof args.subjectName === 'string' && args.subjectName.trim())
        ) {
          throw new BadRequestException(
            'Either subjectCode, subjectName, or subjectId is required to create a classroom.',
          );
        }
        this.requirePositiveInt(args, 'lessonDurationMins');
        if (
          !Array.isArray(args.recurrenceDaysOfWeek) ||
          args.recurrenceDaysOfWeek.length === 0
        ) {
          throw new BadRequestException(
            'recurrenceDaysOfWeek must be a non-empty array of integers (0-6).',
          );
        }
        this.requireString(args, 'recurrenceStartTime');
        this.requireString(args, 'recurrenceTimezone');
        this.requireDate(args, 'recurrenceEffectiveFrom');
        if (args.recurrenceEffectiveUntil) {
          this.requireDate(args, 'recurrenceEffectiveUntil');
        }
        return;
      case 'update_classroom':
      case 'pause_classroom':
      case 'close_classroom':
        this.requireString(args, 'classroomId');
        if (args.recurrenceEffectiveFrom) {
          this.requireDate(args, 'recurrenceEffectiveFrom');
        }
        if (args.recurrenceEffectiveUntil) {
          this.requireDate(args, 'recurrenceEffectiveUntil');
        }
        return;
      case 'enroll_student':
      case 'remove_student':
        this.requireString(args, 'classroomId');
        this.requireString(args, 'studentId');
        return;
      case 'schedule_lesson':
        this.requireString(args, 'classroomId');
        this.requireDate(args, 'scheduledAt');
        return;
      case 'reschedule_lesson':
        this.requireString(args, 'lessonId');
        this.requireDate(args, 'scheduledAt');
        return;
      case 'bulk_update_lessons': {
        this.requireString(args, 'classroomId');
        const hasDuration = args.durationMins !== undefined;
        const hasStartTime =
          typeof args.startTime === 'string' && args.startTime.trim().length > 0;
        if (!hasDuration && !hasStartTime) {
          throw new BadRequestException(
            'bulk_update_lessons requires at least durationMins or startTime.',
          );
        }
        if (hasDuration) {
          this.requirePositiveInt(args, 'durationMins');
        }
        if (args.fromDate) {
          this.requireDate(args, 'fromDate');
        }
        if (args.toDate) {
          this.requireDate(args, 'toDate');
        }
        return;
      }
      case 'start_lesson':
      case 'complete_lesson':
        this.requireString(args, 'lessonId');
        return;
      case 'cancel_lesson':
        this.requireString(args, 'lessonId');
        this.requireString(args, 'reason');
        return;
      case 'assign_cover_teacher':
        this.requireString(args, 'lessonId');
        this.requireString(args, 'coverTeacherId');
        return;
      case 'upsert_board_math_object':
        this.requireString(args, 'boardId');
        this.requireString(args, 'objectId');
        this.requireString(args, 'latex');
        return;
      case 'upsert_board_graph_object':
        this.requireString(args, 'boardId');
        this.requireString(args, 'objectId');
        return;
      case 'save_lesson_plan':
      case 'publish_assignment': {
        const hasBoardId =
          typeof args.boardId === 'string' && args.boardId.trim().length > 0;
        const hasLessonId =
          typeof args.lessonId === 'string' && args.lessonId.trim().length > 0;
        if (!hasBoardId && !hasLessonId) {
          throw new BadRequestException(
            `Either 'boardId' or 'lessonId' is required for ${toolName}.`,
          );
        }
        return;
      }
      case 'create_assignment': {
        const hasBoardId =
          typeof args.boardId === 'string' && args.boardId.trim().length > 0;
        const hasLessonId =
          typeof args.lessonId === 'string' && args.lessonId.trim().length > 0;
        if (!hasBoardId && !hasLessonId) {
          throw new BadRequestException(
            "Either 'boardId' or 'lessonId' is required for create_assignment.",
          );
        }
        this.requirePositiveInt(args, 'maxMarks');
        const hasQuestionId =
          typeof args.questionId === 'string' &&
          args.questionId.trim().length > 0;
        if (!hasQuestionId) {
          this.requireString(args, 'stem');
          this.requireString(args, 'subject');
        }
        if (args.dueAt) {
          this.requireDate(args, 'dueAt');
        }
        return;
      }
      case 'update_assignment':
        this.requireString(args, 'questionId');
        return;
      case 'send_classroom_message': {
        const hasConvId =
          typeof args.conversationId === 'string' &&
          args.conversationId.trim().length > 0;
        const hasClassroomId =
          typeof args.classroomId === 'string' &&
          args.classroomId.trim().length > 0;
        if (!hasConvId && !hasClassroomId) {
          throw new BadRequestException(
            "Either 'conversationId' or 'classroomId' is required for send_classroom_message.",
          );
        }
        this.requireString(args, 'content');
        return;
      }
      case 'send_student_message':
        this.requireString(args, 'studentId');
        this.requireString(args, 'content');
        return;
      case 'submit_lesson_report':
        this.requireString(args, 'reportId');
        return;
      default:
        throw new ForbiddenException(`Unknown write tool '${toolName}'.`);
    }
  }

  private hasOrgWideManage(livePermissions: string[]): boolean {
    return livePermissions.includes(OrganizationPermission.MEMBERS_MANAGE);
  }

  private enforceOwnershipFlag(scope: AiToolExecutionScope): boolean {
    return !this.hasOrgWideManage(scope.livePermissions);
  }

  private requireString(args: Record<string, any>, key: string): string {
    const val = args[key];
    if (typeof val !== 'string' || !val.trim()) {
      throw new BadRequestException(`Argument '${key}' is required.`);
    }
    return val.trim();
  }

  private requirePositiveInt(args: Record<string, any>, key: string): number {
    const num = Number(args[key]);
    if (!Number.isInteger(num) || num <= 0) {
      throw new BadRequestException(
        `Argument '${key}' must be a positive integer.`,
      );
    }
    return num;
  }

  private requireDate(args: Record<string, any>, key: string): Date {
    const raw = args[key];
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      return raw;
    }
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new BadRequestException(`Date argument '${key}' is required.`);
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`Argument '${key}' is not a valid ISO date.`);
    }
    return parsed;
  }

  private async assertClassroomOwned(
    scope: AiToolExecutionScope,
    classroomId: string,
  ): Promise<any> {
    const classroom = await this.queryBus.execute(
      new GetClassroomByIdQuery(classroomId, scope.orgId),
    );
    if (
      this.enforceOwnershipFlag(scope) &&
      classroom.primaryTeacherId !== scope.teacherId
    ) {
      throw new ForbiddenException(
        'Teachers may only modify classrooms they teach.',
      );
    }
    return classroom;
  }

  private async assertLessonOwned(
    scope: AiToolExecutionScope,
    lessonId: string,
  ): Promise<any> {
    const lesson = await this.queryBus.execute(
      new GetLessonByIdQuery(lessonId, scope.orgId),
    );
    if (
      this.enforceOwnershipFlag(scope) &&
      lesson.teacherId !== scope.teacherId &&
      lesson.coverTeacherId !== scope.teacherId
    ) {
      throw new ForbiddenException(
        'Teachers may only modify lessons they teach or cover.',
      );
    }
    return lesson;
  }

  private parseWeekdayNumber(raw: unknown): number {
    if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 6) {
      return raw;
    }
    const normalized = String(raw ?? '').trim().toUpperCase();
    if (/^[0-6]$/.test(normalized)) {
      return Number(normalized);
    }
    const map: Record<string, number> = {
      SUNDAY: 0,
      SUN: 0,
      MONDAY: 1,
      MON: 1,
      TUESDAY: 2,
      TUE: 2,
      TUES: 2,
      WEDNESDAY: 3,
      WED: 3,
      THURSDAY: 4,
      THU: 4,
      THUR: 4,
      THURS: 4,
      FRIDAY: 5,
      FRI: 5,
      SATURDAY: 6,
      SAT: 6,
    };
    if (normalized in map) {
      return map[normalized];
    }
    throw new BadRequestException(
      `Invalid weekday '${String(raw)}'. Expected 0-6 or weekday name (e.g. THURSDAY, SATURDAY).`,
    );
  }

  private async resolveOrganizationSubjectId(
    orgId: string,
    args: Record<string, any>,
  ): Promise<string> {
    const rawCode =
      typeof args.subjectCode === 'string' ? args.subjectCode.trim() : '';
    const rawId =
      typeof args.subjectId === 'string' ? args.subjectId.trim() : '';
    const rawName =
      typeof args.subjectName === 'string' ? args.subjectName.trim() : '';

    if (this.prisma) {
      // 1. Direct fast lookup by PlatformSubject shortCode if subjectCode is provided
      if (rawCode) {
        const platformMatch = await this.prisma.platformSubject.findFirst({
          where: {
            OR: [
              { shortCode: rawCode },
              { shortCode: rawCode.toUpperCase() },
              { slug: rawCode.toLowerCase() },
            ],
            isActive: true,
          },
          select: { id: true },
        });
        if (platformMatch) {
          const orgMatch = await this.prisma.organizationSubject.findFirst({
            where: { orgId, platformSubjectId: platformMatch.id, isActive: true },
            select: { id: true },
          });
          if (orgMatch) return orgMatch.id;
        }
      }

      const subjects = await this.prisma.organizationSubject.findMany({
        where: { orgId, isActive: true },
        select: { id: true, name: true, platformSubjectId: true },
      });

      if (rawId && subjects.some((s) => s.id === rawId)) {
        return rawId;
      }

      const query = (rawCode || rawName || rawId).toLowerCase();
      if (query) {
        const exact = subjects.find((s) => s.name.toLowerCase() === query);
        if (exact) return exact.id;
        const partial = subjects.find(
          (s) =>
            s.name.toLowerCase().includes(query) ||
            query.includes(s.name.toLowerCase()),
        );
        if (partial) return partial.id;
      }
    }

    if (rawId) return rawId;
    throw new BadRequestException(
      `Could not find an active subject matching '${rawCode || rawName || rawId}' in this organization.`,
    );
  }

  private async executeCreateClassroom(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const resolvedSubjectId = await this.resolveOrganizationSubjectId(
      scope.orgId,
      args,
    );
    const parsedDaysOfWeek = Array.from(
      new Set(
        (args.recurrenceDaysOfWeek as unknown[]).map((d) =>
          this.parseWeekdayNumber(d),
        ),
      ),
    );
    const classroomId = await this.commandBus.execute(
      new CreateClassroomCommand({
        orgId: scope.orgId,
        name: this.requireString(args, 'name'),
        subjectId: resolvedSubjectId,
        primaryTeacherId: scope.teacherId,
        lessonDurationMins: this.requirePositiveInt(args, 'lessonDurationMins'),
        maxStudents:
          args.maxStudents !== undefined
            ? this.requirePositiveInt(args, 'maxStudents')
            : undefined,
        recurrenceDaysOfWeek: parsedDaysOfWeek,
        recurrenceStartTime: this.requireString(args, 'recurrenceStartTime'),
        recurrenceTimezone: this.requireString(args, 'recurrenceTimezone'),
        recurrenceIntervalWeeks:
          args.recurrenceIntervalWeeks !== undefined
            ? this.requirePositiveInt(args, 'recurrenceIntervalWeeks')
            : undefined,
        recurrenceEffectiveFrom: this.requireDate(
          args,
          'recurrenceEffectiveFrom',
        ),
        recurrenceEffectiveUntil: args.recurrenceEffectiveUntil
          ? this.requireDate(args, 'recurrenceEffectiveUntil')
          : null,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return {
      status: 'created',
      classroomId:
        typeof classroomId === 'string'
          ? classroomId
          : classroomId?.id ?? classroomId,
    };
  }

  private async executeUpdateClassroom(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    await this.assertClassroomOwned(scope, classroomId);
    await this.commandBus.execute(
      new UpdateClassroomCommand({
        classroomId,
        orgId: scope.orgId,
        name: typeof args.name === 'string' ? args.name.trim() : undefined,
        lessonDurationMins:
          args.lessonDurationMins !== undefined
            ? this.requirePositiveInt(args, 'lessonDurationMins')
            : undefined,
        maxStudents:
          args.maxStudents !== undefined
            ? this.requirePositiveInt(args, 'maxStudents')
            : undefined,
        recurrenceDaysOfWeek: Array.isArray(args.recurrenceDaysOfWeek)
          ? Array.from(
              new Set(
                (args.recurrenceDaysOfWeek as unknown[]).map((d) =>
                  this.parseWeekdayNumber(d),
                ),
              ),
            )
          : undefined,
        recurrenceStartTime:
          typeof args.recurrenceStartTime === 'string'
            ? args.recurrenceStartTime.trim()
            : undefined,
        recurrenceTimezone:
          typeof args.recurrenceTimezone === 'string'
            ? args.recurrenceTimezone.trim()
            : undefined,
        recurrenceIntervalWeeks:
          args.recurrenceIntervalWeeks !== undefined
            ? this.requirePositiveInt(args, 'recurrenceIntervalWeeks')
            : undefined,
        recurrenceEffectiveFrom: args.recurrenceEffectiveFrom
          ? this.requireDate(args, 'recurrenceEffectiveFrom')
          : undefined,
        recurrenceEffectiveUntil:
          args.recurrenceEffectiveUntil === null
            ? null
            : args.recurrenceEffectiveUntil
              ? this.requireDate(args, 'recurrenceEffectiveUntil')
              : undefined,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'updated', classroomId };
  }

  private async executePauseClassroom(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    await this.assertClassroomOwned(scope, classroomId);
    await this.commandBus.execute(
      new PauseClassroomCommand({
        classroomId,
        orgId: scope.orgId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'paused', classroomId };
  }

  private async executeCloseClassroom(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    await this.assertClassroomOwned(scope, classroomId);
    await this.commandBus.execute(
      new CloseClassroomCommand({
        classroomId,
        orgId: scope.orgId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'closed', classroomId };
  }

  private async executeEnrollStudent(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    const studentId = this.requireString(args, 'studentId');
    await this.assertClassroomOwned(scope, classroomId);
    const isMember = await this.orgQueryPort.isMember(scope.orgId, studentId);
    if (!isMember) {
      throw new ForbiddenException(
        `Student '${studentId}' is not a member of this organization.`,
      );
    }
    await this.commandBus.execute(
      new EnrollStudentCommand({
        classroomId,
        studentId,
        orgId: scope.orgId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'enrolled', classroomId, studentId };
  }

  private async executeRemoveStudent(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    const studentId = this.requireString(args, 'studentId');
    await this.assertClassroomOwned(scope, classroomId);
    await this.commandBus.execute(
      new RemoveStudentCommand({
        classroomId,
        studentId,
        orgId: scope.orgId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'removed', classroomId, studentId };
  }

  private async executeScheduleLesson(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    await this.assertClassroomOwned(scope, classroomId);
    const scheduledAt = this.requireDate(args, 'scheduledAt');
    const lessonId = await this.commandBus.execute(
      new ScheduleLessonCommand({
        classroomId,
        orgId: scope.orgId,
        scheduledAt,
        durationMins:
          args.durationMins !== undefined
            ? this.requirePositiveInt(args, 'durationMins')
            : undefined,
        teacherId: scope.teacherId,
        isRecurring: Boolean(args.isRecurring ?? false),
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return {
      status: 'scheduled',
      classroomId,
      lessonId: typeof lessonId === 'string' ? lessonId : lessonId?.id ?? lessonId,
    };
  }

  private async executeRescheduleLesson(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const lessonId = this.requireString(args, 'lessonId');
    await this.assertLessonOwned(scope, lessonId);
    const scheduledAt = this.requireDate(args, 'scheduledAt');
    await this.commandBus.execute(
      new RescheduleLessonCommand({
        lessonId,
        orgId: scope.orgId,
        scheduledAt,
        durationMins:
          args.durationMins !== undefined
            ? this.requirePositiveInt(args, 'durationMins')
            : undefined,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return {
      status: 'rescheduled',
      lessonId,
      scheduledAt: scheduledAt.toISOString(),
    };
  }

  private shiftDateToLocalTime(
    baseUtc: Date,
    startTime: string,
    timezone: string,
  ): Date {
    const [hoursStr, minsStr] = startTime.split(':');
    const targetHour = Number(hoursStr);
    const targetMin = Number(minsStr);
    if (
      !Number.isInteger(targetHour) ||
      !Number.isInteger(targetMin) ||
      targetHour < 0 ||
      targetHour > 23 ||
      targetMin < 0 ||
      targetMin > 59
    ) {
      throw new BadRequestException(
        `Invalid startTime '${startTime}'. Expected HH:mm.`,
      );
    }

    // Extract the local calendar date (YYYY-MM-DD) in the target IANA timezone.
    const dateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(baseUtc);
    const year = Number(dateParts.find((p) => p.type === 'year')?.value);
    const month = Number(dateParts.find((p) => p.type === 'month')?.value);
    const day = Number(dateParts.find((p) => p.type === 'day')?.value);

    // Approximate UTC timestamp and correct by the timezone's offset at that instant.
    const approxUtc = new Date(
      Date.UTC(year, month - 1, day, targetHour, targetMin, 0, 0),
    );
    const tzParts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(approxUtc);
    const renderedHour =
      Number(tzParts.find((p) => p.type === 'hour')?.value) % 24;
    const renderedMin = Number(tzParts.find((p) => p.type === 'minute')?.value);
    const renderedYear = Number(tzParts.find((p) => p.type === 'year')?.value);
    const renderedMonth = Number(
      tzParts.find((p) => p.type === 'month')?.value,
    );
    const renderedDay = Number(tzParts.find((p) => p.type === 'day')?.value);
    const renderedAsUtc = Date.UTC(
      renderedYear,
      renderedMonth - 1,
      renderedDay,
      renderedHour,
      renderedMin,
      0,
      0,
    );
    const offsetMs = renderedAsUtc - approxUtc.getTime();
    return new Date(approxUtc.getTime() - offsetMs);
  }

  private async executeBulkUpdateLessons(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const classroomId = this.requireString(args, 'classroomId');
    await this.assertClassroomOwned(scope, classroomId);

    const durationMins =
      args.durationMins !== undefined
        ? this.requirePositiveInt(args, 'durationMins')
        : undefined;
    const startTime =
      typeof args.startTime === 'string' && args.startTime.trim()
        ? args.startTime.trim()
        : undefined;
    const timezone =
      typeof args.timezone === 'string' && args.timezone.trim()
        ? args.timezone.trim()
        : 'UTC';
    const fromDate = args.fromDate ? this.requireDate(args, 'fromDate') : undefined;
    const toDate = args.toDate ? this.requireDate(args, 'toDate') : undefined;
    const explicitIds = Array.isArray(args.lessonIds)
      ? args.lessonIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
          .map((id: string) => id.trim())
      : undefined;

    if (!this.prisma) {
      throw new BadRequestException(
        'Bulk lesson updates require Prisma database access.',
      );
    }

    const lessons = await this.prisma.lesson.findMany({
      where: {
        orgId: scope.orgId,
        classroomId,
        status: 'scheduled',
        ...(explicitIds && explicitIds.length > 0 ? { id: { in: explicitIds } } : {}),
        ...(fromDate || toDate
          ? {
              scheduledAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
      },
      select: {
        id: true,
        scheduledAt: true,
        durationMins: true,
      },
      orderBy: { scheduledAt: 'asc' },
    });

    if (lessons.length === 0) {
      return {
        status: 'updated',
        classroomId,
        updatedCount: 0,
      };
    }

    if (!startTime && durationMins !== undefined) {
      const res = await this.prisma.lesson.updateMany({
        where: { id: { in: lessons.map((l) => l.id) }, orgId: scope.orgId },
        data: { durationMins },
      });
      return {
        status: 'updated',
        classroomId,
        updatedCount: res.count,
        durationMins,
      };
    }

    await this.prisma.$transaction(
      lessons.map((lesson) => {
        const nextScheduledAt = startTime
          ? this.shiftDateToLocalTime(lesson.scheduledAt, startTime, timezone)
          : lesson.scheduledAt;
        return this.prisma!.lesson.update({
          where: { id: lesson.id },
          data: {
            scheduledAt: nextScheduledAt,
            ...(durationMins !== undefined ? { durationMins } : {}),
          },
        });
      }),
    );

    return {
      status: 'updated',
      classroomId,
      updatedCount: lessons.length,
      ...(durationMins !== undefined ? { durationMins } : {}),
      ...(startTime ? { startTime, timezone } : {}),
      correlationId,
    };
  }

  private async executeStartLesson(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const lessonId = this.requireString(args, 'lessonId');
    await this.assertLessonOwned(scope, lessonId);
    await this.commandBus.execute(
      new StartLessonCommand({
        lessonId,
        orgId: scope.orgId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'started', lessonId };
  }

  private async executeCompleteLesson(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const lessonId = this.requireString(args, 'lessonId');
    await this.assertLessonOwned(scope, lessonId);
    await this.commandBus.execute(
      new CompleteLessonCommand({
        lessonId,
        orgId: scope.orgId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'completed', lessonId };
  }

  private async executeCancelLesson(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const lessonId = this.requireString(args, 'lessonId');
    const reason = this.requireString(args, 'reason');
    await this.assertLessonOwned(scope, lessonId);
    await this.commandBus.execute(
      new CancelLessonCommand({
        lessonId,
        orgId: scope.orgId,
        reason,
        cancelledBy: scope.teacherId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'cancelled', lessonId, reason };
  }

  private async executeAssignCoverTeacher(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const lessonId = this.requireString(args, 'lessonId');
    const coverTeacherId = this.requireString(args, 'coverTeacherId');
    await this.assertLessonOwned(scope, lessonId);
    const isCoverMember = await this.orgQueryPort.isMember(
      scope.orgId,
      coverTeacherId,
    );
    if (!isCoverMember) {
      throw new ForbiddenException(
        `Cover teacher '${coverTeacherId}' is not a member of this organization.`,
      );
    }
    await this.commandBus.execute(
      new AssignCoverTeacherCommand({
        lessonId,
        orgId: scope.orgId,
        coverTeacherId,
        correlationId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: this.enforceOwnershipFlag(scope),
      }),
    );
    return { status: 'cover_assigned', lessonId, coverTeacherId };
  }

  private async resolveOwnedBoardId(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ): Promise<string> {
    let boardId =
      typeof args.boardId === 'string' && args.boardId.trim()
        ? args.boardId.trim()
        : null;

    if (!boardId && typeof args.lessonId === 'string' && args.lessonId.trim()) {
      const lessonId = args.lessonId.trim();
      await this.assertLessonOwned(scope, lessonId);
      const board: any = await this.queryBus.execute(
        new GetBoardByLessonIdQuery(lessonId, scope.orgId),
      );
      boardId = board?.id ?? null;
    } else if (boardId) {
      const board: any = await this.queryBus.execute(
        new GetBoardByIdQuery(boardId, scope.orgId),
      );
      if (board?.lessonId) {
        await this.assertLessonOwned(scope, board.lessonId);
      }
    }

    if (!boardId) {
      throw new BadRequestException(
        'Could not resolve target learning board.',
      );
    }
    return boardId;
  }

  private async executeSaveLessonPlan(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const boardId = await this.resolveOwnedBoardId(scope, args);

    const result = await this.commandBus.execute(
      new SaveLessonPlanCommand({
        boardId,
        learningObjectives:
          typeof args.learningObjectives === 'string'
            ? args.learningObjectives
            : undefined,
        topicsCovered:
          typeof args.topicsCovered === 'string'
            ? args.topicsCovered
            : undefined,
        teachingNotes:
          typeof args.teachingNotes === 'string' ? args.teachingNotes : undefined,
        homeworkDescription:
          typeof args.homeworkDescription === 'string'
            ? args.homeworkDescription
            : undefined,
      }),
    );
    return {
      status: 'saved',
      boardId,
      plan: result?.plan ?? result,
    };
  }

  private async executeCreateAssignment(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const boardId = await this.resolveOwnedBoardId(scope, args);
    const maxMarks = this.requirePositiveInt(args, 'maxMarks');

    let questionId =
      typeof args.questionId === 'string' && args.questionId.trim()
        ? args.questionId.trim()
        : null;

    if (!questionId) {
      const questionType =
        typeof args.type === 'string' &&
        Object.values(QuestionType).includes(args.type as QuestionType)
          ? (args.type as QuestionType)
          : QuestionType.short_answer;
      const difficulty =
        typeof args.difficultyLevel === 'number' &&
        args.difficultyLevel >= 1 &&
        args.difficultyLevel <= 5
          ? Math.floor(args.difficultyLevel)
          : 2;

      const created: any = await this.commandBus.execute(
        new CreateQuestionCommand({
          ownerType: QuestionOwnerType.teacher,
          ownerId: scope.teacherId,
          orgId: scope.orgId,
          type: questionType,
          stem: this.requireString(args, 'stem'),
          options: Array.isArray(args.options) ? args.options : undefined,
          correctOptionKey:
            typeof args.correctOptionKey === 'string'
              ? args.correctOptionKey
              : null,
          markScheme:
            typeof args.markScheme === 'string' ? args.markScheme : null,
          maxMarks,
          difficultyLevel: difficulty,
          subject: this.requireString(args, 'subject'),
          provenance: {
            source: ProvenanceSource.ai_generated,
            createdBy: scope.teacherId,
          },
          isPublished: false,
          correlationId,
        }),
      );
      questionId = typeof created === 'string' ? created : created?.id;
    }

    if (!questionId) {
      throw new BadRequestException('Failed to create or resolve questionId.');
    }

    const mode =
      args.mode === QuestionMode.classwork
        ? QuestionMode.classwork
        : QuestionMode.assignment;

    const attachment = await this.commandBus.execute(
      new AttachBoardQuestionCommand({
        boardId,
        questionId,
        position:
          typeof args.position === 'number' && args.position >= 0
            ? Math.floor(args.position)
            : undefined,
        mode,
        maxMarks,
        showOptions:
          typeof args.showOptions === 'boolean' ? args.showOptions : undefined,
        dueAt: args.dueAt ? this.requireDate(args, 'dueAt') : null,
        correlationId,
      }),
    );

    return {
      status: 'created',
      boardId,
      questionId,
      mode,
      attachment,
    };
  }

  private async executeUpdateAssignment(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const questionId = this.requireString(args, 'questionId');
    await this.commandBus.execute(
      new UpdateQuestionContentCommand({
        questionId,
        stem: typeof args.stem === 'string' ? args.stem.trim() : undefined,
        options: Array.isArray(args.options) ? args.options : undefined,
        correctOptionKey:
          args.correctOptionKey === null ||
          typeof args.correctOptionKey === 'string'
            ? args.correctOptionKey
            : undefined,
        markScheme:
          args.markScheme === null || typeof args.markScheme === 'string'
            ? args.markScheme
            : undefined,
        maxMarks:
          args.maxMarks !== undefined
            ? this.requirePositiveInt(args, 'maxMarks')
            : undefined,
        actor: {
          role: 'teacher',
          userId: scope.teacherId,
          orgId: scope.orgId,
        },
      }),
    );

    return {
      status: 'updated',
      questionId,
    };
  }

  private async executePublishAssignment(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const boardId = await this.resolveOwnedBoardId(scope, args);

    const questionIds = new Set<string>();
    if (typeof args.questionId === 'string' && args.questionId.trim()) {
      questionIds.add(args.questionId.trim());
    }
    if (Array.isArray(args.questionIds)) {
      for (const id of args.questionIds) {
        if (typeof id === 'string' && id.trim()) {
          questionIds.add(id.trim());
        }
      }
    }

    for (const qId of questionIds) {
      await this.commandBus.execute(
        new PublishQuestionCommand({
          questionId: qId,
          actor: {
            role: 'teacher',
            userId: scope.teacherId,
            orgId: scope.orgId,
          },
          correlationId,
        }),
      );
    }

    await this.commandBus.execute(
      new SwitchBoardModeCommand({
        boardId,
        mode: BoardMode.assignment,
        changedBy: scope.teacherId,
        correlationId,
      }),
    );

    return {
      status: 'published',
      boardId,
      boardMode: BoardMode.assignment,
      publishedQuestionIds: Array.from(questionIds),
    };
  }

  private async executeSendClassroomMessage(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const content = this.requireString(args, 'content');
    let conversationId =
      typeof args.conversationId === 'string' && args.conversationId.trim()
        ? args.conversationId.trim()
        : null;

    if (!conversationId && typeof args.classroomId === 'string') {
      const classroomId = args.classroomId.trim();
      await this.assertClassroomOwned(scope, classroomId);
      const conversations: any[] = await this.queryBus.execute(
        new GetUserConversationsQuery(scope.teacherId, scope.orgId),
      );
      const matched = conversations.find(
        (c) =>
          c.classroomId === classroomId &&
          c.type === ConversationType.classroom_group &&
          c.parentId === null,
      );
      if (matched) {
        conversationId = matched.id;
      } else {
        conversationId = await this.commandBus.execute(
          new CreateConversationCommand(
            scope.orgId,
            ConversationType.classroom_group,
            [scope.teacherId],
            null,
            null,
            classroomId,
          ),
        );
      }
    }

    if (!conversationId) {
      throw new BadRequestException(
        'Could not resolve classroom group conversation.',
      );
    }

    const detail: any = await this.queryBus.execute(
      new GetConversationDetailQuery(conversationId, scope.teacherId),
    );
    if (detail.orgId !== scope.orgId) {
      throw new ForbiddenException(
        'Conversation does not belong to active organization.',
      );
    }
    if (
      !detail.classroomId ||
      detail.parentId !== null ||
      detail.type === ConversationType.parent_admin
    ) {
      throw new ForbiddenException(
        'AI actions can only send messages to classroom group threads, never direct parent conversations.',
      );
    }
    const messageId = await this.commandBus.execute(
      new SendMessageCommand(
        conversationId,
        scope.teacherId,
        content,
        typeof args.attachmentUrl === 'string' ? args.attachmentUrl : null,
      ),
    );
    return {
      status: 'sent',
      conversationId,
      messageId,
    };
  }

  private async executeSendStudentMessage(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    if (args.parentId !== undefined && args.parentId !== null) {
      throw new ForbiddenException(
        'Teachers are prohibited from using AI to message parents directly.',
      );
    }

    const studentId = this.requireString(args, 'studentId');
    if (studentId === scope.teacherId) {
      throw new BadRequestException('Cannot send a direct message to self.');
    }
    const content = this.requireString(args, 'content');

    const isOrgMember = await this.orgQueryPort.isMember(
      scope.orgId,
      studentId,
    );
    const enrolledClassrooms = this.classroomQueryPort
      ? (await this.classroomQueryPort.getStudentClassrooms(studentId)).filter(
          (c) => c.orgId === scope.orgId,
        )
      : [];

    if (!isOrgMember && enrolledClassrooms.length === 0) {
      throw new ForbiddenException(
        `Student '${studentId}' is not enrolled in this organization.`,
      );
    }

    if (this.enforceOwnershipFlag(scope) && enrolledClassrooms.length > 0) {
      const requestedClassroomId =
        typeof args.classroomId === 'string' && args.classroomId.trim()
          ? args.classroomId.trim()
          : null;
      const targetClassroomIds = requestedClassroomId
        ? [requestedClassroomId]
        : enrolledClassrooms.map((c) => c.classroomId);

      let teachesStudent = false;
      for (const clsId of targetClassroomIds) {
        const cls = await this.queryBus.execute(
          new GetClassroomByIdQuery(clsId, scope.orgId),
        );
        if (cls?.primaryTeacherId === scope.teacherId) {
          teachesStudent = true;
          break;
        }
      }
      if (!teachesStudent) {
        throw new ForbiddenException(
          'Teachers may only message students enrolled in classrooms they teach.',
        );
      }
    }

    const conversationId = await this.commandBus.execute(
      new CreateConversationCommand(
        scope.orgId,
        ConversationType.student_teacher,
        [scope.teacherId, studentId],
        studentId,
        null,
        typeof args.classroomId === 'string' ? args.classroomId.trim() : null,
        typeof args.subject === 'string' ? args.subject.trim() : null,
      ),
    );

    const detail: any = await this.queryBus.execute(
      new GetConversationDetailQuery(conversationId, scope.teacherId),
    );
    if (
      detail.orgId !== scope.orgId ||
      detail.type !== ConversationType.student_teacher ||
      detail.parentId !== null
    ) {
      throw new ForbiddenException(
        'Direct parent conversations are prohibited for AI teacher messaging.',
      );
    }

    const messageId = await this.commandBus.execute(
      new SendMessageCommand(
        conversationId,
        scope.teacherId,
        content,
        typeof args.attachmentUrl === 'string' ? args.attachmentUrl : null,
      ),
    );

    return {
      status: 'sent',
      conversationId,
      studentId,
      messageId,
    };
  }

  private async executeSubmitLessonReport(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
    correlationId: string,
  ) {
    const reportId = this.requireString(args, 'reportId');
    const enforceOwnership = this.enforceOwnershipFlag(scope);
    const report: any = await this.queryBus.execute(
      new GetLessonReportQuery(reportId, 'teacher', scope.orgId),
    );
    if (enforceOwnership && report?.teacherId !== scope.teacherId) {
      throw new ForbiddenException(
        'Teachers may only submit lesson reports they authored.',
      );
    }

    const editedSummary =
      typeof args.editedSummary === 'string' && args.editedSummary.trim()
        ? args.editedSummary.trim()
        : undefined;

    if (editedSummary || (report?.aiGeneratedSummary && !report?.teacherApprovedAiSummary)) {
      await this.commandBus.execute(
        new ApproveAiSummaryCommand({
          reportId,
          editedSummary,
          orgId: scope.orgId,
          actorUserId: scope.teacherId,
          enforceTeacherOwnership: enforceOwnership,
        }),
      );
    }

    const submitted: any = await this.commandBus.execute(
      new SubmitLessonReportCommand({
        reportId,
        correlationId,
        orgId: scope.orgId,
        actorUserId: scope.teacherId,
        enforceTeacherOwnership: enforceOwnership,
      }),
    );

    return {
      status: 'submitted',
      reportId,
      parentCanView: Boolean(submitted?.parentCanView ?? true),
      submittedAt: submitted?.submittedAt ?? null,
    };
  }

  private async executeUpsertBoardMathObject(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const boardId = this.requireString(args, 'boardId');
    const objectId = this.requireString(args, 'objectId');
    const latex = this.requireString(args, 'latex');

    await this.commandBus.execute(
      new UpsertBoardObjectCommand(boardId, scope.orgId, {
        id: objectId,
        type: 'math_expression',
        sourceStrokeIds: [],
        latex,
        verifiedByTeacher: true,
        boundingBox: args.boundingBox ?? {
          x: 120,
          y: 120,
          width: 240,
          height: 60,
        },
        displayMode: args.displayMode ?? 'full_working',
        solutionSteps: Array.isArray(args.solutionSteps)
          ? args.solutionSteps
          : [],
        finalAnswerLatex:
          typeof args.finalAnswerLatex === 'string'
            ? args.finalAnswerLatex
            : undefined,
        createdAt: new Date().toISOString(),
      }),
    );

    return {
      status: 'upserted',
      boardId,
      objectId,
      objectType: 'math_expression',
    };
  }

  private async executeUpsertBoardGraphObject(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const boardId = this.requireString(args, 'boardId');
    const objectId = this.requireString(args, 'objectId');
    const equations = Array.isArray(args.equations)
      ? args.equations.map(String)
      : [];

    await this.commandBus.execute(
      new UpsertBoardObjectCommand(boardId, scope.orgId, {
        id: objectId,
        type: 'graph',
        equations,
        viewport: args.viewport ?? {
          xMin: -10,
          xMax: 10,
          yMin: -10,
          yMax: 10,
        },
        keyPoints: args.keyPoints,
        sliders: args.sliders,
        showGrid: true,
        position: args.position ?? { x: 200, y: 120 },
        dimensions: args.dimensions ?? { width: 420, height: 340 },
        createdAt: new Date().toISOString(),
      }),
    );

    return {
      status: 'upserted',
      boardId,
      objectId,
      objectType: 'graph',
    };
  }
}
