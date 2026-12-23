import 'dotenv/config';
import { inspect } from 'node:util';
import mariadb, { type Connection } from 'mariadb';
import { v7 as uuidv7 } from 'uuid';
import {
  deterministicNodeId,
  deterministicProfileId,
  isLeafNodeType,
  PLATFORM_SUBJECT_DEFAULTS,
} from '../src/modules/curriculum/infrastructure/seeding/catalog/seed-helpers';
import {
  seedData,
  type SeedCurriculum,
} from '../src/modules/curriculum/infrastructure/seeding/curriculum-tree-seed.data';
import {
  hasSeedRun,
  isForceSeedEnabled,
  recordSeedRun,
} from './lib/seed-run-tracker';

const REGIONAL_CURRICULUM_SEED_KEY = 'regional-curriculum-trees-v1';

interface RegionalProfileMetadata {
  name: string;
  countryCode: string;
  jurisdictionCode: string;
  authority: string;
  description: string;
  version: string;
  sourceUrl: string;
}

const PROFILE_METADATA: Record<string, RegionalProfileMetadata> = {
  'CA-ON': {
    name: 'Ontario Curriculum (Elementary Grades 1–8 & Transition)',
    countryCode: 'CA',
    jurisdictionCode: 'CA-ON',
    authority: 'Ontario Ministry of Education',
    description:
      'Ontario Elementary Mathematics, Science & Technology, Language, and Grade 9 de-streamed foundation framework.',
    version: 'Ontario Curriculum Grades 1–9',
    sourceUrl: 'https://www.dcp.edu.gov.on.ca/en/curriculum',
  },
  'NG-BEC': {
    name: 'Nigeria Basic Education Curriculum (Primary 4–6 & JSS 1–3)',
    countryCode: 'NG',
    jurisdictionCode: 'NG',
    authority: 'Nigerian Educational Research and Development Council',
    description:
      'NERDC 9-Year Basic Education curriculum covering Middle Basic (Primary 4–6) and Upper Basic (JSS 1–3).',
    version: 'NERDC 9-Year Basic Education',
    sourceUrl: 'https://nerdc.gov.ng/',
  },
  'NG-SSS': {
    name: 'Nigeria Senior Secondary Curriculum (SSS 1–3)',
    countryCode: 'NG',
    jurisdictionCode: 'NG',
    authority: 'Nigerian Educational Research and Development Council',
    description:
      'NERDC Senior Secondary Education curriculum covering Mathematics, Sciences, English, Economics, and Civic Education.',
    version: 'NERDC Senior Secondary Education',
    sourceUrl: 'https://nerdc.gov.ng/content_manager/new_senior_curriculum_home.html',
  },
  'GB-NC': {
    name: 'National Curriculum in England (Key Stages 3 & 4)',
    countryCode: 'GB',
    jurisdictionCode: 'GB-ENG',
    authority: 'Department for Education',
    description:
      'Department for Education Key Stage 3 and GCSE (Key Stage 4) framework across core STEM and English strands.',
    version: 'DfE National Curriculum KS3–KS4',
    sourceUrl: 'https://www.gov.uk/government/collections/national-curriculum',
  },
};

function inferStageAndGrade(gradeLevel?: string): {
  educationStage: string | null;
  gradeNumber: number | null;
} {
  if (!gradeLevel) return { educationStage: null, gradeNumber: null };
  const lower = gradeLevel.toLowerCase();
  const educationStage =
    lower.includes('primary') || lower.includes('elementary') || lower.includes('grades 1')
      ? 'primary'
      : 'secondary';
  const singleGrade = gradeLevel.match(/\b(?:grade|year|sss|jss|primary)\s*(\d{1,2})\b/i);
  const isRange = gradeLevel.includes('-') || gradeLevel.includes('–');
  const gradeNumber = !isRange && singleGrade ? Number(singleGrade[1]) : null;
  return { educationStage, gradeNumber };
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is missing');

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

async function seedProfile(
  connection: Connection,
  curriculum: SeedCurriculum,
  subjectIdByCode: Map<string, string>,
): Promise<number> {
  const meta = PROFILE_METADATA[curriculum.curriculumCode];
  if (!meta) {
    throw new Error(`Missing profile metadata for '${curriculum.curriculumCode}'.`);
  }

  const curriculumId = deterministicProfileId(curriculum.curriculumCode);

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
      meta.name,
      curriculum.curriculumCode,
      meta.countryCode,
      meta.jurisdictionCode,
      meta.description,
      meta.authority,
      meta.version,
      meta.sourceUrl,
    ],
  );

  const nodesByCode = new Map<
    string,
    { id: string; path: string; gradeLevel: string | null }
  >();
  const profileNodeIds: string[] = [];
  const mappedSubjectCodes = new Set<string>();
  let count = 0;

  for (const node of curriculum.nodes) {
    const id = deterministicNodeId(curriculum.curriculumCode, node.code);
    profileNodeIds.push(id);
    const parent = node.parentCode ? nodesByCode.get(node.parentCode) : undefined;
    if (node.parentCode && !parent) {
      throw new Error(`Missing parent ${node.parentCode} for ${node.code}`);
    }
    const path = parent ? `${parent.path}${id}/` : `/${id}/`;
    const depth = parent ? parent.path.split('/').filter(Boolean).length : 0;
    const isLeaf = isLeafNodeType(node.nodeType);
    const gradeLevel = node.gradeLevel ?? parent?.gradeLevel ?? null;
    const { educationStage, gradeNumber } = inferStageAndGrade(gradeLevel ?? undefined);

    await connection.query(
      `INSERT INTO curriculum_nodes
       (id, curriculumId, parentNodeId, nodeType, name, code, description, gradeLevel, gradeNumber, courseCode, educationStage, depth, path, isLeaf, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, true, NOW(), NOW())
       ON DUPLICATE KEY UPDATE
         parentNodeId = VALUES(parentNodeId),
         nodeType = VALUES(nodeType),
         name = VALUES(name),
         code = VALUES(code),
         description = VALUES(description),
         gradeLevel = VALUES(gradeLevel),
         gradeNumber = VALUES(gradeNumber),
         educationStage = VALUES(educationStage),
         depth = VALUES(depth),
         path = VALUES(path),
         isLeaf = VALUES(isLeaf),
         isActive = true,
         updatedAt = NOW()`,
      [
        id,
        curriculumId,
        parent?.id ?? null,
        node.nodeType,
        node.name,
        node.code,
        node.description ?? null,
        gradeLevel,
        gradeNumber,
        educationStage,
        depth,
        path,
        isLeaf,
      ],
    );

    nodesByCode.set(node.code, { id, path, gradeLevel });
    count++;

    if (
      node.platformSubjectCode &&
      !mappedSubjectCodes.has(node.platformSubjectCode)
    ) {
      const platformSubjectId = subjectIdByCode.get(node.platformSubjectCode);
      if (platformSubjectId) {
        await connection.query(
          `INSERT INTO subject_curriculum_mappings
           (id, platformSubjectId, curriculumId, subjectNodeId, createdAt)
           VALUES (?, ?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE subjectNodeId = VALUES(subjectNodeId)`,
          [uuidv7(), platformSubjectId, curriculumId, id],
        );
        mappedSubjectCodes.add(node.platformSubjectCode);
      }
    }
  }

  if (profileNodeIds.length > 0) {
    const placeholders = profileNodeIds.map(() => '?').join(', ');
    await connection.query(
      `DELETE FROM curriculum_nodes WHERE curriculumId = ? AND id NOT IN (${placeholders})`,
      [curriculumId, ...profileNodeIds],
    );
  }

  return count;
}

async function main(): Promise<void> {
  const connection = await mariadb.createConnection({
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.slice(1)),
    connectTimeout: 10_000,
    allowPublicKeyRetrieval: true,
  });

  try {
    const force = isForceSeedEnabled();
    if (!force && (await hasSeedRun(connection, REGIONAL_CURRICULUM_SEED_KEY))) {
      console.log(
        `Curriculum seed "${REGIONAL_CURRICULUM_SEED_KEY}" already recorded; skipping (set SEED_FORCE=true to re-run).`,
      );
      return;
    }

    const expectedCodes = seedData.map((s) => s.curriculumCode);
    const existingProfiles = await connection.query<{ shortCode: string }[]>(
      `SELECT shortCode FROM curriculum_profiles WHERE shortCode IN (${expectedCodes.map(() => '?').join(', ')})`,
      expectedCodes,
    );
    if (!force && existingProfiles.length === expectedCodes.length) {
      await recordSeedRun(connection, REGIONAL_CURRICULUM_SEED_KEY);
      console.log(
        `All ${expectedCodes.length} regional curricula already present; recorded "${REGIONAL_CURRICULUM_SEED_KEY}" and skipping.`,
      );
      return;
    }

    await connection.beginTransaction();

    const subjectIdByCode = new Map<string, string>();
    const subjectCodes = new Set<string>();
    for (const c of seedData) {
      for (const n of c.nodes) {
        if (n.platformSubjectCode) subjectCodes.add(n.platformSubjectCode);
      }
    }

    for (const shortCode of subjectCodes) {
      const existing = await connection.query<{ id: string }[]>(
        'SELECT id FROM platform_subjects WHERE shortCode = ? LIMIT 1',
        [shortCode],
      );
      if (existing[0]?.id) {
        subjectIdByCode.set(shortCode, existing[0].id);
        continue;
      }
      const defaults = PLATFORM_SUBJECT_DEFAULTS[shortCode] ?? {
        name: shortCode,
        slug: shortCode.toLowerCase(),
        category: 'General',
        description: `${shortCode} platform subject.`,
      };
      const id = uuidv7();
      await connection.query(
        `INSERT INTO platform_subjects
         (id, shortCode, slug, name, category, description, displayOrder, featured, isActive, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, 0, false, true, NOW(), NOW())`,
        [id, shortCode, defaults.slug, defaults.name, defaults.category, defaults.description],
      );
      subjectIdByCode.set(shortCode, id);
    }

    let totalNodes = 0;
    for (const curriculum of seedData) {
      totalNodes += await seedProfile(connection, curriculum, subjectIdByCode);
    }

    await recordSeedRun(connection, REGIONAL_CURRICULUM_SEED_KEY);
    await connection.commit();
    console.log(
      `Seeded ${seedData.length} regional curricula (CA-ON, NG-BEC, NG-SSS, GB-NC) and ${totalNodes} nodes (${REGIONAL_CURRICULUM_SEED_KEY}).`,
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
