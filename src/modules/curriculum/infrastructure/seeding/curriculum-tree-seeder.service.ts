import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
import { v7 as uuidv7 } from 'uuid';
import {
  collectPlatformSubjectCodes,
  deterministicNodeId,
  deterministicProfileId,
  isLeafNodeType,
  PLATFORM_SUBJECT_DEFAULTS,
} from './catalog/seed-helpers';
import { officialCurriculumCatalog } from './official-mathematics-catalog.seed.data';

const OFFICIAL_CURRICULUM_SEED_KEY = 'official-curriculum-catalog-v4-ca-on-gr10';

/** Runs in the application pod after the migration init-container completes. */
@Injectable()
export class CurriculumTreeSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CurriculumTreeSeederService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.CURRICULUM_CATALOG_SEED_ENABLED !== 'true') {
      this.logger.debug(
        'Curriculum catalogue deployment seed is disabled for this environment.',
      );
      return;
    }
    await this.seedCurrentCatalog();
  }

  async seedCurrentCatalog(): Promise<{ skipped: boolean; profileCount: number }> {
    const alreadySeeded = await this.prisma.platformSeedRun.findUnique({
      where: { key: OFFICIAL_CURRICULUM_SEED_KEY },
    });
    if (alreadySeeded) {
      this.logger.log(
        `Curriculum catalogue ${OFFICIAL_CURRICULUM_SEED_KEY} already seeded; skipping.`,
      );
      return { skipped: true, profileCount: officialCurriculumCatalog.length };
    }

    this.logger.warn(
      `Seeding ${OFFICIAL_CURRICULUM_SEED_KEY} (${officialCurriculumCatalog.length} profiles).`,
    );

    await this.prisma.$transaction(
      async (tx) => {
        const subjectIdByCode = new Map<string, string>();
        const referencedCodes = new Set<string>();
        for (const profile of officialCurriculumCatalog) {
          for (const code of collectPlatformSubjectCodes(profile.nodes)) {
            referencedCodes.add(code);
          }
        }

        for (const shortCode of referencedCodes) {
          const defaults = PLATFORM_SUBJECT_DEFAULTS[shortCode] ?? {
            name: shortCode,
            slug: shortCode.toLowerCase(),
            category: 'General',
            description: `${shortCode} platform subject.`,
          };
          const subject = await tx.platformSubject.upsert({
            where: { shortCode },
            create: {
              id: uuidv7(),
              shortCode,
              slug: defaults.slug,
              name: defaults.name,
              category: defaults.category,
              description: defaults.description,
              isActive: true,
            },
            update: { isActive: true },
          });
          subjectIdByCode.set(shortCode, subject.id);
        }

        for (const profile of officialCurriculumCatalog) {
          const curriculumId = deterministicProfileId(profile.shortCode);
          const existingByShortCode = await tx.curriculumProfile.findUnique({
            where: { shortCode: profile.shortCode },
          });
          if (existingByShortCode && existingByShortCode.id !== curriculumId) {
            await tx.subjectCurriculumMapping.deleteMany({
              where: { curriculumId: existingByShortCode.id },
            });
            await tx.curriculumProfile.delete({
              where: { id: existingByShortCode.id },
            });
          }

          await tx.curriculumProfile.upsert({
            where: { id: curriculumId },
            create: {
              id: curriculumId,
              name: profile.name,
              shortCode: profile.shortCode,
              countryCode: profile.countryCode,
              jurisdictionCode: profile.jurisdictionCode,
              description: profile.description,
              authority: profile.authority,
              isActive: true,
              version: profile.version,
              sourceUrl: profile.sourceUrl,
            },
            update: {
              name: profile.name,
              countryCode: profile.countryCode,
              jurisdictionCode: profile.jurisdictionCode,
              description: profile.description,
              authority: profile.authority,
              isActive: true,
              version: profile.version,
              sourceUrl: profile.sourceUrl,
            },
          });

          const nodesByCode = new Map<
            string,
            {
              id: string;
              path: string;
              gradeLevel: string | null;
              gradeNumber: number | null;
              courseCode: string | null;
              educationStage: string | null;
            }
          >();
          const profileNodeIds: string[] = [];
          const mappedSubjectCodes = new Set<string>();

          for (const node of profile.nodes) {
            const id = deterministicNodeId(profile.shortCode, node.code);
            profileNodeIds.push(id);
            const parent = node.parentCode
              ? nodesByCode.get(node.parentCode)
              : undefined;
            if (node.parentCode && !parent) {
              throw new Error(`Missing parent ${node.parentCode} for ${node.code}`);
            }
            const path = parent ? `${parent.path}${id}/` : `/${id}/`;
            const depth = parent ? parent.path.split('/').filter(Boolean).length : 0;
            const isLeaf = isLeafNodeType(node.nodeType);
            const gradeLevel = node.gradeLevel ?? parent?.gradeLevel ?? null;
            const gradeNumber = node.gradeNumber ?? parent?.gradeNumber ?? null;
            const courseCode = node.courseCode ?? parent?.courseCode ?? null;
            const educationStage = node.educationStage ?? parent?.educationStage ?? null;

            await tx.curriculumNode.upsert({
              where: { id },
              create: {
                id,
                curriculumId,
                parentNodeId: parent?.id ?? null,
                nodeType: node.nodeType,
                name: node.name,
                code: node.code,
                description: node.description ?? null,
                gradeLevel,
                gradeNumber,
                courseCode,
                educationStage,
                depth,
                path,
                isLeaf,
                isActive: true,
              },
              update: {
                parentNodeId: parent?.id ?? null,
                nodeType: node.nodeType,
                name: node.name,
                code: node.code,
                description: node.description ?? null,
                gradeLevel,
                gradeNumber,
                courseCode,
                educationStage,
                depth,
                path,
                isLeaf,
                isActive: true,
              },
            });

            nodesByCode.set(node.code, {
              id,
              path,
              gradeLevel,
              gradeNumber,
              courseCode,
              educationStage,
            });

            if (
              node.platformSubjectCode &&
              !mappedSubjectCodes.has(node.platformSubjectCode)
            ) {
              const platformSubjectId = subjectIdByCode.get(node.platformSubjectCode);
              if (platformSubjectId) {
                await tx.subjectCurriculumMapping.upsert({
                  where: {
                    platformSubjectId_curriculumId: {
                      platformSubjectId,
                      curriculumId,
                    },
                  },
                  create: {
                    id: uuidv7(),
                    platformSubjectId,
                    curriculumId,
                    subjectNodeId: id,
                  },
                  update: {
                    subjectNodeId: id,
                  },
                });
                mappedSubjectCodes.add(node.platformSubjectCode);
              }
            }
          }

          if (profileNodeIds.length > 0) {
            await tx.curriculumNode.deleteMany({
              where: {
                curriculumId,
                id: { notIn: profileNodeIds },
              },
            });
          }
        }

        await tx.platformSeedRun.upsert({
          where: { key: OFFICIAL_CURRICULUM_SEED_KEY },
          create: { id: uuidv7(), key: OFFICIAL_CURRICULUM_SEED_KEY },
          update: { completedAt: new Date() },
        });
      },
      { maxWait: 10_000, timeout: 60_000 },
    );

    this.logger.log(
      `Seeded ${officialCurriculumCatalog.length} official curriculum profiles (${OFFICIAL_CURRICULUM_SEED_KEY}).`,
    );
    return { skipped: false, profileCount: officialCurriculumCatalog.length };
  }
}
