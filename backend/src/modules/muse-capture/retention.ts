import type { PrismaClient } from "@/external/generated/prisma/client";
import { CONTACT_PURGE_BATCH } from "./lifecycle-policy";
export async function purgeContactSnapshots(db: PrismaClient, apply = false) {
  if (apply && process.env.MUSE_CONTACT_RETENTION_ENABLED !== "true")
    throw new Error("contact_retention_disabled");
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout='5s'`;
      await tx.$executeRaw`SET LOCAL lock_timeout='1s'`;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(509,1)::text`;
      const rows = await tx.$queryRaw<
        Array<{ contact_id: string }>
      >`SELECT contact_id FROM ai_contact_snapshot
      WHERE received_at<=clock_timestamp()-interval '30 days' ORDER BY received_at,contact_id LIMIT ${CONTACT_PURGE_BATCH} FOR UPDATE`;
      const ids = rows.map((r) => r.contact_id);
      const [backlog] = await tx.$queryRaw<
        Array<{ expired: number }>
      >`SELECT count(*)::int AS expired FROM
      (SELECT 1 FROM ai_contact_snapshot WHERE received_at<=clock_timestamp()-interval '30 days' LIMIT 501) s`;
      if (!apply)
        return {
          dry_run: true,
          eligible: ids.length,
          backlog_at_least: backlog.expired,
          deleted: 0,
          tickets_deleted: 0,
          smoke_deleted: 0,
        };
      const deleted = ids.length
        ? await tx.ai_contact_snapshot.deleteMany({ where: { contact_id: { in: ids } } })
        : { count: 0 };
      const tickets = await tx.$executeRaw`DELETE FROM ai_contact_tickets WHERE id IN
      (SELECT id FROM ai_contact_tickets WHERE expires_at<=clock_timestamp() ORDER BY expires_at,id LIMIT 500)`;
      const smoke = await tx.$executeRaw`DELETE FROM ai_contact_smoke WHERE ticket_id IN
      (SELECT ticket_id FROM ai_contact_smoke WHERE received_at<=clock_timestamp()-interval '30 minutes' ORDER BY received_at,ticket_id LIMIT 500)`;
      await tx.$executeRaw`INSERT INTO ai_contact_lifecycle(kind,affected) VALUES('purge',${deleted.count})`;
      return {
        dry_run: false,
        eligible: ids.length,
        backlog_at_least: backlog.expired,
        deleted: deleted.count,
        tickets_deleted: tickets,
        smoke_deleted: smoke,
      };
    },
    { maxWait: 1000, timeout: 10000 },
  );
}
export async function setContactControl(db: PrismaClient, until: Date | null) {
  if (process.env.MUSE_CONTACT_CONTROL_ENABLED !== "true")
    throw new Error("contact_control_disabled");
  if (
    until &&
    (!Number.isFinite(until.getTime()) ||
      until.getTime() <= Date.now() ||
      until.getTime() > Date.now() + 3600000)
  )
    throw new Error("contact_deadline_invalid");
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout='1s'`;
      await tx.$executeRaw`SET LOCAL statement_timeout='5s'`;
      const rows = await tx.$queryRaw<
        Array<{ id: number }>
      >`SELECT id FROM ai_contact_control WHERE id=1 FOR UPDATE`;
      if (rows.length !== 1) throw new Error("contact_control_missing");
      await tx.$executeRaw`UPDATE ai_contact_control SET enabled=${until !== null},enabled_until=${until},changed_at=clock_timestamp() WHERE id=1`;
      await tx.$executeRaw`INSERT INTO ai_contact_lifecycle(kind,deadline) VALUES(${until ? "on" : "off"},${until})`;
      return { enabled: until !== null, enabled_until: until?.toISOString() ?? null };
    },
    { maxWait: 1000, timeout: 10000 },
  );
}
