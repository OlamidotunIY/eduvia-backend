import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { PlatformSubject, PlatformSubjectId } from '../../../domain';
import { PlatformSubject as PrismaPlatformSubject } from '@generated/prisma/client';

@Injectable()
export class PlatformSubjectMapper implements IMapper<PlatformSubject, PrismaPlatformSubject> {
  public toDomain(record: PrismaPlatformSubject): PlatformSubject {
    return PlatformSubject.reconstitute({
      id: PlatformSubjectId.from(record.id),
      name: record.name,
      shortCode: record.shortCode,
      slug: record.slug,
      category: record.category,
      description: record.description,
      displayOrder: record.displayOrder,
      featured: record.featured,
      isActive: record.isActive,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public toPersistence(entity: PlatformSubject): Omit<PrismaPlatformSubject, 'id'> {
    return {
      name: entity.name,
      shortCode: entity.shortCode,
      slug: entity.slug,
      category: entity.category,
      description: entity.description,
      displayOrder: entity.displayOrder,
      featured: entity.featured,
      isActive: entity.isActive,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
