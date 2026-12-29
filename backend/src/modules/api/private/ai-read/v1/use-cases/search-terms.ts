import type { Request } from "express";
import { z } from "zod";
import prisma from "@/modules/muse-capture/database";
import { MuseError, type Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { parse } from "../validator";

const schema = z
  .object({
    period_start: z.iso.date(),
    cursor: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();
export async function searchTerms(req: Request, principal: Principal) {
  if (process.env.MUSE_SEARCH_TERMS_READ_ENABLED !== "true")
    throw new MuseError(404, "muse_unavailable");
  const q = parse(schema, req.query);
  const access = new AccessRepository();
  const { cursor, ...filters } = q;
  const state = await access.page(principal, JSON.stringify({ search_terms: filters }), cursor);
  const [record] = await prisma.$queryRaw<
    Array<{ digest: string; payload: Record<string, unknown> }>
  >`
    SELECT digest,payload FROM muse_search_terms_periods WHERE period_start=${q.period_start}
    AND expires_at > now() AND payload IS NOT NULL`;
  if (!record) throw new MuseError(404, "muse_period_unavailable");
  const rows = record.payload.rows as unknown[];
  const after = state.after
    ? (JSON.parse(state.after) as { offset: number; digest: string })
    : { offset: 0, digest: record.digest };
  if (after.digest !== record.digest) throw new MuseError(410, "muse_snapshot_changed");
  const items = rows.slice(after.offset, after.offset + q.limit);
  const offset = after.offset + items.length;
  const { rows: _rows, ...metadata } = record.payload;
  return {
    rows: items.length,
    data: {
      ...metadata,
      items,
      page: {
        limit: q.limit,
        next_cursor:
          offset < rows.length
            ? await access.next(principal, {
                ...state,
                after: JSON.stringify({ offset, digest: record.digest }),
              })
            : null,
      },
    },
  };
}
