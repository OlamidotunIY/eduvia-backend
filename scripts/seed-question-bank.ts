import 'dotenv/config';
import crypto from 'node:crypto';
import mariadb from 'mariadb';
import { PLATFORM_QUESTION_BANK_SEED } from './data/platform-question-bank.data';
import {
  hasSeedRun,
  isForceSeedEnabled,
  recordSeedRun,
} from './lib/seed-run-tracker';

const QUESTION_BANK_SEED_KEY = 'platform-question-bank-v1';

function deterministicUuid(name: string): string {
  const hash = crypto.createHash('sha256').update(name).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `7${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing');
  }

  const parsed = new URL(databaseUrl);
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
    if (!force && (await hasSeedRun(connection, QUESTION_BANK_SEED_KEY))) {
      console.log(
        `Question bank seed "${QUESTION_BANK_SEED_KEY}" already recorded; skipping (set SEED_FORCE=true to re-run).`,
      );
      return;
    }

    const existingRows = await connection.query<{ cnt: number }[]>(
      `SELECT COUNT(*) AS cnt FROM questions WHERE provenanceCreatedBy = 'system:platform-question-bank-seed'`,
    );
    if (!force && Number(existingRows[0]?.cnt ?? 0) >= PLATFORM_QUESTION_BANK_SEED.length) {
      await recordSeedRun(connection, QUESTION_BANK_SEED_KEY);
      console.log(
        `Platform question bank already has ${existingRows[0].cnt} seeded questions; recorded "${QUESTION_BANK_SEED_KEY}" and skipping.`,
      );
      return;
    }

    const codes = Array.from(
      new Set(PLATFORM_QUESTION_BANK_SEED.map((q) => q.curriculumCode)),
    );
    const placeholders = codes.map(() => '?').join(', ');
    const nodeRows = await connection.query<{ id: string; code: string }[]>(
      `SELECT id, code FROM curriculum_nodes WHERE code IN (${placeholders})`,
      codes,
    );
    const nodeIdByCode = new Map(nodeRows.map((r) => [r.code, r.id]));
    console.log(
      `Resolved ${nodeIdByCode.size}/${codes.length} curriculum node links for platform question bank.`,
    );

    await connection.beginTransaction();

    const now = new Date();
    let upserted = 0;

    for (const q of PLATFORM_QUESTION_BANK_SEED) {
      const id = deterministicUuid(`eduvia:qbank:${q.slug}`);
      const curriculumNodeId = nodeIdByCode.get(q.curriculumCode) ?? null;

      await connection.query(
        `INSERT INTO questions (
           id,
           ownerType,
           ownerId,
           orgId,
           type,
           stem,
           correctOptionKey,
           markScheme,
           board_payload,
           maxMarks,
           difficultyLevel,
           subject,
           curriculumNodeId,
           examBoard,
           yearGroup,
           tags,
           provenanceSource,
           provenanceCreatedBy,
           provenanceAiModel,
           provenanceLicenseRef,
           provenancePaperRef,
           provenanceApprovedBy,
           provenanceApprovedAt,
           isPublished,
           usageCount,
           createdAt,
           updatedAt
         )
         VALUES (?, 'platform', NULL, NULL, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, 'original', 'system:platform-question-bank-seed', NULL, 'eduvia-platform-bank', ?, 'system:curriculum-review', ?, 1, 0, ?, ?)
         ON DUPLICATE KEY UPDATE
           type = VALUES(type),
           stem = VALUES(stem),
           correctOptionKey = VALUES(correctOptionKey),
           markScheme = VALUES(markScheme),
           maxMarks = VALUES(maxMarks),
           difficultyLevel = VALUES(difficultyLevel),
           subject = VALUES(subject),
           curriculumNodeId = VALUES(curriculumNodeId),
           examBoard = VALUES(examBoard),
           yearGroup = VALUES(yearGroup),
           tags = VALUES(tags),
           provenancePaperRef = VALUES(provenancePaperRef),
           isPublished = 1,
           updatedAt = VALUES(updatedAt)`,
        [
          id,
          q.type,
          q.stem,
          q.correctOptionKey ?? null,
          q.markScheme,
          q.maxMarks,
          q.difficultyLevel,
          q.subject,
          curriculumNodeId,
          q.examBoard,
          q.yearGroup,
          JSON.stringify(q.tags),
          q.curriculumCode,
          now,
          now,
          now,
        ],
      );

      await connection.query('DELETE FROM question_options WHERE questionId = ?', [id]);
      if (q.options && q.options.length > 0) {
        for (const opt of q.options) {
          const optId = deterministicUuid(`eduvia:qopt:${q.slug}:${opt.key}`);
          await connection.query(
            `INSERT INTO question_options (id, questionId, \`key\`, text, imageUrl)
             VALUES (?, ?, ?, ?, NULL)`,
            [optId, id, opt.key, opt.text],
          );
        }
      }

      upserted++;
    }

    await recordSeedRun(connection, QUESTION_BANK_SEED_KEY);
    await connection.commit();
    console.log(
      `Successfully upserted ${upserted} multi-subject platform questions (${QUESTION_BANK_SEED_KEY}).`,
    );
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Failed to seed platform question bank:', err);
  process.exit(1);
});
