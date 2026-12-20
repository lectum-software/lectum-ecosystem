import assert from "node:assert/strict";
import test from "node:test";
import { createPlaybackOwnership } from "./distribution-playback-ownership.ts";

test("reels closes and resumes the inline player without simultaneous observers", () => {
  const events = [];
  const ownership = createPlaybackOwnership((target) => {
    events.push(`start:${target}`);
    return () => events.push(`stop:${target}`);
  });
  const inline = ownership.attach("inline");
  const reels = ownership.attach("reels");
  reels();
  reels();
  inline();
  assert.deepEqual(events, [
    "start:inline",
    "stop:inline",
    "start:reels",
    "stop:reels",
    "start:inline",
    "stop:inline",
  ]);
});

test("old inline cleanup does not detach reels and disposal never revives it", () => {
  const events = [];
  const ownership = createPlaybackOwnership((target) => {
    events.push(`start:${target}`);
    return () => events.push(`stop:${target}`);
  });
  const inline = ownership.attach("inline");
  const reels = ownership.attach("reels");
  inline();
  assert.equal(events.at(-1), "start:reels");
  ownership.dispose();
  reels();
  ownership.attach("later")();
  ownership.dispose();
  assert.deepEqual(events, ["start:inline", "stop:inline", "start:reels", "stop:reels"]);
});
