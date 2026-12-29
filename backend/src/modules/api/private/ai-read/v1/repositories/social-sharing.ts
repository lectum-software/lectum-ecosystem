import { localTimestamp } from "../use-cases/analytics";

type SocialProfile = {
  social_sharing_authorized: boolean;
  instagram_collaboration_requested: boolean;
  instagram_username: string | null;
  social_sharing_confirmed_at: Date | null;
};
export function socialSharing(profile: SocialProfile | null | undefined) {
  const confirmed = profile?.social_sharing_confirmed_at ?? null;
  const authorized = confirmed ? profile!.social_sharing_authorized : null;
  const collaboration = confirmed
    ? authorized === true && profile!.instagram_collaboration_requested
    : null;
  const candidate = profile?.instagram_username ?? "";
  const username =
    collaboration === true &&
    /^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(candidate) &&
    !candidate.includes("..")
      ? candidate
      : null;
  return {
    state: authorized === null ? "not_answered" : authorized ? "authorized" : "refused",
    authorized,
    instagram_collaboration_requested: collaboration,
    instagram_username: username,
    confirmed_at: confirmed ? localTimestamp(confirmed) : null,
    source: "psychologist_profile",
    scope: "lectum_social_networks",
    instagram_ownership_verified: false,
    consent_document_version: null,
    history_available: false,
    withdrawal_effect: "future_publications_only_no_automatic_removal",
  };
}
export function reuseAuthorization(
  profile: ReturnType<typeof socialSharing>,
  asset: boolean | null,
) {
  if (profile.authorized === false || asset === false) return false;
  return profile.authorized === true ? true : null;
}
