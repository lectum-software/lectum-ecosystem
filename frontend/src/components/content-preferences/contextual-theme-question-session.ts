const prefix = "lectum:theme-question:v1:";
const shown = new Set<string>();

export function themeQuestionWasShown(owner: string) {
  if (!owner || shown.has(owner)) return true;
  try {
    return window.sessionStorage.getItem(prefix + owner) !== null;
  } catch {
    // Without persistence, a reload could repeatedly ask the same question.
    return true;
  }
}

export function claimThemeQuestion(owner: string) {
  if (themeQuestionWasShown(owner)) return false;
  try {
    window.sessionStorage.setItem(prefix + owner, "1");
  } catch {
    return false;
  }
  shown.add(owner);
  return true;
}
