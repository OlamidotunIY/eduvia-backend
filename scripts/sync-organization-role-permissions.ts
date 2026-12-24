import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client';
import { ORGANIZATION_ROLE_DEFAULTS } from '../src/modules/org/domain/model/organization-role-defaults';

/**
 * Idempotently syncs newly added permissions from ORGANIZATION_ROLE_DEFAULTS
 * onto all existing system roles (`isSystem = true`) in `organization_roles`.
 */
async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }

  const adapter = new PrismaMariaDb(databaseUrl);
  const prisma = new PrismaClient({ adapter });

  try {
    const defaultsByKey = new Map(
      ORGANIZATION_ROLE_DEFAULTS.map((def) => [def.key as string, def]),
    );

    const systemRoles = await prisma.organizationAccessRole.findMany({
      where: { isSystem: true },
    });

    let updatedCount = 0;
    for (const role of systemRoles) {
      if (!role.key) continue;
      const def = defaultsByKey.get(role.key);
      if (!def) continue;

      const currentPerms = Array.isArray(role.permissions)
        ? (role.permissions as string[])
        : [];
      const merged = Array.from(new Set([...currentPerms, ...def.permissions]));

      if (merged.length !== currentPerms.length) {
        await prisma.organizationAccessRole.update({
          where: { id: role.id },
          data: { permissions: merged },
        });
        updatedCount += 1;
      }
    }

    console.log(
      `[sync-organization-role-permissions] Checked ${systemRoles.length} system roles, updated ${updatedCount}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
