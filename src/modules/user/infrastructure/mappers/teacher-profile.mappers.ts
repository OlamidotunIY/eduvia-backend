import { Injectable } from '@nestjs/common';
import {
  Prisma,
  TeacherProfile as PrismaTeacherProfile,
} from '@generated/prisma/client';

import {
  TeacherAccomplishment,
  TeacherProfile,
  TeacherProfileId,
  UserId,
} from '../../domain';

@Injectable()
export class TeacherProfileMapper {
  toDomain(record: PrismaTeacherProfile): TeacherProfile {
    const rawSubjects = Array.isArray(record.subjects)
      ? record.subjects.filter((item): item is string => typeof item === 'string')
      : [];

    const rawAccomplishments: TeacherAccomplishment[] = Array.isArray(
      record.accomplishments,
    )
      ? (record.accomplishments as unknown[])
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item) && typeof item === 'object',
          )
          .map((item) => ({
            title: typeof item.title === 'string' ? item.title : '',
            issuer: typeof item.issuer === 'string' ? item.issuer : null,
            year: typeof item.year === 'string' ? item.year : null,
          }))
          .filter((item) => item.title.trim().length > 0)
      : [];

    return TeacherProfile.reconstitute({
      id: TeacherProfileId.from(record.id),
      userId: UserId.from(record.userId),
      activeOrganizationId: record.activeOrganizationId,
      headline: record.headline ?? null,
      bio: record.bio,
      phoneNumber: record.phoneNumber,
      avatarUrl: record.avatarUrl,
      qualification: record.qualification,
      yearOfExperience: record.yearOfExperience,
      subjects: rawSubjects,
      accomplishments: rawAccomplishments,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  toPersistence(entity: TeacherProfile): Omit<PrismaTeacherProfile, 'id'> {
    return {
      userId: entity.userId.value,
      activeOrganizationId: entity.activeOrganizationId,
      headline: entity.headline,
      bio: entity.bio,
      phoneNumber: entity.phoneNumber,
      avatarUrl: entity.avatarUrl,
      qualification: entity.qualification,
      yearOfExperience: entity.yearOfExperience,
      subjects: entity.subjects as unknown as Prisma.JsonValue,
      accomplishments:
        entity.accomplishments as unknown as Prisma.JsonValue,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
