import { readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
// Only OFF operations. Fixed argv scripts are separately reviewed on the host.
// No secrets in this manifest, arguments, stderr, stdout or notification payload.
export function validateGuard(c, now = Date.now()) {
  if (c.version !== 1 || !c.recipient || !/^[a-zA-Z0-9_-]{1,64}$/.test(c.recipient))
    throw new Error("recipient_required");
  if (!/^[a-f0-9]{64}$/.test(c.image_id ?? "")) throw new Error("image_required");
  const deadline = Date.parse(c.deadline);
  if (!Number.isFinite(deadline) || deadline > now + 3600000) throw new Error("deadline_invalid");
  for (const k of [
    "database_off",
    "persist_off",
    "runtime_off",
    "frontend_off",
    "verify_off",
    "notify",
  ])
    if (typeof c[k] !== "string" || !c[k].startsWith("/") || /[\r\n]/.test(c[k]))
      throw new Error("adapter_invalid");
  return deadline;
}
export function executeOff(c, run) {
  const results = {};
  // Keep attempting independent OFF steps after an adapter fails; never rollback to ON.
  for (const name of ["database_off", "persist_off", "runtime_off", "frontend_off", "verify_off"])
    results[name] = run(c[name], [c.image_id]) === 0;
  const ok = Object.values(results).every(Boolean);
  results.notification =
    run(c.notify, [c.recipient, ok ? "muse_off_verified" : "muse_off_incomplete"]) === 0;
  return {
    schema_version: "1.0",
    off_verified: ok,
    notification_delivered: results.notification,
    steps: results,
  };
}
function secureAdapter(file) {
  const s = statSync(file);
  if (!s.isFile() || (s.mode & 0o022) !== 0 || (process.getuid && s.uid !== 0))
    throw new Error("unsafe_adapter");
}
export async function main(argv = process.argv.slice(2)) {
  if (argv.length !== 2 || !["--apply", "--rehearse"].includes(argv[0]))
    throw new Error("arguments_invalid");
  const c = JSON.parse(readFileSync(argv[1], "utf8"));
  const deadline = validateGuard(c);
  if (argv[0] === "--rehearse") {
    const state = { capture: false, read: false, history: false };
    const result = executeOff(c, () => (Object.values(state).some(Boolean) ? 1 : 0));
    console.log(
      JSON.stringify({
        ...result,
        off_verified: null,
        notification_delivered: null,
        simulated_off_verified: result.off_verified,
        simulated_notification_success: result.notification_delivered,
        rehearsal: true,
        remote_actions: 0,
      }),
    );
    return;
  }
  secureAdapter(argv[1]);
  for (const k of [
    "database_off",
    "persist_off",
    "runtime_off",
    "frontend_off",
    "verify_off",
    "notify",
  ])
    secureAdapter(c[k]);
  // Notification delivery must already be proven before waiting; this is not an activation path.
  const run = (file, args) =>
    spawnSync(file, args, { shell: false, encoding: "utf8", timeout: 30000, stdio: "pipe" })
      .status ?? 1;
  if (run(c.notify, [c.recipient, "muse_off_guard_armed"]) !== 0) {
    console.log(JSON.stringify(executeOff(c, run)));
    process.exitCode = 2;
    return;
  }
  while (Date.now() < deadline)
    await new Promise((r) => setTimeout(r, Math.min(1000, deadline - Date.now())));
  let result;
  for (let attempt = 0; attempt < 3; attempt++) {
    result = executeOff(c, run);
    if (result.off_verified && result.notification_delivered) break;
  }
  console.log(JSON.stringify(result));
  if (!result.off_verified || !result.notification_delivered) process.exitCode = 2;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    console.error(JSON.stringify({ code: "muse_off_guard_failed" }));
    process.exitCode = 1;
  });
