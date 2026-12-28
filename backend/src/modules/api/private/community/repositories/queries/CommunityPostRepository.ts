import type { Prisma } from "@/external/generated/prisma/client";
import prisma from "@/infra/database/prisma";
import { HiddenProfessionalsRepository } from "@/modules/api/private/account/content-preferences/hidden-professionals";
import { canAssociateVideoAssetReferences } from "@/modules/video-assets/association-guard";
import { getPostIdsWithPsychologistReplies } from "@/utils/community-post-replies";
import { getMutedPostIds } from "@/utils/post-notification-mute";
import { withSerializableTransaction } from "@/utils/prisma-transaction";
import type {
  CommunityPostDTO,
  CommunityPostsResponse,
  ICommunityCreatePostDTO,
  ICommunityPostsDTO,
} from "../../DTOs/ICommunityDTO";
import type { CommunityPostCreationOptions } from "../interfaces/ICommunityRepository";
import {
  communitySelect,
  normalizeCommunityPostSort,
  normalizeCommunityPostSortPeriod,
  normalizePagination,
  postSelect,
  sortCommunityPostResults,
} from "../support/community-feed";
import { loadAvailableProfessionalReplies } from "../support/community-feed-media";
import { communityOpportunityWhere } from "../support/community-feed-mode";
import {
  getCommunityPostSortMetrics,
  getFollowedCommunityIds,
  getPostCurrentVotes,
  getSavedPostIds,
  getSavedReplyIds,
  selectHighlightedProfessionalReplies,
  toCommunityResponse,
} from "../support/community-ranking";
import { postSearchWhere, toPostResponse } from "../support/community-response";
import { orderContextualPosts } from "../support/contextual-feed";
import { withoutHiddenFeedProfessionals } from "../support/hidden-feed-professionals";
import { getOtherProfessionalReplyAuthors } from "../support/other-professional-replies";

import { CommunityRepositoryContext } from "./CommunityRepositoryContext";

export class CommunityPostRepository extends CommunityRepositoryContext {
  async posts(data: ICommunityPostsDTO): Promise<CommunityPostsResponse | null> {
    const pagination = normalizePagination(data.q);
    const search = data.q.search?.trim();
    const sort = normalizeCommunityPostSort(data.q.sort);
    const period = normalizeCommunityPostSortPeriod(data.q.period);
    const community = await this.repository.findFirst({
      where: {
        slug: data.p.slug,
        active: true,
        deleted: false,
      },
      select: communitySelect,
    });

    if (!community) return null;

    const hiddenProfessionalIds =
      sort === "featured" && !search
        ? data.auth?.id
          ? await new HiddenProfessionalsRepository().list(data.auth.id)
          : new Set(data.guestHiddenProfessionalIds ?? [])
        : new Set<string>();

    const where: Prisma.community_postWhereInput = {
      community_id: community.id,
      deleted: false,
      status: "publicado",
      OR: postSearchWhere(search),
      ...communityOpportunityWhere(sort),
    };

    const allItems = await prisma.community_post.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: postSelect,
    });
    const filteredItems = withoutHiddenFeedProfessionals(allItems, hiddenProfessionalIds);
    const count = filteredItems.length;
    const availableItems = await loadAvailableProfessionalReplies(filteredItems);
    const allPostIds = availableItems.map((item) => item.id);
    const sortMetricsByPostId = await getCommunityPostSortMetrics(allPostIds);
    const orderedItems = await orderContextualPosts(
      sortCommunityPostResults(availableItems, sort, period, sortMetricsByPostId),
      {
        enabled: sort === "featured" && !search,
        communitySlug: community.slug,
        hiddenProfessionalIds,
      },
    );
    const items = orderedItems.slice(pagination.skip, pagination.skip + pagination.limit);
    const highlightedRepliesByPostId = await selectHighlightedProfessionalReplies(items);
    const postIds = items.map((item) => item.id);
    const replyIds = [...highlightedRepliesByPostId.values()].map((reply) => reply.id);
    const [
      currentVotes,
      savedPostIds,
      savedReplyIds,
      followedCommunityIds,
      mutedPostIds,
      postsWithPsychologistReplies,
      otherReplyAuthors,
    ] = await Promise.all([
      getPostCurrentVotes(data.auth?.id ?? undefined, postIds),
      getSavedPostIds(data.auth?.id ?? undefined, postIds),
      getSavedReplyIds(data.auth?.id ?? undefined, replyIds),
      getFollowedCommunityIds(data.auth?.id ?? undefined, [community.id]),
      getMutedPostIds(data.auth?.id ?? undefined, postIds),
      getPostIdsWithPsychologistReplies(postIds),
      getOtherProfessionalReplyAuthors(prisma, highlightedRepliesByPostId, hiddenProfessionalIds),
    ]);

    return {
      community: {
        ...toCommunityResponse(community),
        following: followedCommunityIds.has(community.id),
      },
      data: items.map((item) =>
        toPostResponse(
          item,
          currentVotes.get(item.id) ?? null,
          savedPostIds.has(item.id),
          followedCommunityIds,
          savedReplyIds,
          sortMetricsByPostId.get(item.id),
          highlightedRepliesByPostId.get(item.id) ?? null,
          mutedPostIds.has(item.id),
          postsWithPsychologistReplies.has(item.id),
          otherReplyAuthors.get(item.id),
        ),
      ),
      page: pagination.page,
      pages: Math.ceil(count / pagination.limit),
      count,
    };
  }

  async createPost(
    data: ICommunityCreatePostDTO,
    options: CommunityPostCreationOptions = {},
  ): Promise<CommunityPostDTO | null> {
    const isPsychologist = data.auth.role === "psicologo";
    const mediaItems = data.b.mediaItems ?? [];
    const firstMediaItem = mediaItems[0];
    const status = options.status ?? "publicado";
    const post = await withSerializableTransaction(async (transaction) => {
      const community = await transaction.community.findFirst({
        where: { slug: data.p.slug, active: true, deleted: false },
        select: { id: true },
      });
      if (!community) return null;
      const author = await transaction.user.findFirst({
        where: { id: data.auth.id!, active: true, deleted: false },
        select: { id: true },
      });
      if (
        !author ||
        !(await canAssociateVideoAssetReferences(transaction, {
          ownerId: author.id,
          contextId: data.p.slug,
          purpose: "community_post",
          references: [data.b.mediaUrl, ...mediaItems.map((item) => item.mediaUrl)],
        }))
      )
        return null;

      const member = await transaction.community_member.findFirst({
        where: { community_id: community.id, user_id: data.auth.id!, deleted: false },
        select: { id: true },
      });
      if (!member) return null;

      return transaction.community_post.create({
        data: {
          community_id: community.id,
          author_id: data.auth.id!,
          title: data.b.title.trim(),
          content: data.b.content.trim(),
          media_url: firstMediaItem?.mediaUrl.trim() || data.b.mediaUrl?.trim() || null,
          media_type: firstMediaItem ? "image" : data.b.mediaType || null,
          thumbnail_url: firstMediaItem ? null : data.b.thumbnailUrl?.trim() || null,
          media_items:
            mediaItems.length > 0
              ? {
                  create: mediaItems.map((mediaItem, index) => ({
                    media_url: mediaItem.mediaUrl.trim(),
                    media_type: "image",
                    position: typeof mediaItem.position === "number" ? mediaItem.position : index,
                  })),
                }
              : undefined,
          anonymous: isPsychologist ? false : data.b.anonymous === true,
          status,
        },
        select: postSelect,
      });
    });

    return post ? toPostResponse(post) : null;
  }
}
