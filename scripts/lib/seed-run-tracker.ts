import { v7 as uuidv7 } from 'uuid';
import type { Connection } from 'mariadb';

export function isForceSeedEnabled(): boolean {
  return process.env.SEED_FORCE === 'true';
}

export async function hasSeedRun(
  connection: Connection,
  key: string,
): Promise<boolean> {
  const rows = await connection.query<{ key: string }[]>(
    'SELECT `key` FROM platform_seed_runs WHERE `key` = ? LIMIT 1',
    [key],
  );
  return rows.length > 0;
}

export async function recordSeedRun(
  connection: Connection,
  key: string,
): Promise<void> {
  await connection.query(
    `INSERT INTO platform_seed_runs (_id, \`key\`, completedAt, createdAt, updatedAt)
     VALUES (?, ?, NOW(), NOW(), NOW())
     ON DUPLICATE KEY UPDATE completedAt = NOW(), updatedAt = NOW()`,
    [uuidv7(), key],
  );
}
