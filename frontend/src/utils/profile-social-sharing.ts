export const SOCIAL_SHARING_PROFILE_PATH = "/app/profissional/perfil/configurar";
export const SOCIAL_SHARING_ANCHOR = "social-sharing";
export const normalizeInstagramUsername = (value: string) => {
  const input = value.trim();
  if (/^(?:https?:\/\/|(?:www\.)?instagram\.com\/)/i.test(input)) {
    try {
      const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        !["instagram.com", "www.instagram.com"].includes(url.hostname.toLowerCase()) ||
        parts.length !== 1 ||
        url.username ||
        url.password
      )
        return input;
      return parts[0].replace(/^@/, "").toLowerCase();
    } catch {
      return input;
    }
  }
  return input.replace(/^@/, "").toLowerCase();
};
export const instagramProfileUrl = (value: string) => {
  const username = normalizeInstagramUsername(value);
  return /^[a-z0-9_](?:[a-z0-9._]{0,28}[a-z0-9_])?$/.test(username) && !username.includes("..")
    ? `https://www.instagram.com/${username}/`
    : null;
};
export const needsSocialSharingRedirect = (
  user: {
    role?: string | null;
    social_sharing_confirmation_required?: boolean;
    need_reset?: boolean | null;
  } | null,
  path: string,
  registrationReady: boolean,
  registrationRequirement: string | null,
  managementPath = false,
) =>
  Boolean(
    user?.role === "psicologo" &&
      user.social_sharing_confirmation_required === true &&
      !user.need_reset &&
      !managementPath &&
      registrationReady &&
      !registrationRequirement &&
      ![
        SOCIAL_SHARING_PROFILE_PATH,
        "/app/professional/profile/setup",
        "/app/settings/account",
        "/app/configuracoes/conta",
      ].some((allowed) => path === allowed || path.startsWith(`${allowed}/`)),
  );
