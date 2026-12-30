/**
 * Purpose:
 *   Idempotently seeds read-only default `StrandLessonGuide` records for every
 *   active curriculum node of type `strand` so lessons immediately load structured
 *   teaching guidance when strands are selected.
 *
 * Responsibilities:
 *   - Runs once per `STRAND_GUIDE_SEED_KEY` version via `PlatformSeedRun`.
 *   - Never overwrites existing org-authored guides (`isPlatformDefault: false`).
 *   - Pulls objectives and key concepts directly from each strand's child topic
 *     nodes (zero hardcoded mock lesson content).
 */

import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
import { v7 as uuidv7 } from 'uuid';

const STRAND_GUIDE_SEED_KEY = 'strand-lesson-guides-v1';

@Injectable()
export class StrandLessonGuideSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StrandLessonGuideSeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.CURRICULUM_CATALOG_SEED_ENABLED !== 'true') {
      return;
    }
    await this.seedDefaultStrandGuides();
  }

  async seedDefaultStrandGuides(): Promise<{ created: number; skipped: boolean }> {
    const alreadyRun = await this.prisma.platformSeedRun.findUnique({
      where: { key: STRAND_GUIDE_SEED_KEY },
    });
    if (alreadyRun) {
      return { created: 0, skipped: true };
    }

    const strands = await this.prisma.curriculumNode.findMany({
      where: { nodeType: 'strand', isActive: true },
      include: {
        children: {
          where: { isActive: true },
          select: { name: true, code: true, description: true },
          orderBy: { code: 'asc' },
        },
      },
    });

    let created = 0;
    for (const strand of strands) {
      const existing = await this.prisma.strandLessonGuide.findFirst({
        where: { curriculumNodeId: strand.id, isPlatformDefault: true },
        select: { id: true },
      });
      if (existing) continue;

      const childNames = strand.children.map((c) => c.name);
      const childConcepts = strand.children.map((c) => ({
        title: c.name,
        code: c.code ?? undefined,
        summary: c.description ?? `Explore ${c.name} in context.`,
      }));

      await this.prisma.strandLessonGuide.create({
        data: {
          id: uuidv7(),
          curriculumNodeId: strand.id,
          orgId: null,
          title: strand.name,
          summary:
            strand.description ??
            `Structured platform guide for ${strand.name}${strand.courseCode ? ` (${strand.courseCode})` : ''}.`,
          objectives:
            childNames.length > 0
              ? childNames.map((n) => `Understand and apply ${n}`)
              : [`Master core expectations in ${strand.name}`],
          keyConcepts: childConcepts,
          teachingSteps: [
            { step: 1, title: 'Warm-up & Prior Knowledge', durationMins: 10 },
            { step: 2, title: 'Core Concept Walkthrough', durationMins: 20 },
            { step: 3, title: 'Guided Practice & Check', durationMins: 20 },
            { step: 4, title: 'Exit Summary & Next Steps', durationMins: 10 },
          ],
          isPlatformDefault: true,
          version: 1,
        },
      });
      created += 1;
    }

    await this.prisma.platformSeedRun.upsert({
      where: { key: STRAND_GUIDE_SEED_KEY },
      create: { id: uuidv7(), key: STRAND_GUIDE_SEED_KEY },
      update: { completedAt: new Date() },
    });

    this.logger.log(`Seeded ${created} default strand lesson guides (${STRAND_GUIDE_SEED_KEY}).`);
    return { created, skipped: false };
  }
}
