import {
  OutboxMessageId,
  OutboxWakeup,
  PrismaBaseRepository,
  PrismaService,
} from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { OutboxStatus } from '@generated/prisma/enums';
import {
  Classroom,
  ClassroomId,
  ClassroomStatus,
  IClassroomRepository,
} from '../../../domain';
import { Classroom as PrismaClassroom } from '@generated/prisma/client';
import { ClassroomMapper } from '../mappers/classroom.mapper';

@Injectable()
export class PrismaClassroomRepository
  extends PrismaBaseRepository<ClassroomId, Classroom, PrismaClassroom>
  implements IClassroomRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly classroomMapper: ClassroomMapper,
  ) {
    super(prisma, classroomMapper);
  }

  protected get delegate() {
    return this.prisma.classroom;
  }

  public async findByOrgId(orgId: string): Promise<Classroom[]> {
    const records = await this.delegate.findMany({
      where: { orgId },
    });
    return records.map((record) => this.mapper.toDomain(record));
  }

  public async findByTeacherId(orgId: string, teacherId: string): Promise<Classroom[]> {
    const records = await this.delegate.findMany({
      where: { orgId, primaryTeacherId: teacherId },
    });
    return records.map((record) => this.mapper.toDomain(record));
  }

  public async findActive(): Promise<Classroom[]> {
    const records = await this.delegate.findMany({
      where: { status: ClassroomStatus.ACTIVE },
    });
    return records.map((record) => this.mapper.toDomain(record));
  }

  public async deleteAggregate(classroom: Classroom): Promise<void> {
    const events = classroom.pullDomainEvents();
    const outboxWrites = events.map((event) =>
      this.prisma.outboxMessage.create({
        data: {
          id: OutboxMessageId.create().value,
          eventId: event.eventId,
          type: event.eventName,
          aggregateType: classroom.constructor.name,
          aggregateId: classroom.getId(),
          payload: event.payload as object,
          correlationId: event.correlationId,
          occurredAt: event.occurredAt,
          status: OutboxStatus.PENDING,
        },
      }),
    );

    await this.prisma.$transaction([
      ...outboxWrites,
      this.prisma.classroom.delete({
        where: { id: classroom.id.value },
      }),
    ]);

    if (events.length > 0) {
      OutboxWakeup.notify();
    }
  }
}
