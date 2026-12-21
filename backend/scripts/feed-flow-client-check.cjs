const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");

async function checkFrontendFeedFlow(input) {
  // Optional cross-application gate; ordinary backend tests do not require frontend dependencies.
  const child = spawn(
    process.execPath,
    [path.resolve("../frontend/scripts/feed-flow-http-check.mjs")],
    { stdio: ["pipe", "pipe", "pipe"], windowsHide: true },
  );
  let diagnostics = "";
  child.stdout.on("data", (data) => {
    diagnostics += String(data).slice(0, 1000);
  });
  child.stderr.on("data", () => {});
  const timeout = setTimeout(() => child.kill(), 30_000);
  try {
    const completed = new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("close", resolve);
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify(input));
    assert.equal(await completed, 0, "Frontend real HTTP contract check failed");
    assert.match(diagnostics, /Frontend real:/);
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { checkFrontendFeedFlow };
