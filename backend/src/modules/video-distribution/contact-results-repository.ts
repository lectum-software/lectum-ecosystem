import type { PrismaClient } from "@/external/generated/prisma/client";
import { allowsInternalMeasurement } from "@/modules/marketing/internal-measurement";
import { pausedDurationAfter } from "@/modules/profile-visibility/policy";
import { orderProfessionalQueue } from "./queue-policy";
import { type ProfessionalResults, summarizeResults } from "./result-policy";
import { lockLearningOwners } from "./video-memory-repository";

type ResultOrigin = { first_contact_at: Date; source_contact_id: string };

function precedes(candidate: ResultOrigin, existing: ResultOrigin) {
  const difference = candidate.first_contact_at.getTime() - existing.first_contact_at.getTime();
  return (
    difference < 0 || (difference === 0 && candidate.source_contact_id < existing.source_contact_id)
  );
}

export class DistributionContactResults {
  constructor(
    private readonly db: PrismaClient,
    private readonly activationId = "global-v1",
    private readonly mayMeasure = (userId: string) => allowsInternalMeasurement(true, userId),
  ) {}

  async record(contactId: string) {
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
        });
        if (!activation) return "disabled" as const;
        // Serialize identity reconciliation and inserts across API replicas and retries.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(409, 411)`;
        const contact = await tx.contact_request.findUnique({ where: { id: contactId } });
        if (
          !contact ||
          contact.deleted ||
          !contact.distribution_confirmed ||
          contact.channel !== "whatsapp"
        )
          return "ignored" as const;
        if (contact.distribution_processed_at) return "processed" as const;
        const finish = async () => {
          await tx.contact_request.update({
            where: { id: contact.id },
            data: { distribution_processed_at: new Date() },
          });
        };
        if (contact.createdAt < activation.activated_at) {
          await finish();
          return "historical" as const;
        }

        let actorId = contact.user_id;
        const guestKey = contact.visitor_key ? `v:${contact.visitor_key}` : null;
        if (actorId) {
          const actor = await tx.user.findFirst({
            where: { id: actorId, deleted: false, active: true },
            select: { id: true },
          });
          if (!actor || !(await this.mayMeasure(actorId))) {
            await finish();
            return "not-permitted" as const;
          }
          if (guestKey) {
            await lockLearningOwners(tx, [guestKey, `u:${actorId}`]);
            await tx.distribution_visitor_claim.createMany({
              data: [{ visitor_key: guestKey, user_id: actorId }],
              skipDuplicates: true,
            });
            const claim = await tx.distribution_visitor_claim.findUniqueOrThrow({
              where: { visitor_key: guestKey },
            });
            // A shared browser cannot merge a second account into the first account.
            if (claim.user_id === actorId) {
              const accountBoundary = await tx.distribution_learning_boundary.findUnique({
                where: { visitor_key: `u:${actorId}` },
              });
              if (accountBoundary) {
                const guestBoundary = await tx.distribution_learning_boundary.findUnique({
                  where: { visitor_key: guestKey },
                });
                const resetAt =
                  guestBoundary && guestBoundary.reset_at > accountBoundary.reset_at
                    ? guestBoundary.reset_at
                    : accountBoundary.reset_at;
                await tx.distribution_learning_boundary.upsert({
                  where: { visitor_key: guestKey },
                  create: { visitor_key: guestKey, actor_user_id: actorId, reset_at: resetAt },
                  update: { actor_user_id: actorId, reset_at: resetAt },
                });
                await tx.distribution_video_memory.deleteMany({
                  where: {
                    visitor_key: guestKey,
                    AND: [
                      { OR: [{ actor_user_id: null }, { actor_user_id: actorId }] },
                      { OR: [{ last_exposure_at: null }, { last_exposure_at: { lte: resetAt } }] },
                    ],
                  },
                });
                await tx.distribution_theme_memory.deleteMany({
                  where: {
                    visitor_key: guestKey,
                    last_interest_at: { lte: resetAt },
                    OR: [{ actor_user_id: null }, { actor_user_id: actorId }],
                  },
                });
              }
              // Ownership transfer is not fresh viewing evidence. Preserve updated_at.
              await tx.distribution_theme_memory.updateMany({
                where: { visitor_key: guestKey, actor_user_id: null },
                data: { actor_user_id: actorId },
              });
              await tx.$executeRaw`
                UPDATE distribution_video_memory
                SET actor_user_id = ${actorId}
                WHERE visitor_key = ${guestKey} AND actor_user_id IS NULL
              `;
              await tx.distribution_learning_boundary.updateMany({
                where: { visitor_key: guestKey, actor_user_id: null },
                data: { actor_user_id: actorId },
              });
              const guestResults = await tx.distribution_contact_result.findMany({
                where: { activation_id: this.activationId, visitor_key: guestKey },
              });
              for (const guest of guestResults) {
                const existing = await tx.distribution_contact_result.findUnique({
                  where: {
                    activation_id_professional_id_visitor_key: {
                      activation_id: this.activationId,
                      professional_id: guest.professional_id,
                      visitor_key: `u:${actorId}`,
                    },
                  },
                });
                if (existing || guest.professional_id === actorId) {
                  // Release the unique source before transferring it, within this transaction.
                  await tx.distribution_contact_result.delete({ where: { id: guest.id } });
                  if (existing && precedes(guest, existing))
                    await tx.distribution_contact_result.update({
                      where: { id: existing.id },
                      data: {
                        first_contact_at: guest.first_contact_at,
                        source_contact_id: guest.source_contact_id,
                      },
                    });
                } else {
                  await tx.distribution_contact_result.update({
                    where: { id: guest.id },
                    data: { visitor_key: `u:${actorId}`, actor_user_id: actorId },
                  });
                }
              }
            }
          }
        } else if (guestKey) {
          const claim = await tx.distribution_visitor_claim.findUnique({
            where: { visitor_key: guestKey },
            include: { user: { select: { deleted: true, active: true } } },
          });
          if (claim) {
            if (
              claim.user.deleted ||
              !claim.user.active ||
              !(await this.mayMeasure(claim.user_id))
            ) {
              await finish();
              return "not-permitted" as const;
            }
            actorId = claim.user_id;
          }
        }
        const visitorKey = actorId ? `u:${actorId}` : guestKey;
        if (!visitorKey || actorId === contact.psychologist_id) {
          await finish();
          return "ignored" as const;
        }
        const key = {
          activation_id: this.activationId,
          professional_id: contact.psychologist_id,
          visitor_key: visitorKey,
        };
        const existing = await tx.distribution_contact_result.findUnique({
          where: { activation_id_professional_id_visitor_key: key },
        });
        const origin = { first_contact_at: contact.createdAt, source_contact_id: contact.id };
        if (!existing) {
          await tx.distribution_contact_result.create({
            data: {
              ...key,
              actor_user_id: actorId,
              ...origin,
            },
          });
        } else if (precedes(origin, existing)) {
          await tx.distribution_contact_result.update({
            where: { id: existing.id },
            data: origin,
          });
        }
        await finish();
        return existing ? ("duplicate" as const) : ("recorded" as const);
      },
      { timeout: 15_000, maxWait: 15_000 },
    );
  }

  async reconcile(limit = 100) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500)
      throw new Error("Invalid reconciliation limit");
    const activation = await this.db.distribution_activation.findUnique({
      where: { id: this.activationId },
    });
    if (!activation) return 0;
    const pending = await this.db.contact_request.findMany({
      where: {
        deleted: false,
        distribution_confirmed: true,
        distribution_processed_at: null,
        createdAt: { gte: activation.activated_at },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit,
      select: { id: true },
    });
    for (const contact of pending) await this.record(contact.id);
    return pending.length;
  }

  async queue(eligibleIds: ReadonlySet<string>) {
    return this.db.$transaction(
      async (tx) => {
        const activation = await tx.distribution_activation.findUnique({
          where: { id: this.activationId },
          include: { positions: true },
        });
        if (!activation) return null;
        const rows = await tx.distribution_contact_result.findMany({
          where: {
            activation_id: this.activationId,
            OR: [{ actor_user_id: null }, { actor: { is: { deleted: false } } }],
          },
          select: { professional_id: true, first_contact_at: true },
        });
        const instants = new Map<string, number[]>();
        for (const row of rows) {
          const list = instants.get(row.professional_id) ?? [];
          list.push(row.first_contact_at.getTime());
          instants.set(row.professional_id, list);
        }
        const results = new Map<string, ProfessionalResults>();
        for (const [id, list] of instants) results.set(id, summarizeResults(list));
        const pauses = await tx.profile_visibility_pause.findMany({
          where: { profile: { user_id: { in: [...eligibleIds] } } },
          include: { profile: { select: { user_id: true } } },
        });
        const hidden = await tx.psychologist_profile.findMany({
          where: { user_id: { in: [...eligibleIds] }, published: false },
          select: { user_id: true },
        });
        const activeIds = new Set(eligibleIds);
        for (const profile of hidden) activeIds.delete(profile.user_id);
        const positions = activation.positions.map((row) => ({
          professionalId: row.professional_id,
          initialPosition: row.position,
          enteredAt: (row.entered_at ?? activation.activated_at).getTime(),
          pausedMs: pausedDurationAfter(
            Math.max(
              (row.entered_at ?? activation.activated_at).getTime(),
              results.get(row.professional_id)?.lastRoundCompletedAt ?? 0,
            ),
            pauses.filter((pause) => pause.profile.user_id === row.professional_id),
            Date.now(),
          ),
        }));
        return {
          professionalIds: orderProfessionalQueue(positions, results, activeIds),
          results,
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
}
