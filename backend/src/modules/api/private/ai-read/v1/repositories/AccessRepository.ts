import { randomUUID } from "node:crypto";
import prisma from "@/modules/muse-capture/database";
import { MuseError, type PageState, type Principal } from "../DTOs";

export class AccessRepository {
  async reject(route: string, status: number, code: string) {
    await prisma.$executeRaw`INSERT INTO ai_read_access
      (id,credential_id,domain,route,status,reason,lease_until)
      VALUES(${randomUUID()},'unidentified','none',${route},${status},${code},now())`;
  }
  async begin(principal: Principal, route: string) {
    const id = randomUUID();
    const accepted = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${principal.id}, 9081))::text`;
      const [counts] = await tx.$queryRaw<
        Array<{ minute: bigint; day: bigint; active: bigint; downloads: bigint }>
      >`
        SELECT count(*) FILTER (WHERE created_at > now()-interval '1 minute') AS minute,
          count(*) FILTER (WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo') AS day,
          count(*) FILTER (WHERE status = 0 AND lease_until > now()) AS active,
          count(*) FILTER (WHERE route = 'content.detail' AND created_at > now()-interval '1 minute') AS downloads
        FROM ai_read_access WHERE credential_id = ${principal.id} AND created_at > now()-interval '25 hours'`;
      const allowed =
        counts.minute < 30n &&
        counts.day < 1000n &&
        counts.active < 2n &&
        (route !== "content.detail" || counts.downloads < 10n);
      await tx.$executeRaw`INSERT INTO ai_read_access
        (id, credential_id, domain, route, status, lease_until)
        VALUES (${id}, ${principal.id}, ${principal.domain}, ${route}, ${allowed ? 0 : 429}, now()+interval '2 minutes')`;
      return allowed;
    });
    if (!accepted) throw new MuseError(429, "muse_rate_limited");
    return id;
  }
  async finish(
    id: string,
    status: number,
    rows: number,
    elapsed: number,
    code: string | null = null,
  ) {
    const count = await prisma.$executeRaw`UPDATE ai_read_access SET status=${status},
      row_count=${rows}, elapsed_ms=${Math.max(0, Math.round(elapsed))}, reason=${code},
      lease_until=now() WHERE id=${id} AND status=0 AND lease_until > now()`;
    if (count !== 1) throw new MuseError(503, "muse_audit_unavailable");
  }
  async revision(domain: string = "content") {
    if (domain === "search_terms") return "search-terms-v1";
    if (domain === "feed") return "feed-live-v1";
    if (domain === "monitoring") return "monitoring-live-v1";
    const [row] = await prisma.$queryRaw<
      Array<{ revision: bigint }>
    >`SELECT revision FROM ai_read_state WHERE id=${domain === "analytics" ? 2 : 1}`;
    if (!row) throw new MuseError(503, "muse_unavailable");
    return String(row.revision);
  }
  async page(principal: Principal, filters: string, cursor?: string): Promise<PageState> {
    const revision = await this.revision(principal.domain);
    if (!cursor)
      return {
        domain: principal.domain,
        asOf: new Date().toISOString(),
        revision,
        after: null,
        filters,
      };
    const rows = await prisma.$queryRaw<Array<{ state: PageState }>>`
      SELECT state FROM ai_read_cursors WHERE id=${cursor} AND credential_id=${`${principal.id}:${principal.binding ?? ""}`}
      AND expires_at > now()`;
    const row = rows[0];
    if (!row) throw new MuseError(410, "muse_cursor_expired");
    if (row.state.filters !== filters) throw new MuseError(400, "muse_invalid_request");
    if (row.state.revision !== revision) throw new MuseError(410, "muse_snapshot_changed");
    return row.state;
  }
  async next(principal: Principal, state: PageState) {
    const id = randomUUID();
    await prisma.$executeRaw`INSERT INTO ai_read_cursors (id, credential_id, state, expires_at)
      VALUES (${id}, ${`${principal.id}:${principal.binding ?? ""}`}, ${JSON.stringify(state)}::jsonb,
      ${new Date(Date.parse(state.asOf) + 86400000)})`;
    return id;
  }
  async check(state: PageState) {
    if ((await this.revision(state.domain)) !== state.revision)
      throw new MuseError(410, "muse_snapshot_changed");
  }
}
