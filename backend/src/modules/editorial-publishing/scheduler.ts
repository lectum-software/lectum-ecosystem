import prisma from "@/infra/database/prisma";
import { notifyNewCommunityPost } from "@/main/notification/domain-events";
import { bridgeEnabled } from "./bridge-client";
import { EditorialSheetSync } from "./bridge-sync";
import { isEditorialPublishingEnabled } from "./policy";
import { EditorialRepository } from "./repository";

const repository = new EditorialRepository(prisma);
const sheets = new EditorialSheetSync(prisma);
let timer: ReturnType<typeof setInterval> | undefined;
let running: Promise<void> | undefined;
let nextSync = 0;
const tick = () => {
  if (running || (!isEditorialPublishingEnabled() && !bridgeEnabled())) return;
  running = (async () => {
    if (bridgeEnabled() && Date.now() >= nextSync) {
      await sheets.sync();
      nextSync = Date.now() + 300000;
    }
    if (!isEditorialPublishingEnabled()) return;
    const posts = await repository.publishDue(
      new Date(),
      25,
      bridgeEnabled() ? (item) => sheets.confirm(item) : undefined,
    );
    for (const post of posts) {
      try {
        await notifyNewCommunityPost(post);
      } catch {
        console.error("[EDITORIAL] Publicação concluída, notificação indisponível.");
      }
    }
    if (bridgeEnabled() && posts.length) await sheets.report();
  })()
    .catch(() => {
      console.error(
        "[EDITORIAL] Integração indisponível; publicação não confirmada deve aguardar revisão.",
      );
    })
    .finally(() => {
      running = undefined;
    });
};
export const startEditorialScheduler = () => {
  if (timer || (!isEditorialPublishingEnabled() && !bridgeEnabled())) return;
  timer = setInterval(tick, 30000);
  tick();
};
export const stopEditorialScheduler = async () => {
  if (timer) clearInterval(timer);
  timer = undefined;
  await running;
};
