import { createSignedVideoDownload, getVideoStreamConfig } from "@/infra/video-stream";
import prisma from "@/modules/muse-capture/database";
import { readCaptions } from "@/modules/video-assets/captions/service";
import { VideoAssetRepository } from "@/modules/video-assets/repository";
import type { PageState } from "../DTOs";
import { MuseError } from "../DTOs";
import { localTimestamp } from "../use-cases/analytics";
import { reuseAuthorization, socialSharing } from "./social-sharing";

export const contentPermitted = (eligible: boolean, reuse: boolean | null) =>
  eligible && reuse !== false;
export class ContentRepository {
  async catalog(state: PageState, limit: number, since?: string, theme?: string) {
    return prisma.$queryRaw<Array<{ asset_id: string; eligible: boolean; changed_at: Date }>>`
   SELECT c.asset_id,c.eligible,c.changed_at FROM ai_content_catalog c
   WHERE (${state.after}::text IS NULL OR c.asset_id > ${state.after})
   AND (${since ?? null}::timestamptz IS NULL OR c.changed_at >= ${since ?? null}::timestamptz)
   AND (${theme ?? null}::text IS NULL OR NOT c.eligible OR EXISTS (
     SELECT 1 FROM video_assets a WHERE a.id=c.asset_id AND (
       a.context_id=${theme ?? null} OR a.context_id IN
       (SELECT p.id FROM community_posts p JOIN communities co ON co.id=p.community_id WHERE co.slug=${theme ?? null})
     )))
   ORDER BY c.asset_id LIMIT ${limit + 1}`;
  }
  async entry(id: string) {
    return prisma.ai_content_catalog.findUnique({ where: { asset_id: id } });
  }
  async detail(id: string, full: boolean) {
    const catalog = await this.entry(id);
    if (!catalog) throw new MuseError(404, "muse_not_found");
    const asset = await prisma.video_asset.findUnique({
      where: { id },
      select: {
        id: true,
        owner_id: true,
        provider_uid: true,
        provider: true,
        purpose: true,
        context_id: true,
        deleted: true,
        status: true,
        duration_seconds: true,
        width: true,
        height: true,
        owner: {
          select: {
            active: true,
            deleted: true,
            role: true,
            name: true,
            psychologist_profile: {
              select: {
                published: true,
                deleted: true,
                professional_first_name: true,
                professional_last_name: true,
                crp: true,
                social_sharing_authorized: true,
                instagram_collaboration_requested: true,
                instagram_username: true,
                social_sharing_confirmed_at: true,
              },
            },
          },
        },
      },
    });
    // Compatibility boundary for the separate reuse-authorization task: absent stays unknown.
    const [authorization] = await prisma.$queryRaw<Array<{ reuse: boolean | null }>>`
   SELECT CASE WHEN jsonb_typeof(to_jsonb(a)->'reuse_authorization')='boolean'
   THEN (to_jsonb(a)->>'reuse_authorization')::boolean ELSE NULL END AS reuse
   FROM video_assets a WHERE id=${id}`;
    const sharing = socialSharing(asset?.owner.psychologist_profile);
    const reuse = reuseAuthorization(sharing, authorization?.reuse ?? null);
    const tombstone = {
      video_code: id,
      unavailable: true,
      updated_at: catalog.changed_at.toISOString(),
      reuse_authorization: reuse,
      reason: "not_eligible",
    };
    const profile = asset?.owner.psychologist_profile;
    if (
      !asset ||
      !catalog.eligible ||
      asset.deleted ||
      asset.status !== "ready" ||
      !asset.owner.active ||
      asset.owner.deleted ||
      asset.owner.role !== "psicologo" ||
      !profile?.published ||
      profile.deleted
    )
      return tombstone;
    const source = await prisma.video_asset.findUnique({ where: { id } });
    if (!source || !(await new VideoAssetRepository().isPlaybackAuthorized(source, null)))
      return tombstone;
    if (!contentPermitted(true, reuse))
      return {
        ...tombstone,
        social_sharing: sharing,
        reason: sharing.authorized === false ? "social_sharing_refused" : "video_reuse_refused",
      };
    const reference = `/api/private/video-assets/${id}/playback`;
    const post =
      asset.purpose === "community_post"
        ? await prisma.community_post.findFirst({
            where: {
              author_id: asset.owner_id,
              deleted: false,
              status: "publicado",
              OR: [
                { media_url: reference, media_type: "video" },
                {
                  media_items: {
                    some: { deleted: false, media_type: "video", media_url: reference },
                  },
                },
              ],
            },
            select: { id: true, title: true, community: { select: { id: true, slug: true } } },
          })
        : asset.purpose === "community_reply"
          ? (
              await prisma.post_reply.findFirst({
                where: {
                  author_id: asset.owner_id,
                  deleted: false,
                  media_url: reference,
                  media_type: "video",
                },
                select: {
                  post: {
                    select: {
                      id: true,
                      title: true,
                      community: { select: { id: true, slug: true } },
                    },
                  },
                },
              })
            )?.post
          : null;
    const [publication] = await prisma.$queryRaw<Array<{ at: Date | null }>>`
      SELECT min(occurred_at) AS at FROM muse_history_events WHERE entity_id=${id} AND kind='video_published'`;
    const base = {
      video_code: id,
      psychologist_code: asset.owner_id,
      public_name:
        [profile.professional_first_name, profile.professional_last_name]
          .filter(Boolean)
          .join(" ") || asset.owner.name,
      public_crp: profile.crp,
      instagram: sharing.instagram_username,
      social_sharing: sharing,
      community_code: post?.community.id ?? null,
      theme: post?.community.slug ?? null,
      title: post?.title ?? null,
      title_visibility: post?.title ? "public" : "unavailable",
      published_at: publication?.at ? localTimestamp(publication.at) : null,
      published_at_reason: publication?.at ? null : "no_authoritative_transition_recorded",
      published_at_definition:
        "first_recorded_public_eligibility_transition_not_necessarily_first_ever",
      duration_seconds: asset.duration_seconds,
      width: asset.width,
      height: asset.height,
      status: "published",
      updated_at: catalog.changed_at.toISOString(),
      reuse_authorization: reuse,
      publication_requires_owner_approval: true,
      metrics: null,
      metrics_coverage: "not_available_without_verified_exposure_link",
    };
    if (!full) return base;
    const caption = await readCaptions(id);
    return {
      ...base,
      transcript: caption
        ? {
            state: "ready",
            revision: caption.revision,
            reviewed: caption.reviewed,
            cue_count: caption.cues.length,
            total_cues: caption.cues.length,
            complete: true,
            cues: caption.cues.map((c) => ({
              start_seconds: c.start,
              end_seconds: c.end,
              text: c.text,
            })),
          }
        : { state: "unavailable", cue_count: null, total_cues: null, complete: false, cues: null },
      download: await this.download(asset),
    };
  }
  async download(asset: { id: string; provider_uid: string; provider: string }) {
    const state = await prisma.ai_content_downloads.findUnique({ where: { asset_id: asset.id } });
    const missing = (reason: string) => ({
      state: "unavailable",
      download_url: null,
      expires_at: null,
      original: null,
      reason,
    });
    if (state?.state !== "ready" || state.provider_uid !== asset.provider_uid)
      return missing(state?.reason ?? "original_readiness_not_observed");
    if (!state.observed_at || state.observed_at.getTime() < Date.now() - 86400000)
      return missing("readiness_observation_stale");
    const config = getVideoStreamConfig();
    if (!config || asset.provider !== "cloudflare_stream") return missing("signing_unavailable");
    const signed = createSignedVideoDownload(
      { ...config, playbackTtlSeconds: 1800 },
      asset.provider_uid,
      { original: true, fileName: `lectum-${asset.id}.mp4` },
    );
    return {
      state: "ready",
      download_url: signed.downloadUrl,
      expires_at: signed.expiresAt.toISOString(),
      original: true,
      reason: null,
    };
  }
}
