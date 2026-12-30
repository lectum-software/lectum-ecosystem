import type { Prisma } from "@/external/generated/prisma/client";
import { videoAssetIdFromReference } from "@/infra/video-stream/reference";
import { publicFileKeyFromUrl } from "@/utils/public-origin";
import {
  activeFreeSubscriptionWhere,
  verifiedProfessionalProfileWhere,
} from "@/utils/subscription-entitlement";

export async function mayReactivate(tx: Prisma.TransactionClient, profileId: string) {
  const p = await tx.psychologist_profile.findFirst({
    where: {
      id: profileId,
      deleted: false,
      published: false,
      user: { active: true, deleted: false, account_status: "active", role: "psicologo" },
      OR: [
        verifiedProfessionalProfileWhere(),
        { subscriptions: { some: activeFreeSubscriptionWhere() } },
      ],
    },
    include: {
      user: {
        include: {
          psychologist_specialties: {
            where: { deleted: false, specialty: { deleted: false, active: true } },
          },
          psychologist_services: {
            where: { deleted: false, service: { deleted: false, active: true } },
          },
          psychologist_approaches: {
            where: { deleted: false, approach: { deleted: false, active: true } },
          },
        },
      },
    },
  });
  if (
    !p ||
    p.editing_draft ||
    p.crp_status === "rejeitado" ||
    !p.user.name ||
    !p.cpf ||
    !p.crp ||
    !p.birthdate ||
    !p.gender ||
    !p.modality ||
    !p.professional_address_city ||
    !p.professional_address_state ||
    !Array.isArray(p.target_audience) ||
    !p.target_audience.length ||
    !p.user.psychologist_specialties.length ||
    !p.user.psychologist_services.length ||
    !p.user.psychologist_approaches.length ||
    !p.video_url
  )
    return false;
  const assetId = videoAssetIdFromReference(p.video_url);
  if (!assetId) return Boolean(publicFileKeyFromUrl(p.video_url, ["psychologist/video/"]));
  return Boolean(
    await tx.video_asset.findFirst({
      where: {
        id: assetId,
        owner_id: p.user_id,
        context_id: p.id,
        purpose: "profile_presentation",
        status: "ready",
        deleted: false,
      },
    }),
  );
}
