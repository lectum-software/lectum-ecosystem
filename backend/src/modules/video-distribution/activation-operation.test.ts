import assert from "node:assert/strict";
import test from "node:test";
import { parseActivationCommand } from "./activation-operation";

test("activation defaults to read only and requires explicit identity and expected count", () => {
  assert.deepEqual(parseActivationCommand([]), { apply: false });
  assert.deepEqual(
    parseActivationCommand(["--apply", "--confirm=global-v1", "--expected-count", "12"]),
    { apply: true, expectedCount: 12 },
  );
  for (const args of [
    ["--apply"],
    ["--apply", "--confirm=other", "--expected-count", "12"],
    ["--apply", "--confirm=global-v1", "--expected-count", "0"],
    ["--apply", "--confirm=global-v1", "--expected-count", "1.5"],
    ["--apply", "--confirm=global-v1", "--expected-count", "9007199254740992"],
    ["--reset"],
    ["--apply", "--confirm=global-v1", "--expected-count", "12", "--reset"],
  ])
    assert.throws(() => parseActivationCommand(args));
});
