import assert from "node:assert/strict";
import test from "node:test";
import {
  canShowNavigationPrompt,
  registerNavigationPromptGuard,
} from "../onboarding/navigation-prompt-timing.ts";
import { claimThemeQuestion, themeQuestionWasShown } from "./contextual-theme-question-session.ts";

test("planning does not consume the question; claiming is isolated and survives reload", async () => {
  const data = new Map();
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  };
  try {
    assert.equal(themeQuestionWasShown("first"), false);
    assert.equal(themeQuestionWasShown("first"), false);
    assert.equal(data.size, 0);
    assert.equal(claimThemeQuestion("first"), true);
    assert.equal(claimThemeQuestion("first"), false);
    assert.equal(themeQuestionWasShown("second"), false);
    const reloaded = await import("./contextual-theme-question-session.ts?reload");
    assert.equal(reloaded.themeQuestionWasShown("first"), true);
    assert.equal(reloaded.claimThemeQuestion("first"), false);
  } finally {
    delete globalThis.window;
  }
});

test("unavailable session storage does not repeatedly prompt", () => {
  globalThis.window = {
    get sessionStorage() {
      throw Error("denied");
    },
  };
  try {
    assert.equal(themeQuestionWasShown("blocked"), true);
    assert.equal(claimThemeQuestion("blocked"), false);
  } finally {
    delete globalThis.window;
  }
});

test("navigation guards compose and restore existing behavior on unmount", () => {
  assert.equal(canShowNavigationPrompt(), true);
  const first = registerNavigationPromptGuard(() => true);
  const second = registerNavigationPromptGuard(() => false);
  try {
    assert.equal(canShowNavigationPrompt(), false);
    second();
    assert.equal(canShowNavigationPrompt(), true);
  } finally {
    first();
    second();
  }
  assert.equal(canShowNavigationPrompt(), true);
});
