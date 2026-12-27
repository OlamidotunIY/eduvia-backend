import 'dotenv/config';
import mariadb from 'mariadb';
import { ORGANIZATION_ROLE_DEFAULTS } from '../src/modules/org/domain/model/organization-role-defaults';

/**
 * Idempotently syncs newly added permissions from ORGANIZATION_ROLE_DEFAULTS
 * onto all existing system roles (`isSystem = 1`) in `organization_roles`.
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }

  const parsed = new URL(databaseUrl);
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
    const defaultsByKey = new Map(
      ORGANIZATION_ROLE_DEFAULTS.map((def) => [def.key as string, def]),
    );

    const systemRoles = await connection.query<
      Array<{ _id: string; key: string | null; permissions: unknown }>
    >(
      'SELECT _id, `key`, permissions FROM organization_roles WHERE isSystem = 1',
    );

    let updatedCount = 0;
    for (const role of systemRoles) {
      if (!role.key) continue;
      const def = defaultsByKey.get(role.key);
      if (!def) continue;

      const currentPerms: string[] = Array.isArray(role.permissions)
        ? (role.permissions as string[])
        : typeof role.permissions === 'string'
          ? (JSON.parse(role.permissions) as string[])
          : [];
      const merged = Array.from(new Set([...currentPerms, ...def.permissions]));

      if (merged.length !== currentPerms.length) {
        await connection.query(
          'UPDATE organization_roles SET permissions = ?, updatedAt = NOW(3) WHERE _id = ?',
          [JSON.stringify(merged), role._id],
        );
        updatedCount += 1;
      }
    }

    console.log(
      `[sync-organization-role-permissions] Checked ${systemRoles.length} system roles, updated ${updatedCount}.`,
    );
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
