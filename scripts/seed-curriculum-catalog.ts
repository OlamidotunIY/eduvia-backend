import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { inspect } from 'node:util';
import mariadb, { type Connection } from 'mariadb';
import { v7 as uuidv7 } from 'uuid';
import {
  collectPlatformSubjectCodes,
  deterministicNodeId,
  deterministicProfileId,
  isLeafNodeType,
} from '../src/modules/curriculum/infrastructure/seeding/catalog/seed-helpers';
import {
  ontarioMathematicsCurriculum,
  ontarioScienceCurriculum,
} from '../src/modules/curriculum/infrastructure/seeding/catalog/ca/on';
import type { OfficialCurriculumProfileSeed } from '../src/modules/curriculum/infrastructure/seeding/catalog/types';
import { PLATFORM_SUBJECTS_CATALOG } from './data/platform-subjects.catalog';
import {
  hasSeedRun,
  isForceSeedEnabled,
  recordSeedRun,
} from './lib/seed-run-tracker';

export const CURRICULUM_CATALOG_SEED_KEY =
  'official-curriculum-catalog-v5-ca-on-ab-gb-eng';

const GENERATED_DIR = path.resolve(
  __dirname,
  '../src/modules/curriculum/infrastructure/seeding/catalog/generated',
);

const BATCH_SIZE = 200;

interface ExtendedNodeSeed {
  code: string;
  name: string;
  nodeType: OfficialCurriculumProfileSeed['nodes'][number]['nodeType'];
  gradeLevel?: string;
  localGradeLabel?: string;
  stream?: string;
  gradeNumber?: number;
  courseCode?: string;
  educationStage?: string;
  description?: string;
  parentCode?: string;
  platformSubjectCode?: string;
}

interface ExtendedProfileSeed {
  shortCode: string;
  name: string;
  countryCode: string;
  jurisdictionCode: string;
  authority: string;
  description: string;
  version: string;
  sourceUrl: string;
  nodes: ExtendedNodeSeed[];
}

function canonicalYearLabel(gradeNumber: number | null): string | null {
  if (gradeNumber === null || gradeNumber === undefined) return null;
  if (gradeNumber === 0) return 'Kindergarten';
  return `Year ${gradeNumber}`;
}

function loadAllProfiles(): ExtendedProfileSeed[] {
  // Always keep curated Ontario Grade 10 MPM2D/MFM2P/SNC2D first so existing
  // `seed:mfm2p-trig` codes and expectations stay 100% intact.
  const curated: ExtendedProfileSeed[] = [
    ontarioMathematicsCurriculum,
    ontarioScienceCurriculum,
  ].map((p) => ({
    ...p,
    nodes: p.nodes.map((n) => ({
      ...n,
      localGradeLabel: n.gradeLevel,
      gradeLevel:
        n.gradeNumber !== undefined
          ? (canonicalYearLabel(n.gradeNumber) ?? n.gradeLevel)
          : n.gradeLevel,
      stream: n.courseCode?.endsWith('P')
        ? 'applied'
        : n.courseCode?.endsWith('D')
          ? 'academic'
          : undefined,
    })),
  }));

  const generated: ExtendedProfileSeed[] = [];
  if (fs.existsSync(GENERATED_DIR)) {
    const files = fs
      .readdirSync(GENERATED_DIR)
      .filter((f) => f.endsWith('.json'))
      .sort();
    for (const file of files) {
      const fullPath = path.join(GENERATED_DIR, file);
      const raw = fs.readFileSync(fullPath, 'utf-8');
      generated.push(JSON.parse(raw) as ExtendedProfileSeed);
    }
  }

  return [...curated, ...generated];
}

async function batchUpsertNodes(
  connection: Connection,
  rows: Array<Array<string | number | boolean | null>>,
): Promise<void> {
  if (rows.length === 0) return;
  const colTuple = '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, true, NOW(), NOW())';
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const placeholders = chunk.map(() => colTuple).join(', ');
    const params = chunk.flat();
    await connection.query(
      `INSERT INTO curriculum_nodes
       (id, curriculumId, parentNodeId, nodeType, name, code, description, gradeLevel, localGradeLabel, stream, gradeNumber, courseCode, educationStage, depth, path, isLeaf, isActive, createdAt, updatedAt)
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE
         parentNodeId = VALUES(parentNodeId),
         nodeType = VALUES(nodeType),
         name = VALUES(name),
         code = VALUES(code),
         description = VALUES(description),
         gradeLevel = VALUES(gradeLevel),
         localGradeLabel = VALUES(localGradeLabel),
         stream = VALUES(stream),
         gradeNumber = VALUES(gradeNumber),
         courseCode = VALUES(courseCode),
         educationStage = VALUES(educationStage),
         depth = VALUES(depth),
         path = VALUES(path),
         isLeaf = VALUES(isLeaf),
         isActive = true,
         updatedAt = NOW()`,
      params,
    );
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is missing');

  const isResetMode =
    process.env.CURRICULUM_RESET_CONFIRM === 'RESET_PLATFORM_CURRICULUM';
  const parsed = new URL(databaseUrl);
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname);

  if (
    isLocalhost &&
    process.env.DEPLOYED_DATABASE_TUNNEL !== 'true' &&
    process.env.LOCAL_CURRICULUM_SEED_CONFIRM !== 'true'
  ) {
    throw new Error(
      'Refusing unconfirmed localhost curriculum seed. Set LOCAL_CURRICULUM_SEED_CONFIRM=true (or DEPLOYED_DATABASE_TUNNEL=true for tunnels).',
    );
  }

  const profiles = loadAllProfiles();
  if (profiles.length <= 2) {
    console.warn(
      `WARNING: No generated JSON profiles found in ${GENERATED_DIR}. Run scripts/curriculum-pipeline/extract_*.py first.`,
    );
  }

  const connection = await mariadb.createConnection({
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.slice(1)),
    connectTimeout: 15_000,
    allowPublicKeyRetrieval: true,
  });

  try {
    const force = isForceSeedEnabled();
    if (
      !isResetMode &&
      !force &&
      (await hasSeedRun(connection, CURRICULUM_CATALOG_SEED_KEY))
    ) {
      console.log(
        `Curriculum catalog "${CURRICULUM_CATALOG_SEED_KEY}" already seeded; skipping (set SEED_FORCE=true or CURRICULUM_RESET_CONFIRM=RESET_PLATFORM_CURRICULUM to re-run).`,
      );
      return;
    }

    const [target] = await connection.query<{ dbName: string }[]>(
      'SELECT DATABASE() AS dbName',
    );
    console.log(
      `${isResetMode ? 'RESETTING' : 'Upserting'} ${profiles.length} curriculum profiles in "${target?.dbName ?? '<unknown>'}"...`,
    );

    const catalogByCode = new Map(
      PLATFORM_SUBJECTS_CATALOG.map((s) => [s.shortCode.toUpperCase(), s]),
    );
    const referencedCodes = new Set<string>();
    for (const p of profiles) {
      for (const code of collectPlatformSubjectCodes(p.nodes)) {
        referencedCodes.add(code.toUpperCase());
      }
    }

    await connection.beginTransaction();

    // Ensure every referenced platform subject exists
    const subjectIdByCode = new Map<string, string>();
    for (const shortCode of referencedCodes) {
      const existing = await connection.query<{ id: string }[]>(
        'SELECT id FROM platform_subjects WHERE shortCode = ? LIMIT 1',
        [shortCode],
      );
      if (existing[0]?.id) {
        subjectIdByCode.set(shortCode, existing[0].id);
        continue;
      }
      const entry = catalogByCode.get(shortCode);
      const id = uuidv7();
      await connection.query(
        `INSERT INTO platform_subjects
         (id, shortCode, slug, name, category, description, displayOrder, featured, isActive, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, true, NOW(), NOW())`,
        [
          id,
          shortCode,
          entry?.slug ?? shortCode.toLowerCase(),
          entry?.name ?? shortCode,
          entry?.category ?? 'General',
          entry?.description ?? `${shortCode} platform subject.`,
          entry?.displayOrder ?? 999,
          entry?.featured ?? false,
        ],
      );
      subjectIdByCode.set(shortCode, id);
    }

    if (isResetMode) {
      // Wipe legacy placeholder questions as confirmed by user
      const deletedQuestions = await connection.query<{ affectedRows?: number }>(
        `DELETE FROM questions WHERE provenanceCreatedBy = 'system:platform-question-bank-seed'`,
      );
      console.log(
        `Wiped ${deletedQuestions.affectedRows ?? 0} legacy placeholder platform questions.`,
      );

      // Remove legacy curriculum profiles (NG-*, old GB-NC, etc.) not in active catalog
      await connection.query('DELETE FROM subject_curriculum_mappings');
      await connection.query('DELETE FROM curriculum_profiles');
      console.log('Cleared legacy curriculum_profiles and subject_curriculum_mappings.');
    }

    let totalNodes = 0;
    const t0 = Date.now();

    for (const profile of profiles) {
      const curriculumId = deterministicProfileId(profile.shortCode);

      await connection.query(
        `INSERT INTO curriculum_profiles
         (id, name, shortCode, countryCode, jurisdictionCode, description, authority, isActive, version, sourceUrl, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, true, ?, ?, NOW(), NOW())
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           countryCode = VALUES(countryCode),
           jurisdictionCode = VALUES(jurisdictionCode),
           description = VALUES(description),
           authority = VALUES(authority),
           isActive = true,
           version = VALUES(version),
           sourceUrl = VALUES(sourceUrl),
           updatedAt = NOW()`,
        [
          curriculumId,
          profile.name,
          profile.shortCode,
          profile.countryCode,
          profile.jurisdictionCode,
          profile.description,
          profile.authority,
          profile.version,
          profile.sourceUrl,
        ],
      );

      const nodesByCode = new Map<
        string,
        {
          id: string;
          path: string;
          gradeLevel: string | null;
          localGradeLabel: string | null;
          stream: string | null;
          gradeNumber: number | null;
          courseCode: string | null;
          educationStage: string | null;
        }
      >();
      const profileNodeIds: string[] = [];
      const mappedSubjectCodes = new Set<string>();
      const batchRows: Array<Array<string | number | boolean | null>> = [];

      for (const node of profile.nodes) {
        const id = deterministicNodeId(profile.shortCode, node.code);
        profileNodeIds.push(id);
        const parent = node.parentCode ? nodesByCode.get(node.parentCode) : undefined;
        if (node.parentCode && !parent) {
          throw new Error(
            `[${profile.shortCode}] Missing parent ${node.parentCode} for ${node.code}`,
          );
        }
        const nodePath = parent ? `${parent.path}${id}/` : `/${id}/`;
        const depth = parent ? parent.path.split('/').filter(Boolean).length : 0;
        const isLeaf = isLeafNodeType(node.nodeType);
        const gradeNumber = node.gradeNumber ?? parent?.gradeNumber ?? null;
        const gradeLevel = node.gradeLevel ?? parent?.gradeLevel ?? null;
        const localGradeLabel =
          node.localGradeLabel ?? parent?.localGradeLabel ?? null;
        const stream = node.stream ?? parent?.stream ?? null;
        const courseCode = node.courseCode ?? parent?.courseCode ?? null;
        const educationStage =
          node.educationStage ?? parent?.educationStage ?? null;

        batchRows.push([
          id,
          curriculumId,
          parent?.id ?? null,
          node.nodeType,
          node.name,
          node.code,
          node.description ?? null,
          gradeLevel,
          localGradeLabel,
          stream,
          gradeNumber,
          courseCode,
          educationStage,
          depth,
          nodePath,
          isLeaf,
        ]);

        nodesByCode.set(node.code, {
          id,
          path: nodePath,
          gradeLevel,
          localGradeLabel,
          stream,
          gradeNumber,
          courseCode,
          educationStage,
        });

        if (
          node.platformSubjectCode &&
          !mappedSubjectCodes.has(node.platformSubjectCode.toUpperCase())
        ) {
          const upperSubj = node.platformSubjectCode.toUpperCase();
          const platformSubjectId = subjectIdByCode.get(upperSubj);
          if (platformSubjectId) {
            await connection.query(
              `INSERT INTO subject_curriculum_mappings
               (id, platformSubjectId, curriculumId, subjectNodeId, createdAt)
               VALUES (?, ?, ?, ?, NOW())
               ON DUPLICATE KEY UPDATE subjectNodeId = VALUES(subjectNodeId)`,
              [uuidv7(), platformSubjectId, curriculumId, id],
            );
            mappedSubjectCodes.add(upperSubj);
          }
        }
      }

      await batchUpsertNodes(connection, batchRows);
      totalNodes += batchRows.length;

      if (!isResetMode && profileNodeIds.length > 0) {
        const placeholders = profileNodeIds.map(() => '?').join(', ');
        await connection.query(
          `DELETE FROM curriculum_nodes WHERE curriculumId = ? AND id NOT IN (${placeholders})`,
          [curriculumId, ...profileNodeIds],
        );
      }

      console.log(
        `  ✓ ${profile.shortCode.padEnd(18)} (${profile.jurisdictionCode}) — ${batchRows.length} nodes`,
      );
    }

    await recordSeedRun(connection, CURRICULUM_CATALOG_SEED_KEY);
    await connection.commit();
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(
      `Done! Seeded ${profiles.length} curricula and ${totalNodes} nodes in ${elapsed}s (${CURRICULUM_CATALOG_SEED_KEY}).`,
    );
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(inspect(error, { depth: 10, colors: true }));
  process.exitCode = 1;
});
