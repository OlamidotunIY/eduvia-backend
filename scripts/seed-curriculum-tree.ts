import 'dotenv/config';
import mariadb from 'mariadb';
import { inspect } from 'node:util';
import { v7 as uuidv7 } from 'uuid';
import {
  collectPlatformSubjectCodes,
  deterministicNodeId,
  deterministicProfileId,
  isLeafNodeType,
  PLATFORM_SUBJECT_DEFAULTS,
} from '../src/modules/curriculum/infrastructure/seeding/catalog/seed-helpers';
import { officialCurriculumCatalog } from '../src/modules/curriculum/infrastructure/seeding/official-mathematics-catalog.seed.data';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is missing');

const isResetMode = process.env.CURRICULUM_RESET_CONFIRM === 'RESET_PLATFORM_CURRICULUM';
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

const OFFICIAL_CURRICULUM_SEED_KEY = 'official-curriculum-catalog-v2-ca-on-gr10';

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
    const [target] = await connection.query<{ database: string }[]>(
      'SELECT DATABASE() AS database',
    );
    console.log(
      `${isResetMode ? 'Resetting' : 'Upserting'} platform curriculum in database: ${target?.database ?? '<unknown>'}`,
    );

    const subjectIdByCode = new Map<string, string>();
    const referencedCodes = new Set<string>();
    for (const profile of officialCurriculumCatalog) {
      for (const code of collectPlatformSubjectCodes(profile.nodes)) {
        referencedCodes.add(code);
      }
    }

    await connection.beginTransaction();

    for (const shortCode of referencedCodes) {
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

    if (isResetMode) {
      await connection.query('DELETE FROM subject_curriculum_mappings');
      await connection.query('DELETE FROM curriculum_profiles');
    }

    let totalNodes = 0;

    for (const profile of officialCurriculumCatalog) {
      const curriculumId = deterministicProfileId(profile.shortCode);

      if (!isResetMode) {
        const existingProfiles = await connection.query<{ id: string }[]>(
          'SELECT id FROM curriculum_profiles WHERE shortCode = ? LIMIT 1',
          [profile.shortCode],
        );
        const oldId = existingProfiles[0]?.id;
        if (oldId && oldId !== curriculumId) {
          await connection.query(
            'DELETE FROM subject_curriculum_mappings WHERE curriculumId = ?',
            [oldId],
          );
          await connection.query('DELETE FROM curriculum_profiles WHERE id = ?', [oldId]);
        }
      }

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

      const nodesByCode = new Map<string, { id: string; path: string }>();
      const mappedSubjectCodes = new Set<string>();

      for (const node of profile.nodes) {
        const id = deterministicNodeId(profile.shortCode, node.code);
        const parent = node.parentCode ? nodesByCode.get(node.parentCode) : undefined;
        if (node.parentCode && !parent) {
          throw new Error(`Missing parent ${node.parentCode} for ${node.code}`);
        }
        const path = parent ? `${parent.path}${id}/` : `/${id}/`;
        const depth = parent ? parent.path.split('/').filter(Boolean).length : 0;
        const isLeaf = isLeafNodeType(node.nodeType);

        await connection.query(
          `INSERT INTO curriculum_nodes
           (id, curriculumId, parentNodeId, nodeType, name, code, description, gradeLevel, depth, path, isLeaf, isActive, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, true, NOW(), NOW())
           ON DUPLICATE KEY UPDATE
             parentNodeId = VALUES(parentNodeId),
             nodeType = VALUES(nodeType),
             name = VALUES(name),
             code = VALUES(code),
             description = VALUES(description),
             gradeLevel = VALUES(gradeLevel),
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
            node.gradeLevel ?? null,
            depth,
            path,
            isLeaf,
          ],
        );

        nodesByCode.set(node.code, { id, path });
        totalNodes++;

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
    }

    await connection.query(
      `INSERT INTO platform_seed_runs (_id, \`key\`, completedAt, createdAt, updatedAt)
       VALUES (?, ?, NOW(), NOW(), NOW())
       ON DUPLICATE KEY UPDATE completedAt = NOW(), updatedAt = NOW()`,
      [uuidv7(), OFFICIAL_CURRICULUM_SEED_KEY],
    );

    await connection.commit();
    console.log(
      `Seeded ${officialCurriculumCatalog.length} curricula and ${totalNodes} curriculum nodes (${OFFICIAL_CURRICULUM_SEED_KEY}).`,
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
