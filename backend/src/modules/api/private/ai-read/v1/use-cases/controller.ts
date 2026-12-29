import type { Request, RequestHandler, Response } from "express";
import { send } from "@/helpers/return";
import { recordMuseSignal } from "@/modules/video-measurement/operational-signals";
import { authenticate, requireDomain } from "../auth";
import { type Domain, MuseError, type MuseResult, type Principal, SCHEMA_VERSION } from "../DTOs";
import { AccessRepository } from "../repositories/AccessRepository";

type Operation = (req: Request, principal: Principal) => Promise<MuseResult>;
export function endpoint(
  route: string,
  domain: Domain | null,
  operation: Operation,
): RequestHandler {
  return async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Muse-RateLimit-Minute", "30");
    res.setHeader("X-Muse-RateLimit-Day", "1000");
    res.setHeader("X-Muse-Concurrency-Limit", "2");
    const started = performance.now();
    const audit = new AccessRepository();
    let id: string | undefined;
    try {
      const principal = authenticate(req.headers.authorization);
      id = await audit.begin(principal, route);
      if (req.method !== "GET") throw new MuseError(405, "muse_method_not_allowed");
      if (domain) requireDomain(principal, domain);
      const result = await operation(req, principal);
      // Recheck current credential configuration before releasing any data.
      if (authenticate(req.headers.authorization).id !== principal.id)
        throw new MuseError(401, "muse_unauthorized");
      await audit.finish(id, 200, result.rows, performance.now() - started);
      send(res, {
        success: true,
        status: 200,
        schema_version: SCHEMA_VERSION,
        allowSignedMediaUrls: result.signedMedia === true,
        data: result.data,
      });
    } catch (cause) {
      let failure = cause instanceof MuseError ? cause : new MuseError(503, "muse_unavailable");
      if (!id && failure.status === 401) {
        try {
          await audit.reject(route, 401, failure.code);
        } catch {
          failure = new MuseError(503, "muse_audit_unavailable");
        }
      }
      if (id) {
        try {
          await audit.finish(id, failure.status, 0, performance.now() - started, failure.code);
        } catch {
          failure = new MuseError(503, "muse_audit_unavailable");
        }
      }
      if ([422, 429, 503].includes(failure.status))
        recordMuseSignal(`http_${failure.status as 422 | 429 | 503}`);
      if (failure.status === 429) res.setHeader("Retry-After", "60");
      if (failure.status === 405) res.setHeader("Allow", "GET");
      send(res, {
        success: false,
        status: failure.status,
        schema_version: SCHEMA_VERSION,
        code: failure.code,
        message: "Não foi possível concluir a consulta da integração.",
      });
    }
  };
}
