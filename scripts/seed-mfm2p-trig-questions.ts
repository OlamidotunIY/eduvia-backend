import 'dotenv/config';
import crypto from 'node:crypto';
import mariadb from 'mariadb';
import { MFM2P_TRIG_PART_1 } from './data/mfm2p-trig-part1';
import { MFM2P_TRIG_PART_2 } from './data/mfm2p-trig-part2';
import { MFM2P_TRIG_PART_3 } from './data/mfm2p-trig-part3';
import type { SeedTrigQuestion } from './data/mfm2p-trig-types';
import {
  hasSeedRun,
  isForceSeedEnabled,
  recordSeedRun,
} from './lib/seed-run-tracker';

const MFM2P_TRIG_SEED_KEY = 'mfm2p-trig-question-bank-v1';

const ALL_QUESTIONS: SeedTrigQuestion[] = [
  ...MFM2P_TRIG_PART_1,
  ...MFM2P_TRIG_PART_2,
  ...MFM2P_TRIG_PART_3,
];

function deterministicQuestionId(slug: string): string {
  const hash = crypto.createHash('sha256').update(`eduvia:question:${slug}`).digest('hex');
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
    if (!force && (await hasSeedRun(connection, MFM2P_TRIG_SEED_KEY))) {
      console.log(
        `MFM2P Trigonometry seed "${MFM2P_TRIG_SEED_KEY}" already recorded; skipping (set SEED_FORCE=true to re-run).`,
      );
      return;
    }

    if (!force) {
      const existing = await connection.query<{ cnt: number }[]>(
        `SELECT COUNT(*) AS cnt FROM questions WHERE provenanceCreatedBy = 'system:mfm2p-trig-seed'`,
      );
      if (Number(existing[0]?.cnt ?? 0) >= ALL_QUESTIONS.length) {
        await recordSeedRun(connection, MFM2P_TRIG_SEED_KEY);
        console.log(
          `MFM2P Trigonometry question bank already has ${existing[0].cnt}/${ALL_QUESTIONS.length} questions; recorded "${MFM2P_TRIG_SEED_KEY}" and skipping.`,
        );
        return;
      }
    }

    const [dbRow] = await connection.query<{ dbName: string }[]>(
      'SELECT DATABASE() AS dbName',
    );
    console.log(
      `Seeding ${ALL_QUESTIONS.length} MFM2P Trigonometry & Right-Angled Triangles questions into "${dbRow?.dbName}"...`,
    );

    // Resolve curriculum_nodes IDs for CA-ON-MFM2P.MT.2.1 .. MT.2.4 (fallback to CA-ON-MFM2P-MT2)
    const codes = [
      'CA-ON-MFM2P-MT2',
      'CA-ON-MFM2P.MT.2.1',
      'CA-ON-MFM2P.MT.2.2',
      'CA-ON-MFM2P.MT.2.3',
      'CA-ON-MFM2P.MT.2.4',
    ];
    const placeholders = codes.map(() => '?').join(', ');
    const nodeRows = await connection.query<{ id: string; code: string }[]>(
      `SELECT id, code FROM curriculum_nodes WHERE code IN (${placeholders})`,
      codes,
    );
    const nodeIdByCode = new Map<string, string>(
      nodeRows.map((row) => [row.code, row.id]),
    );
    console.log(`Resolved ${nodeIdByCode.size}/${codes.length} MFM2P curriculum nodes.`);

    const fallbackNodeId = nodeIdByCode.get('CA-ON-MFM2P-MT2') ?? null;

    await connection.beginTransaction();

    // Clean up any legacy non-UUIDv7 rows previously inserted by this seed
    await connection.query(
      `DELETE FROM questions
       WHERE provenanceCreatedBy = 'system:mfm2p-trig-seed'
         AND SUBSTRING(id, 15, 1) <> '7'`,
    );

    let upserted = 0;
    const now = new Date();

    for (const q of ALL_QUESTIONS) {
      const id = deterministicQuestionId(q.slug);
      const curriculumNodeId =
        nodeIdByCode.get(q.curriculumCode) ?? fallbackNodeId;
      const markScheme = [
        ...q.boardPayload.solutionSteps,
        `Final Answer: ${q.boardPayload.finalAnswer}`,
      ].join('\n');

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
         VALUES (?, 'platform', NULL, NULL, ?, ?, NULL, ?, ?, ?, ?, 'Mathematics', ?, 'Ontario Curriculum (MFM2P)', 'Grade 10', ?, 'licensed', 'system:mfm2p-trig-seed', NULL, ?, ?, 'system:curriculum-review', ?, 1, 0, ?, ?)
         ON DUPLICATE KEY UPDATE
           type = VALUES(type),
           stem = VALUES(stem),
           markScheme = VALUES(markScheme),
           board_payload = VALUES(board_payload),
           maxMarks = VALUES(maxMarks),
           difficultyLevel = VALUES(difficultyLevel),
           subject = VALUES(subject),
           curriculumNodeId = VALUES(curriculumNodeId),
           examBoard = VALUES(examBoard),
           yearGroup = VALUES(yearGroup),
           tags = VALUES(tags),
           provenanceLicenseRef = VALUES(provenanceLicenseRef),
           provenancePaperRef = VALUES(provenancePaperRef),
           isPublished = 1,
           updatedAt = VALUES(updatedAt)`,
        [
          id,
          q.type,
          q.stem,
          markScheme,
          JSON.stringify(q.boardPayload),
          q.maxMarks,
          q.difficultyLevel,
          curriculumNodeId,
          JSON.stringify(q.tags),
          q.boardPayload.sourceRef,
          q.curriculumCode,
          now,
          now,
          now,
        ],
      );
      upserted++;
    }

    await recordSeedRun(connection, MFM2P_TRIG_SEED_KEY);
    await connection.commit();
    console.log(`Successfully upserted ${upserted} MFM2P Trigonometry questions.`);
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Failed to seed MFM2P trigonometry questions:', err);
  process.exit(1);
});
