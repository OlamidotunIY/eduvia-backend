/**
 * Purpose:
 *   Authenticated read-only endpoints for P13 curriculum auto-resolution and
 *   platform-seeded Strand Lesson Guides.
 *
 * Responsibilities:
 *   - `GET /curricula/resolve`: resolves the active CurriculumProfile (including
 *     `gradingModel`) for a given `(countryCode | jurisdictionCode, platformSubjectId)`
 *     via `SubjectCurriculumMapping`.
 *   - `GET /curricula/strands/guides`: fetches read-only platform-seeded
 *     `StrandLessonGuide` rows for the requested curriculum node IDs.
 *
 * What it deliberately does NOT do:
 *   - Never falls back to a hardcoded country or curriculum when inputs are missing.
 *   - Never exposes mutation endpoints for guides (org-authored overrides are deferred).
 */

import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { AuthGuard, PrismaService } from '@modules/shared';

@Controller('curricula')
@ApiBearerAuth('bearer')
@UseGuards(AuthGuard)
export class StrandLessonGuideController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('resolve')
  @ApiQuery({ name: 'platformSubjectId', required: true, type: String })
  @ApiQuery({ name: 'countryCode', required: false, type: String })
  @ApiQuery({ name: 'jurisdictionCode', required: false, type: String })
  @ApiOkResponse({ description: 'Resolved curriculum profile for classroom scope.' })
  async resolveCurriculum(
    @Query('platformSubjectId') platformSubjectId?: string,
    @Query('countryCode') countryCode?: string,
    @Query('jurisdictionCode') jurisdictionCode?: string,
  ) {
    const subjectId = platformSubjectId?.trim();
    const country = countryCode?.trim().toUpperCase();
    const jurisdiction = jurisdictionCode?.trim().toUpperCase();

    if (!subjectId) {
      throw new BadRequestException('platformSubjectId is required.');
    }
    if (!country && !jurisdiction) {
      throw new BadRequestException(
        'Either jurisdictionCode or countryCode is required.',
      );
    }

    const mapping = await this.prisma.subjectCurriculumMapping.findFirst({
      where: {
        platformSubjectId: subjectId,
        curriculum: {
          isActive: true,
          ...(jurisdiction
            ? { jurisdictionCode: jurisdiction }
            : { countryCode: country }),
        },
      },
      include: {
        curriculum: {
          select: {
            id: true,
            name: true,
            shortCode: true,
            countryCode: true,
            jurisdictionCode: true,
            gradingModel: true,
            authority: true,
            version: true,
          },
        },
      },
    });

    if (!mapping) {
      return null;
    }

    return {
      curriculumId: mapping.curriculum.id,
      subjectNodeId: mapping.subjectNodeId,
      curriculum: mapping.curriculum,
    };
  }

  @Get('strands/guides')
  @ApiQuery({
    name: 'nodeIds',
    required: true,
    type: String,
    description: 'Comma-separated curriculum strand node IDs.',
  })
  @ApiOkResponse({ description: 'Read-only platform-seeded strand lesson guides.' })
  async listStrandGuides(@Query('nodeIds') nodeIdsParam?: string) {
    const nodeIds = (nodeIdsParam ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (nodeIds.length === 0) {
      return [];
    }

    return this.prisma.strandLessonGuide.findMany({
      where: {
        curriculumNodeId: { in: nodeIds },
        isPlatformDefault: true,
      },
      orderBy: [{ curriculumNodeId: 'asc' }, { version: 'desc' }],
    });
  }
}
