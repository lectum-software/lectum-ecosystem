import axios from "axios";
import { getApiErrorStatus } from "@/api/errors";
import { callEndpoint } from "@/api/generator";
import type { CommunityPostsQuery, CommunityPostsResponse } from "@/api/generator/types/community";
import { handleReq } from "@/api/handle";
import { readGuestContentExclusions } from "@/components/content-preferences/guest-content-exclusions";
import { getToken } from "@/hooks/cookies/token";

export async function explicitCommunityPosts(slug: string, query: CommunityPostsQuery) {
  const token = getToken();
  if (token || query.search?.trim() || (query.sort && query.sort !== "featured")) return null;
  const ids = readGuestContentExclusions().hiddenProfessionalIds;
  if (!ids.length) return null;
  const assertOwner = () => {
    if (getToken() !== token) throw new Error("Context changed");
  };
  const transforms = axios.defaults.transformRequest;
  try {
    const response = await handleReq<CommunityPostsResponse>({
      ...callEndpoint({
        route: "/api/private/community/:slug/posts/preferences",
        params: { slug },
        query,
        method: "POST",
        body: { hiddenProfessionalIds: ids },
      }),
      config: {
        transformRequest: [
          ...(Array.isArray(transforms) ? transforms : transforms ? [transforms] : []),
          (data: unknown) => {
            assertOwner();
            return data;
          },
        ],
      },
      hideError: true,
      signOutOnUnauthorized: false,
    });
    assertOwner();
    return response;
  } catch (error) {
    assertOwner();
    if ([404, 405].includes(getApiErrorStatus(error) ?? 0)) return null;
    throw error;
  }
}
