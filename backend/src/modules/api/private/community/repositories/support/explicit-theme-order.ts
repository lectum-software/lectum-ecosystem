// Explicit choices affect ordering only. They do not hide public posts or record behavior.
export function orderByExplicitThemes<T extends { community: { id: string } }>(
  items: readonly T[],
  communityIds: readonly string[],
): T[] {
  const groups = new Map([...new Set(communityIds)].map((id) => [id, [] as T[]]));
  const remainder: T[] = [];
  for (const item of items) {
    const group = groups.get(item.community.id);
    if (group) group.push(item);
    else remainder.push(item);
  }
  const preferred: T[] = [];
  const active = [...groups.values()].filter((group) => group.length);
  for (let index = 0; active.length; index++) {
    for (let group = 0; group < active.length; ) {
      if (index < active[group].length) {
        preferred.push(active[group][index]);
        group++;
      } else active.splice(group, 1);
    }
  }
  return [...preferred, ...remainder];
}
