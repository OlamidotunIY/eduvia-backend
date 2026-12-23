import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inspect } from 'node:util';
import mariadb from 'mariadb';
import { v7 as uuidv7 } from 'uuid';
import { PLATFORM_SUBJECTS_CATALOG } from './data/platform-subjects.catalog';
import {
  hasSeedRun,
  isForceSeedEnabled,
  recordSeedRun,
} from './lib/seed-run-tracker';

const PLATFORM_SUBJECTS_SEED_KEY = 'platform-subjects-catalog-v1';

/**
 * Seeds the complete PlatformSubject catalog cleanly (idempotent by `shortCode`)
 * and exports a deterministic ID manifest (`seeded-platform-subjects.json` and `.ts`)
 * so per-subject topic/subtopic/objective seed scripts can reference exact DB IDs.
 */

const REMOVED_EXAM_SUBJECT_CODES = ['IGC', 'WAE', 'SAT', 'ALV', 'IEL'] as const;

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL is missing');
}

const parsed = new URL(url);

const connectionOptions = {
  host: parsed.hostname,
  port: Number(parsed.port || 3306),
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: decodeURIComponent(parsed.pathname.slice(1)),
  connectionLimit: 5,
  connectTimeout: 5000,
  acquireTimeout: 15000,
  allowPublicKeyRetrieval: true,
};

interface PersistedSubjectRow {
  id: string;
  shortCode: string;
  slug: string | null;
  name: string;
  category: string;
  displayOrder: number;
  featured: number | boolean;
  isActive: number | boolean;
}

async function main(): Promise<void> {
  const connection = await mariadb.createConnection(connectionOptions);

  try {
    const force = isForceSeedEnabled();
    if (!force && (await hasSeedRun(connection, PLATFORM_SUBJECTS_SEED_KEY))) {
      console.log(
        `Platform subject catalog seed "${PLATFORM_SUBJECTS_SEED_KEY}" already recorded; skipping (set SEED_FORCE=true to re-run).`,
      );
      return;
    }

    if (!force) {
      const codes = PLATFORM_SUBJECTS_CATALOG.map((s) => s.shortCode);
      const placeholders = codes.map(() => '?').join(', ');
      const existing = await connection.query<{ cnt: number }[]>(
        `SELECT COUNT(*) AS cnt FROM platform_subjects WHERE shortCode IN (${placeholders})`,
        codes,
      );
      if (Number(existing[0]?.cnt ?? 0) >= PLATFORM_SUBJECTS_CATALOG.length) {
        await recordSeedRun(connection, PLATFORM_SUBJECTS_SEED_KEY);
        console.log(
          `Platform subject catalog already present (${existing[0].cnt}/${PLATFORM_SUBJECTS_CATALOG.length}); recorded "${PLATFORM_SUBJECTS_SEED_KEY}" and skipping.`,
        );
        return;
      }
    }

    // Clean up any legacy exam-prep rows previously seeded into platform_subjects
    await connection.query(
      `DELETE FROM platform_subjects WHERE shortCode IN (?, ?, ?, ?, ?)`,
      [...REMOVED_EXAM_SUBJECT_CODES],
    );

    for (const entry of PLATFORM_SUBJECTS_CATALOG) {
      await connection.query(
        `INSERT INTO platform_subjects
           (id, shortCode, slug, name, category, description, displayOrder, featured, isActive, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, true, NOW(), NOW())
         ON DUPLICATE KEY UPDATE
           slug = VALUES(slug),
           name = VALUES(name),
           category = VALUES(category),
           description = VALUES(description),
           displayOrder = VALUES(displayOrder),
           featured = VALUES(featured),
           isActive = true,
           updatedAt = NOW()`,
        [
          uuidv7(),
          entry.shortCode,
          entry.slug,
          entry.name,
          entry.category,
          entry.description,
          entry.displayOrder,
          entry.featured,
        ],
      );
    }

    const rows = await connection.query<PersistedSubjectRow[]>(
      `SELECT id, shortCode, slug, name, category, displayOrder, featured, isActive
       FROM platform_subjects
       ORDER BY displayOrder ASC, name ASC`,
    );

    const byShortCode: Record<
      string,
      {
        id: string;
        shortCode: string;
        slug: string | null;
        name: string;
        category: string;
      }
    > = {};

    for (const row of rows) {
      byShortCode[row.shortCode] = {
        id: row.id,
        shortCode: row.shortCode,
        slug: row.slug,
        name: row.name,
        category: row.category,
      };
    }

    const outDir = resolve(__dirname, 'data');
    mkdirSync(outDir, { recursive: true });

    const jsonManifestPath = resolve(outDir, 'seeded-platform-subjects.json');
    writeFileSync(
      jsonManifestPath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          count: rows.length,
          byShortCode,
          subjects: rows.map((row) => ({
            id: row.id,
            shortCode: row.shortCode,
            slug: row.slug,
            name: row.name,
            category: row.category,
            displayOrder: row.displayOrder,
            featured: Boolean(row.featured),
            isActive: Boolean(row.isActive),
          })),
        },
        null,
        2,
      ) + '\n',
      'utf8',
    );

    const tsLines = rows.map(
      (row) => `  ${JSON.stringify(row.shortCode)}: ${JSON.stringify(row.id)}, // ${row.name}`,
    );
    const tsManifestPath = resolve(outDir, 'seeded-platform-subjects.ts');
    writeFileSync(
      tsManifestPath,
      `// Auto-generated by scripts/seed-platform-catalog.ts\n` +
        `// Maps PlatformSubject shortCode -> persisted database UUID\n\n` +
        `export const SEEDED_PLATFORM_SUBJECT_IDS = {\n` +
        `${tsLines.join('\n')}\n` +
        `} as const;\n\n` +
        `export type SeededPlatformSubjectCode = keyof typeof SEEDED_PLATFORM_SUBJECT_IDS;\n`,
      'utf8',
    );

    await recordSeedRun(connection, PLATFORM_SUBJECTS_SEED_KEY);

    console.log(
      `Platform subject catalog ready: ${PLATFORM_SUBJECTS_CATALOG.length} seeded (${rows.length} total in DB).\n` +
        `Saved ID manifests to:\n  - ${jsonManifestPath}\n  - ${tsManifestPath}`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(inspect(error, { depth: 10, colors: true }));
  process.exit(1);
});
