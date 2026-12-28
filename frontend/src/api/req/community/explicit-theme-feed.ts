import axios from "axios";
import { getApiErrorStatus } from "@/api/errors";
import { callEndpoint } from "@/api/generator";
import type { CommunityFeedQuery, CommunityFeedResponse } from "@/api/generator/types/community";
import { handleReq } from "@/api/handle";
import { readGuestContentExclusions } from "@/components/content-preferences/guest-content-exclusions";
import { getToken } from "@/hooks/cookies/token";

export async function explicitThemeFeed(
  query: CommunityFeedQuery,
  communityIds: readonly string[],
) {
  const token = getToken();
  const exclusions = token ? null : readGuestContentExclusions();
  const assertOwner = () => {
    if (getToken() !== token) throw new Error("Context changed");
  };
  const transforms = axios.defaults.transformRequest;
  try {
    const response = await handleReq<CommunityFeedResponse>({
      ...callEndpoint({
        route: "/api/private/community/feed/preferences",
        query,
        method: "POST",
        // Explicit selections stay out of URLs; signed-in choices come from the server.
        body: {
          themeCommunityIds: token ? [] : [...communityIds],
          ...(exclusions?.hiddenCommunityIds.length
            ? { hiddenCommunityIds: exclusions.hiddenCommunityIds }
            : {}),
          ...(exclusions?.hiddenProfessionalIds.length
            ? { hiddenProfessionalIds: exclusions.hiddenProfessionalIds }
            : {}),
        },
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
