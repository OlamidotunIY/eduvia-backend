import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  Organization,
  OrganizationFaqItem,
  OrganizationId,
  OrganizationStatus,
  OrganizationSubjectId,
} from '../../domain';
import { Organization as PrismaOrganization, Prisma } from '@generated/prisma/client';
import { OrganizationPolicy } from '../../domain/entities/org.policy.entity';

function parseFaqs(raw: Prisma.JsonValue | null | undefined): OrganizationFaqItem[] {
  if (!Array.isArray(raw)) return [];
  const items: OrganizationFaqItem[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === 'object' &&
      !Array.isArray(entry) &&
      typeof (entry as Record<string, unknown>).question === 'string' &&
      typeof (entry as Record<string, unknown>).answer === 'string'
    ) {
      const question = String((entry as Record<string, unknown>).question).trim();
      const answer = String((entry as Record<string, unknown>).answer).trim();
      if (question && answer) {
        items.push({ question, answer });
      }
    }
  }
  return items;
}

function parseStringArray(raw: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((entry) => String(entry).trim().toUpperCase())
        .filter(Boolean),
    ),
  );
}

@Injectable()
export class OrganizationMapper implements IMapper<
  Organization,
  PrismaOrganization
> {
  toDomain(record: PrismaOrganization): Organization {
    const rawTeacherSubjects = Array.isArray(record.acceptingTeachersFor)
      ? record.acceptingTeachersFor
      : [];

    return Organization.reconstitute({
      name: record.name,
      id: OrganizationId.from(record.id),
      ownerId: record.ownerId,
      slug: record.slug,
      description: record.description,
      logoUrl: record.logoUrl,
      coverImageUrl: record.coverImageUrl ?? null,
      marketplaceFaqs: parseFaqs(record.marketplaceFaqs),
      websiteUrl: record.websiteUrl,
      contactEmail: record.contactEmail,
      publicContactEmail: record.publicContactEmail ?? null,
      contactPhone: record.contactPhone,
      country: record.country,
      supportedCountries: parseStringArray(record.supportedCountries),
      supportedJurisdictions: parseStringArray(record.supportedJurisdictions),
      timezone: record.timezone,
      status: record.status as OrganizationStatus,
      marketplaceListed: record.marketplaceListed,
      acceptingTeachers: record.acceptingTeachers,
      acceptingTeachersFor: rawTeacherSubjects.map((id) =>
        OrganizationSubjectId.from(String(id)),
      ),
      policy: new OrganizationPolicy({
        autoRescheduleOnNoShow: record.autoRescheduleOnNoShow,
        cancellationWindowHours: record.cancellationWindowHours,
        lessonPlanRequired: record.lessonPlanRequired,
        minimumBookingNoticeHours: record.minimumBookingNoticeHours,
        noShowWaitMinutes: record.noShowWaitMinutes,
        reportRequiredWithinHours: record.reportRequiredWithinHours,
        orgId: record.id,
      }),
      defaultLessonDurationMins: record.defaultLessonDurationMins,
      lessonBufferMins: record.lessonBufferMins,
      aiLessonNoteDrafting: record.aiLessonNoteDrafting,
      autoRecordLiveLessons: record.autoRecordLiveLessons,
      instantStudentBooking: record.instantStudentBooking,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  toPersistence(entity: Organization): Omit<PrismaOrganization, 'id'> {
    return {
      name: entity.name,
      ownerId: entity.ownerId,
      slug: entity.slug,
      description: entity.description,
      logoUrl: entity.logoUrl,
      coverImageUrl: entity.coverImageUrl,
      marketplaceFaqs: entity.marketplaceFaqs as unknown as Prisma.InputJsonValue,
      websiteUrl: entity.websiteUrl,
      contactEmail: entity.contactEmail,
      publicContactEmail: entity.publicContactEmail,
      contactPhone: entity.contactPhone,
      country: entity.country,
      supportedCountries: entity.supportedCountries as unknown as Prisma.InputJsonValue,
      supportedJurisdictions: entity.supportedJurisdictions as unknown as Prisma.InputJsonValue,
      timezone: entity.timezone,
      status: entity.status,
      marketplaceListed: entity.marketplaceListed,
      acceptingTeachers: entity.acceptingTeachers,
      acceptingTeachersFor: entity.acceptingTeachersFor.map((id) =>
        id.toString(),
      ),
      autoRescheduleOnNoShow: entity.policy.autoRescheduleOnNoShow,
      cancellationWindowHours: entity.policy.cancellationWindowHours,
      lessonPlanRequired: entity.policy.lessonPlanRequired,
      noShowWaitMinutes: entity.policy.noShowWaitMinutes,
      reportRequiredWithinHours: entity.policy.reportRequiredWithinHours,
      minimumBookingNoticeHours: entity.policy.minimumBookingNoticeHours,
      defaultLessonDurationMins: entity.defaultLessonDurationMins,
      lessonBufferMins: entity.lessonBufferMins,
      aiLessonNoteDrafting: entity.aiLessonNoteDrafting,
      autoRecordLiveLessons: entity.autoRecordLiveLessons,
      instantStudentBooking: entity.instantStudentBooking,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
