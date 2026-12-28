export type ThemePreferenceInput = {
  action: "select" | "skip";
  communityIds: string[];
};

export const parseThemeSelectionInput = (value: unknown): ThemePreferenceInput | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).length !== 1 || !Array.isArray(input.communityIds)) return null;
  return parseThemePreferenceInput({
    action: input.communityIds.length ? "select" : "skip",
    communityIds: input.communityIds,
  });
};

export const parseThemeInterestInput = (value: unknown): { communityId: string } | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).length !== 1 || typeof input.communityId !== "string") return null;
  if (!input.communityId.length || input.communityId.length > 128) return null;
  return { communityId: input.communityId };
};

export const parseThemePreferenceInput = (value: unknown): ThemePreferenceInput | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => key !== "action" && key !== "communityIds")) return null;
  if (input.action !== "select" && input.action !== "skip") return null;
  if (!Array.isArray(input.communityIds) || input.communityIds.length > 500) return null;
  if (input.communityIds.some((id) => typeof id !== "string" || !id.length || id.length > 128))
    return null;
  const communityIds = [...new Set(input.communityIds as string[])];
  if (input.action === "select" ? !communityIds.length : communityIds.length !== 0) return null;
  return { action: input.action, communityIds };
};
