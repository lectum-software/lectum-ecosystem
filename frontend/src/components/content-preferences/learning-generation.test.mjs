import "../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { learningOwner, publishLearningReset, readLearningGeneration, subscribeLearningGeneration } =
  await import("./learning-generation.ts");
const { saveContentVideoHistory, readContentVideoHistory } = await import(
  "../community/content-video-history.ts"
);

test("owner-scoped generation invalidates old reels without erasing explicit choices or identities", () => {
  const previous = globalThis.window;
  const values = new Map([
    ["lectum:analytics:visitor-id", "visitor-existing"],
    ["explicit-choice", "keep"],
  ]);
  const target = new EventTarget();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  globalThis.window = {
    localStorage: storage,
    location: { pathname: "/", search: "" },
    history: {
      state: { __NA: true },
      replaceState(value) {
        this.state = value;
      },
    },
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  };
  let changed = 0;
  const unsubscribe = subscribeLearningGeneration(() => changed++);
  try {
    assert.equal(learningOwner(null), "v:visitor-existing");
    const request = { initial: { postId: "post" }, initialTime: 12, watchedVideoKeys: ["seen"] };
    saveContentVideoHistory(request, "feed", "a");
    assert.deepEqual(readContentVideoHistory("feed", "a"), request);
    const value = publishLearningReset("u:a");
    assert.equal(readLearningGeneration("u:a"), value);
    assert.equal(readLearningGeneration("u:b"), "initial");
    assert.equal(readContentVideoHistory("feed", "a"), null);
    assert.equal(window.history.state.__NA, true);
    assert.equal(values.get("explicit-choice"), "keep");
    assert.equal(learningOwner(null), "v:visitor-existing");
    assert.equal(changed, 1);
    storage.setItem = () => {
      throw Error("quota");
    };
    const fallback = publishLearningReset("u:a");
    assert.notEqual(fallback, value);
    assert.equal(readLearningGeneration("u:a"), fallback);
    values.set("lectum:learning-generation:u:a", value);
    const event = new Event("storage");
    Object.defineProperty(event, "key", { value: "lectum:learning-generation:u:a" });
    window.dispatchEvent(event);
    assert.equal(readLearningGeneration("u:a"), value);
    saveContentVideoHistory(request, "feed", "a");
    assert.deepEqual(readContentVideoHistory("feed", "a"), request);
  } finally {
    unsubscribe();
    globalThis.window = previous;
  }
});
