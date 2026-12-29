import type { Request, Response } from "express";
import { z } from "zod";
import { send } from "@/helpers/return";
import prisma from "@/infra/database/prisma";
import { smokeAuthorized } from "@/modules/muse-capture/lifecycle-policy";
import { captureEnabled } from "@/modules/muse-capture/policy";
import { issueContactTicket } from "@/modules/muse-capture/tickets";

const schema = z
  .object({
    visitor_id: z.string().min(8).max(120),
    session_id: z.string().min(8).max(128),
    measurement_allowed: z.literal(true),
    guest_token: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
export async function museIntent(req: Request, res: Response) {
  res.setHeader("Cache-Control", "no-store");
  if (!captureEnabled())
    return send(res, { status: 404, success: false, code: "muse_capture_unavailable" });
  try {
    const b = schema.parse(req.body);
    const professionalId = z
      .string()
      .regex(/^[a-zA-Z0-9_-]{8,128}$/)
      .parse(req.params.id);
    const smokeHeader = req.get("x-muse-smoke");
    const smoke = smokeAuthorized(smokeHeader);
    if (smokeHeader && !smoke)
      return send(res, { status: 403, success: false, code: "muse_capture_unavailable" });
    const result = await prisma.$transaction(
      async (tx) => {
        const profile = await tx.user.findFirst({
          where: {
            id: professionalId,
            role: "psicologo",
            active: true,
            deleted: false,
            psychologist_profile: { is: { published: true, deleted: false } },
          },
          select: { id: true },
        });
        if (!profile || req.auth?.id === professionalId) return null;
        return issueContactTicket(
          tx,
          {
            actorId: req.auth?.id ?? null,
            guestToken: b.guest_token,
            visitorId: b.visitor_id,
            sessionId: b.session_id,
            professionalId,
          },
          smoke,
        );
      },
      { maxWait: 1000, timeout: 5000 },
    );
    return send(res, {
      status: result ? 200 : 403,
      success: !!result,
      ...(result ? { data: result } : { code: "muse_capture_unavailable" }),
    });
  } catch {
    return send(res, { status: 400, success: false, code: "muse_capture_unavailable" });
  }
}
