import 'dotenv/config';
import { inspect } from 'node:util';
import * as bcrypt from 'bcrypt';
import mariadb from 'mariadb';
import { v7 as uuidv7 } from 'uuid';
import {
  hasSeedRun,
  isForceSeedEnabled,
  recordSeedRun,
} from './lib/seed-run-tracker';

const PLATFORM_ADMIN_SEED_KEY = 'platform-super-admin-v1';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is missing');

const parsed = new URL(databaseUrl);

const ADMIN_EMAIL = (process.env.PLATFORM_ADMIN_EMAIL || 'admin@eduvia.name.ng')
  .trim()
  .toLowerCase();
const ADMIN_PASSWORD = process.env.PLATFORM_ADMIN_PASSWORD || 'EduviaAdmin2026!';
const ADMIN_FIRST_NAME = process.env.PLATFORM_ADMIN_FIRST_NAME || 'Platform';
const ADMIN_LAST_NAME = process.env.PLATFORM_ADMIN_LAST_NAME || 'Admin';
const ADMIN_ROLE = 'PlatformSuperAdmin';
const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12', 10);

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
    if (!force && (await hasSeedRun(connection, PLATFORM_ADMIN_SEED_KEY))) {
      console.log(
        `Platform admin seed "${PLATFORM_ADMIN_SEED_KEY}" already recorded; skipping (set SEED_FORCE=true to re-run).`,
      );
      return;
    }

    if (!force) {
      const existingAdmin = await connection.query<{ id: string }[]>(
        `SELECT pa.id
         FROM platform_admins pa
         INNER JOIN users u ON u.id = pa.user_id
         WHERE u.email = ?
         LIMIT 1`,
        [ADMIN_EMAIL],
      );
      if (existingAdmin[0]?.id) {
        await recordSeedRun(connection, PLATFORM_ADMIN_SEED_KEY);
        console.log(
          `Platform admin "${ADMIN_EMAIL}" already exists; recorded "${PLATFORM_ADMIN_SEED_KEY}" and skipping.`,
        );
        return;
      }
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);
    await connection.beginTransaction();

    const existingUsers = await connection.query<{ id: string }[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [ADMIN_EMAIL],
    );
    const userId = existingUsers[0]?.id ?? uuidv7();

    if (existingUsers[0]?.id) {
      await connection.query(
        `UPDATE users
         SET userType = 'admin',
             firstName = ?,
             lastName = ?,
             emailVerified = true,
             status = 'active',
             onboardingStatus = 'completed',
             activeOrganizationId = NULL,
             updatedAt = NOW()
         WHERE id = ?`,
        [ADMIN_FIRST_NAME, ADMIN_LAST_NAME, userId],
      );
    } else {
      await connection.query(
        `INSERT INTO users
         (id, userType, firstName, lastName, email, emailVerified, twoFactorEnabled, status, onboardingStatus, activeOrganizationId, timezone, createdAt, updatedAt)
         VALUES (?, 'admin', ?, ?, ?, true, false, 'active', 'completed', NULL, 'America/Toronto', NOW(), NOW())`,
        [userId, ADMIN_FIRST_NAME, ADMIN_LAST_NAME, ADMIN_EMAIL],
      );
    }

    const existingAccounts = await connection.query<{ _id: string }[]>(
      `SELECT _id FROM accounts WHERE userId = ? AND providerId = 'credentials' LIMIT 1`,
      [userId],
    );

    if (existingAccounts[0]?._id) {
      await connection.query(
        `UPDATE accounts
         SET accountId = ?, password = ?, updatedAt = NOW()
         WHERE _id = ?`,
        [ADMIN_EMAIL, passwordHash, existingAccounts[0]._id],
      );
    } else {
      await connection.query(
        `INSERT INTO accounts
         (_id, accountId, providerId, userId, password, createdAt, updatedAt)
         VALUES (?, ?, 'credentials', ?, ?, NOW(), NOW())`,
        [uuidv7(), ADMIN_EMAIL, userId, passwordHash],
      );
    }

    const existingAdmins = await connection.query<{ id: string }[]>(
      'SELECT id FROM platform_admins WHERE user_id = ? LIMIT 1',
      [userId],
    );

    if (existingAdmins[0]?.id) {
      await connection.query(
        'UPDATE platform_admins SET role = ?, updated_at = NOW() WHERE id = ?',
        [ADMIN_ROLE, existingAdmins[0].id],
      );
    } else {
      await connection.query(
        `INSERT INTO platform_admins (id, user_id, role, created_at, updated_at)
         VALUES (?, ?, ?, NOW(), NOW())`,
        [uuidv7(), userId, ADMIN_ROLE],
      );
    }

    await recordSeedRun(connection, PLATFORM_ADMIN_SEED_KEY);
    await connection.commit();
    console.log(
      `Platform admin ready:\n  userId: ${userId}\n  email: ${ADMIN_EMAIL}\n  role: ${ADMIN_ROLE}`,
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
