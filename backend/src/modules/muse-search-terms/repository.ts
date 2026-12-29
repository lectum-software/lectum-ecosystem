import { createHash } from "node:crypto";
import type { PrismaClient } from "@/external/generated/prisma/client";
import { prepareTerms } from "./policy";
export async function importTerms(
  db: PrismaClient,
  input: unknown,
  reviewed: ReadonlySet<string>,
  apply = false,
  now = new Date(),
) {
  if (apply && process.env.MUSE_SEARCH_TERMS_IMPORT_ENABLED !== "true")
    throw new Error("search_terms_import_disabled");
  const prepared = prepareTerms(input, reviewed, now);
  const payload = JSON.stringify(prepared.payload);
  const digest = createHash("sha256").update(payload).digest("hex");
  const { period } = prepared,
    { period_start: start, resolution } = prepared.payload;
  if (!apply)
    return {
      dry_run: true,
      visible_cells: prepared.payload.rows.length,
      suppressed_cells: prepared.payload.suppressed.cells,
      excluded_cells: prepared.payload.excluded.cells,
      excluded_totals: prepared.payload.excluded,
      review_queue: prepared.reviewQueue,
      review_pending: prepared.reviewQueue.length,
    };
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '10s'`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(507, hashtext(${period.block}))`;
      const siblings = await tx.$queryRaw<
        Array<{ period_start: string; resolution: string; digest: string }>
      >`
      SELECT period_start,resolution,digest FROM muse_search_terms_periods WHERE block_start=${period.block}`;
      if (siblings.some((r) => r.resolution !== resolution))
        throw new Error("search_terms_resolution_locked");
      const existing = siblings.find((r) => r.period_start === start);
      if (existing && existing.digest !== digest) throw new Error("search_terms_period_immutable");
      if (!existing)
        await tx.$executeRaw`
      INSERT INTO muse_search_terms_periods(period_start,block_start,resolution,expires_at,digest,payload)
      VALUES(${start},${period.block},${resolution},${period.expires},${digest},${payload}::jsonb)`;
      return {
        dry_run: false,
        unchanged: Boolean(existing),
        visible_cells: prepared.payload.rows.length,
        excluded_cells: prepared.payload.excluded.cells,
        excluded_totals: prepared.payload.excluded,
        review_pending: prepared.reviewQueue.length,
        review_queue: prepared.reviewQueue,
      };
    },
    { isolationLevel: "Serializable", timeout: 30000 },
  );
}
export async function purgeTerms(db: PrismaClient, apply = false, now = new Date()) {
  if (apply && process.env.MUSE_SEARCH_TERMS_RETENTION_ENABLED !== "true")
    throw new Error("search_terms_retention_disabled");
  // Keep the non-personal period lock so expired periods cannot be republished or regrouped.
  if (apply)
    return {
      cleared: await db.$executeRaw`
    UPDATE muse_search_terms_periods SET payload=NULL,digest=NULL
    WHERE period_start IN (SELECT period_start FROM muse_search_terms_periods
      WHERE expires_at <= ${now} AND payload IS NOT NULL ORDER BY period_start LIMIT 100)`,
    };
  const [row] = await db.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*) FROM muse_search_terms_periods WHERE expires_at <= ${now} AND payload IS NOT NULL`;
  return { dry_run: true, eligible: Number(row.count) };
}
