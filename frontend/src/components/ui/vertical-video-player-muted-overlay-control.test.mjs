import "../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { VerticalVideoPlayerMutedOverlayControl } = await import(
  "./vertical-video-player-muted-overlay-control.tsx"
);

test("mute action consumes the click before enabling audio", () => {
  const calls = [];
  const button = VerticalVideoPlayerMutedOverlayControl({
    title: "Content video",
    onClick: () => calls.push("sound"),
  });
  button.props.onClick({
    preventDefault: () => calls.push("prevent"),
    stopPropagation: () => calls.push("stop"),
  });
  assert.deepEqual(calls, ["prevent", "stop", "sound"]);
  assert.equal(button.props["data-post-card-ignore-click"], "true");
});

test("muted indicator stays independent from the disabled reels-entry controls", () => {
  const player = readFileSync(new URL("./vertical-video-player.tsx", import.meta.url), "utf8");
  assert.match(
    player,
    /usesMutedOverlayControl = !expandOnClick && mutedControlVisibility === "when-hidden"/,
  );
  assert.match(
    player,
    /usesMinimalControls \|\|\s*usesPersistentControls \|\|\s*usesMutedOverlayControl/,
  );
  assert.match(player, /!controls \|\| \(usesPersistentControls && persistentControlsHidden\)/);
  const state = readFileSync(new URL("./vertical-video-player-state.ts", import.meta.url), "utf8");
  assert.match(state, /"volumechange"/);
});

test("paused play reuses the volume control styling and consumes the event", () => {
  const calls = [];
  const props = { title: "Video", onClick: () => calls.push("play") };
  const volume = VerticalVideoPlayerMutedOverlayControl(props);
  const play = VerticalVideoPlayerMutedOverlayControl({ ...props, action: "play" });
  assert.equal(play.props.className, volume.props.className);
  assert.equal(play.props.children.props.className, volume.props.children.props.className);
  assert.equal(play.props["data-lectum-play-overlay-control"], "center");
  assert.equal(play.props["data-lectum-muted-overlay-control"], undefined);
  assert.equal(play.props["aria-label"], "Reproduzir vídeo: Video");
  play.props.onClick({
    preventDefault: () => calls.push("prevent"),
    stopPropagation: () => calls.push("stop"),
  });
  assert.deepEqual(calls, ["prevent", "stop", "play"]);
});

test("expand has a separate action, accessible hit area and the CC visible width", async () => {
  const { VerticalVideoExpandButton } = await import("./vertical-video-expand-button.tsx");
  let opened = 0;
  const button = VerticalVideoExpandButton({
    title: "Video",
    topOffset: 52,
    onClick: () => opened++,
  });
  assert.equal(button.props.style.top, 64);
  assert.match(button.props.className, /h-11 w-11/);
  assert.match(button.props.children.props.className, /w-\[18.6875px\]/);
  assert.equal(26 * (1 - 2 * 0.140625), 18.6875);
  button.props.onClick({ preventDefault() {}, stopPropagation() {} });
  assert.equal(opened, 1);
});

test("inline play is independent from caption availability and reels navigation", () => {
  const player = readFileSync(new URL("./vertical-video-player.tsx", import.meta.url), "utf8");
  assert.match(player, /usesInlineReelsControls &&\s*isPaused/);
  assert.match(player, /!playback.isLoading/);
  assert.match(player, /!playback.error/);
  assert.match(player, /!adaptivePlaybackFailed/);
  assert.match(player, /action="play"\s*onClick=\{handlePersistentPlayPause\}/);
  assert.match(player, /!showInlinePlay &&/);
  assert.match(player, /useVideoPlayerState/);
  const frame = readFileSync(
    new URL("../community/community-media-frame.tsx", import.meta.url),
    "utf8",
  );
  assert.match(frame, /onExpand=\{openReels\}/);
  assert.match(frame, /initialTime: inlineVideoRef.current\?\.currentTime \?\? 0/);
});

test("expand uses a transparent cutout with unique masks and compact caption spacing", async () => {
  const { VerticalVideoExpandButton } = await import("./vertical-video-expand-button.tsx");
  const markup = renderToStaticMarkup(
    createElement(
      "div",
      null,
      createElement(VerticalVideoExpandButton, { title: "One", onClick() {} }),
      createElement(VerticalVideoExpandButton, { title: "Two", onClick() {} }),
    ),
  );
  const masks = [...markup.matchAll(/<mask id="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(masks.length, 2);
  assert.notEqual(masks[0], masks[1]);
  assert.match(markup, /mask-type:luminance/);
  assert.match(markup, /stroke="black"/);
  assert.doesNotMatch(markup, /bg-media-foreground|text-media-background/);
  const captions = readFileSync(
    new URL("../video-captions/player-captions.tsx", import.meta.url),
    "utf8",
  );
  assert.match(captions, /hasAttribute\("data-lectum-video-expand"\) \? 0 : 8/);
  assert.match(captions, /topOverlay.bottom - bounds.top \+ topGap/);
});

test("video state observer tracks blocked playback, play, pause, end, sound and cleanup", async () => {
  const { observeVideoPlayerState } = await import("./vertical-video-player-state.ts");
  const video = Object.assign(new EventTarget(), {
    paused: true,
    ended: false,
    muted: true,
    volume: 1,
    duration: 20,
    currentTime: 0,
  });
  const snapshots = [];
  const stop = observeVideoPlayerState(video, (state) => snapshots.push(state));
  assert.equal(snapshots.at(-1).paused, true);
  video.dispatchEvent(new Event("loadedmetadata"));
  assert.equal(snapshots.at(-1).paused, true);
  video.paused = false;
  video.dispatchEvent(new Event("play"));
  assert.equal(snapshots.at(-1).paused, false);
  video.muted = false;
  video.dispatchEvent(new Event("volumechange"));
  assert.equal(snapshots.at(-1).muted, false);
  video.paused = true;
  video.dispatchEvent(new Event("pause"));
  assert.equal(snapshots.at(-1).paused, true);
  video.paused = false;
  video.ended = true;
  video.dispatchEvent(new Event("ended"));
  assert.equal(snapshots.at(-1).paused, true);
  stop();
  const count = snapshots.length;
  video.dispatchEvent(new Event("play"));
  assert.equal(snapshots.length, count);
});
