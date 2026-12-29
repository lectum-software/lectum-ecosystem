import type { Request } from "express";
import type { Principal } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";
import { ContentRepository } from "../repositories/ContentRepository";
import { idSchema, pageSchema, parse, validateSince } from "../validator";

export async function listContent(req: Request, principal: Principal) {
  const query = parse(pageSchema, req.query);
  validateSince(query.updated_since);
  const filters = JSON.stringify({
    route: "content",
    limit: query.limit,
    since: query.updated_since ?? null,
    theme: query.theme ?? null,
  });
  const access = new AccessRepository();
  const state = await access.page(principal, filters, query.cursor);
  const repo = new ContentRepository();
  const entries = await repo.catalog(state, query.limit, query.updated_since, query.theme);
  const selected = entries.slice(0, query.limit);
  const items = [];
  for (const entry of selected) items.push(await repo.detail(entry.asset_id, false));
  await access.check(state);
  const next =
    entries.length > query.limit
      ? await access.next(principal, { ...state, after: selected.at(-1)!.asset_id })
      : null;
  return {
    rows: items.length,
    data: {
      items,
      page: { next_cursor: next, limit: query.limit },
      data_as_of: state.asOf,
      watermark: state.revision,
      complete: next === null,
    },
  };
}
export async function detailContent(req: Request, principal: Principal) {
  const id = parse(idSchema, req.params.id);
  parse(pageSchema.pick({}), req.query);
  const access = new AccessRepository();
  const state = await access.page(principal, JSON.stringify({ route: "content.detail", id }));
  const item = await new ContentRepository().detail(id, true);
  await access.check(state);
  return {
    rows: 1,
    signedMedia: true,
    data: { item, data_as_of: state.asOf, watermark: state.revision },
  };
}
