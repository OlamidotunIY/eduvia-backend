import { BadRequestException, ForbiddenException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { CreateClassroomCommand } from './create-classroom.command';
import { CreateClassroomResult } from './create-classroom.result';
import {
  Classroom,
  IClassroomRepository,
  RecurrencePattern,
} from '../../../domain';
import { ClassroomLessonMaterializer } from '../../services/classroom-lesson-materializer.service';

@CommandHandler(CreateClassroomCommand)
export class CreateClassroomHandler implements ICommandHandler<
  CreateClassroomCommand,
  CreateClassroomResult
> {
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    private readonly materializer: ClassroomLessonMaterializer,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    command: CreateClassroomCommand,
  ): Promise<CreateClassroomResult> {
    const { payload } = command;

    const resolvedTeacherId = await this.resolvePrimaryTeacherId(payload);
    const resolvedScope = await this.resolveCurriculumScope(payload);

    const recurrence = RecurrencePattern.create({
      daysOfWeek: payload.recurrenceDaysOfWeek,
      startTime: payload.recurrenceStartTime,
      timezone: payload.recurrenceTimezone,
      intervalWeeks: payload.recurrenceIntervalWeeks ?? 1,
      effectiveFrom: payload.recurrenceEffectiveFrom,
      effectiveUntil: payload.recurrenceEffectiveUntil,
    });

    const classroom = Classroom.create({
      orgId: payload.orgId,
      name: payload.name,
      subjectId: payload.subjectId,
      countryCode: resolvedScope.countryCode,
      jurisdictionCode: resolvedScope.jurisdictionCode,
      curriculumId: resolvedScope.curriculumId,
      primaryTeacherId: resolvedTeacherId,
      lessonDurationMins: payload.lessonDurationMins,
      maxStudents: payload.maxStudents ?? 1,
      recurrence,
      correlationId: payload.correlationId,
    });

    await this.classroomRepository.save(classroom);

    // Materialize eight-week horizon of occurrences synchronously on creation
    await this.materializer.materializeClassroom(classroom, {
      horizonWeeks: 8,
    });

    return {
      id: classroom.id.value,
    };
  }

  private async resolveCurriculumScope(
    payload: CreateClassroomCommand['payload'],
  ): Promise<{
    countryCode: string | null;
    jurisdictionCode: string | null;
    curriculumId: string | null;
  }> {
    const countryCode = payload.countryCode?.trim().toUpperCase() || null;
    const jurisdictionCode = payload.jurisdictionCode?.trim().toUpperCase() || null;
    if (!this.prisma || (!countryCode && !jurisdictionCode)) {
      return { countryCode, jurisdictionCode, curriculumId: null };
    }

    // Resolve organization subject -> platformSubjectId -> SubjectCurriculumMapping.
    const orgSubject = await this.prisma.organizationSubject.findUnique({
      where: { id: payload.subjectId },
      select: { platformSubjectId: true },
    });
    const platformSubjectId = orgSubject?.platformSubjectId ?? payload.subjectId;
    const mapping = await this.prisma.subjectCurriculumMapping.findFirst({
      where: {
        platformSubjectId,
        curriculum: {
          isActive: true,
          ...(jurisdictionCode
            ? { jurisdictionCode }
            : { countryCode: countryCode! }),
        },
      },
      select: { curriculumId: true },
    });

    return {
      countryCode,
      jurisdictionCode,
      curriculumId: mapping?.curriculumId ?? null,
    };
  }

  private async resolvePrimaryTeacherId(
    payload: CreateClassroomCommand['payload'],
  ): Promise<string> {
    const requestedTeacherId = payload.primaryTeacherId?.trim();

    if (payload.enforceTeacherOwnership) {
      if (!payload.actorUserId) {
        throw new ForbiddenException(
          'You can only create classrooms where you are the primary teacher',
        );
      }
      if (requestedTeacherId && requestedTeacherId !== payload.actorUserId) {
        throw new ForbiddenException(
          'You can only create classrooms where you are the primary teacher',
        );
      }
      return payload.actorUserId;
    }

    if (requestedTeacherId) {
      if (this.prisma) {
        const member = await this.prisma.organizationMembership.findFirst({
          where: {
            orgId: payload.orgId,
            userId: requestedTeacherId,
            status: 'active',
          },
          select: { userId: true },
        });
        if (!member) {
          throw new BadRequestException(
            'Selected primary teacher must be an active member of this organization',
          );
        }
      }
      return requestedTeacherId;
    }

    if (this.prisma) {
      const ownerMembership =
        await this.prisma.organizationMembership.findFirst({
          where: {
            orgId: payload.orgId,
            status: 'active',
            role: 'owner',
          },
          select: { userId: true },
        });
      if (ownerMembership?.userId) {
        return ownerMembership.userId;
      }

      const org = await this.prisma.organization.findUnique({
        where: { id: payload.orgId },
        select: { ownerId: true },
      });
      if (org?.ownerId) {
        return org.ownerId;
      }
    }

    if (payload.actorUserId) {
      return payload.actorUserId;
    }

    throw new BadRequestException('Primary teacher ID is required');
  }
}
