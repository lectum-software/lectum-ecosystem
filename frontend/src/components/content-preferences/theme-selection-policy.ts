export type ThemeCommunity = { id: string; name: string; slug: string };

export type ThemeSelection = {
  communityIds: string[];
  destination: string;
};

// Only resolve destinations from the current catalog, never from a submitted URL.
export const resolveThemeSelection = (
  ids: readonly string[],
  communities: readonly ThemeCommunity[],
): ThemeSelection | null => {
  const selected = [...new Set(ids)];
  if (!selected.length) return null;
  const catalog = new Map(communities.map((community) => [community.id, community]));
  const choices = selected.map((id) => catalog.get(id));
  if (choices.some((choice) => !choice?.slug)) return null;
  return {
    communityIds: selected,
    destination:
      choices.length === 1 && choices[0]
        ? `/comunidades/${encodeURIComponent(choices[0].slug)}`
        : "/",
  };
};
