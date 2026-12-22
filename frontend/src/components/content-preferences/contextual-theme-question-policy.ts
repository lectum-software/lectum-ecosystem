export type ThemeQuestionLimits = Readonly<{
  maxPerSession: number;
  firstBatch: number;
  contentGap: number;
}>;

export const DEFAULT_THEME_QUESTION_LIMITS: ThemeQuestionLimits = Object.freeze({
  maxPerSession: 1,
  firstBatch: 3,
  contentGap: 5,
});

export type ThemeQuestionContent = Readonly<{
  id: string;
  communityId: string | null;
  batchNumber: number;
}>;

type Input = {
  surface: "home" | "community";
  contents: readonly ThemeQuestionContent[];
  // Positions are counts of content items before each carousel/tip, not DOM indices.
  otherPromptPositions: readonly number[];
  shownThisSession: number;
  hiddenCommunityIds: ReadonlySet<string>;
  selectedCommunityIds: ReadonlySet<string>;
  deferredCommunityIds: ReadonlySet<string>;
};

const count = (value: number) => Number.isSafeInteger(value) && value >= 0;

/** Planning does not consume the session allowance or record a preference.
 * The caller must recheck at display time and arbitrate other prompts.
 */
export function planContextualThemeQuestion(
  input: Input,
  limits: ThemeQuestionLimits = DEFAULT_THEME_QUESTION_LIMITS,
): { afterContentId: string; communityId: string; contentPosition: number } | null {
  if (
    input.surface !== "home" ||
    !count(input.shownThisSession) ||
    !count(limits.maxPerSession) ||
    !count(limits.firstBatch) ||
    limits.firstBatch < 1 ||
    !count(limits.contentGap) ||
    input.shownThisSession >= limits.maxPerSession ||
    input.otherPromptPositions.some((position) => !count(position)) ||
    input.contents.some(
      (content) =>
        !content.id ||
        (content.communityId !== null && !content.communityId) ||
        !count(content.batchNumber) ||
        content.batchNumber < 1,
    ) ||
    new Set(input.contents.map((content) => content.id)).size !== input.contents.length
  )
    return null;

  for (const [index, content] of input.contents.entries()) {
    if (
      content.communityId === null ||
      content.batchNumber < limits.firstBatch ||
      input.hiddenCommunityIds.has(content.communityId) ||
      input.selectedCommunityIds.has(content.communityId) ||
      input.deferredCommunityIds.has(content.communityId)
    )
      continue;
    const contentPosition = index + 1;
    if (
      input.otherPromptPositions.some(
        (position) => Math.abs(position - contentPosition) < limits.contentGap,
      )
    )
      continue;
    return { afterContentId: content.id, communityId: content.communityId, contentPosition };
  }
  return null;
}
