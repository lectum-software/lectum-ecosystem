import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { DistributionProfileEntries, type VideoContactOrigin } from "./profile-entry-service";

// Keep nullable attribution from racing deletion between lookup and contact insert.
export async function retainVideoContactOrigin(
  tx: Prisma.TransactionClient,
  origin: VideoContactOrigin | null,
) {
  if (!origin) return null;
  const exposures = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM distribution_video_exposures
    WHERE id = ${origin.distribution_exposure_id} FOR KEY SHARE
  `;
  if (!exposures.length) return null;
  if (origin.distribution_profile_entry_id) {
    const entries = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM distribution_profile_entries
      WHERE id = ${origin.distribution_profile_entry_id}
        AND exposure_id = ${origin.distribution_exposure_id} FOR KEY SHARE
    `;
    if (!entries.length) return null;
  }
  return origin;
}

export async function resolveVideoContactOrigin(input: {
  userId: string | null;
  visitorId?: string;
  professionalId: string;
  confirmed: boolean;
  exposureId?: string;
  fromProfile?: boolean;
  occurredAt: Date;
}) {
  if (
    !input.confirmed ||
    process.env.VIDEO_DISTRIBUTION_EXPOSURES_ENABLED !== "true" ||
    process.env.VIDEO_DISTRIBUTION_RESULTS_ENABLED !== "true"
  )
    return null;
  try {
    return await new DistributionProfileEntries(
      prisma,
      "global-v1",
      undefined,
      () => input.occurredAt,
    ).contactOrigin(
      { userId: input.userId, visitorKey: input.visitorId ?? null, measurementAllowed: true },
      input.professionalId,
      { exposureId: input.exposureId, fromProfile: input.fromProfile },
    );
  } catch {
    // Attribution is optional; a measurement failure must not prevent contact.
    return null;
  }
}
