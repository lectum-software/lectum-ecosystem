import { processVisibilityEmails } from "./email-worker";
import { processVisibilityReturns } from "./worker";

let timer: ReturnType<typeof setInterval> | null = null;
let running: Promise<void> | null = null;
export function startVisibilityReturns() {
  if (timer || process.env.PROFILE_VISIBILITY_RETURNS_ENABLED !== "true") return;
  const tick = () => {
    if (running || process.env.PROFILE_VISIBILITY_RETURNS_ENABLED !== "true") return;
    running = processVisibilityReturns()
      .then(() => processVisibilityEmails())
      .catch(() => {
        console.error("[PROFILE_VISIBILITY] Retorno adiado para nova verificação.");
      })
      .finally(() => {
        running = null;
      });
  };
  timer = setInterval(tick, 60_000);
  timer.unref();
  tick();
}
export async function stopVisibilityReturns() {
  if (timer) clearInterval(timer);
  timer = null;
  await running;
}
