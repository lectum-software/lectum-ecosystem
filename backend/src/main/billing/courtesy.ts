import { courtesyNoticesEnabled } from "@/modules/billing/courtesy-notice-policy";
import { runCourtesyNotices } from "@/modules/billing/courtesy-notices";
import { toSafeErrorLog } from "@/utils/safe-error-log";

let timer: ReturnType<typeof setInterval> | null = null;
let initial: ReturnType<typeof setTimeout> | null = null;
let running = false;
async function run() {
  if (running || !courtesyNoticesEnabled()) return;
  running = true;
  try {
    await runCourtesyNotices();
  } catch (error) {
    console.error("[COURTESY NOTICE]", toSafeErrorLog(error, "CourtesyNoticeSchedulerError"));
  } finally {
    running = false;
  }
}
export function startCourtesyNoticeScheduler() {
  if (timer || !courtesyNoticesEnabled()) return;
  initial = setTimeout(() => void run(), 60_000);
  timer = setInterval(() => void run(), 60 * 60_000);
}
export function stopCourtesyNoticeScheduler() {
  if (timer) clearInterval(timer);
  if (initial) clearTimeout(initial);
  timer = null;
  initial = null;
}
