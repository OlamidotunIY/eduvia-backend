/**
 * Purpose: Repairs prematurely LIVE future-dated lessons in the database.
 * Responsibilities: Audits lessons where status = 'LIVE' and scheduledAt > now; with --apply resets them to SCHEDULED and clears startedAt.
 * Non-responsibilities: Does not change completed/past lessons or modify attendance timestamps.
 * Collaborators: PrismaClient (via prisma7.config / DATABASE_URL).
 */
import { PrismaClient } from '@generated/prisma/client';

async function main() {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient();
  const now = new Date();

  try {
    const premature = await prisma.lesson.findMany({
      where: {
        status: 'LIVE',
        scheduledAt: { gt: now },
      },
      select: {
        id: true,
        orgId: true,
        classroomId: true,
        scheduledAt: true,
        startedAt: true,
        teacherJoinedAt: true,
      },
    });

    console.log(
      `Found ${premature.length} future-dated lesson(s) marked LIVE (now=${now.toISOString()}).`,
    );
    for (const row of premature) {
      console.log(
        ` - ${row.id} | classroom=${row.classroomId} | scheduledAt=${row.scheduledAt.toISOString()} | startedAt=${row.startedAt?.toISOString() ?? 'null'} | teacherJoinedAt=${row.teacherJoinedAt?.toISOString() ?? 'null'}`,
      );
    }

    if (apply && premature.length > 0) {
      const result = await prisma.lesson.updateMany({
        where: { id: { in: premature.map((l) => l.id) } },
        data: { status: 'SCHEDULED', startedAt: null },
      });
      console.log(`Reset ${result.count} lesson(s) back to SCHEDULED.`);
    } else if (!apply && premature.length > 0) {
      console.log('Dry run only. Re-run with --apply to reset these lessons.');
    }
  } finally {
    await prisma.$disconnect();
  }
}

void main();
