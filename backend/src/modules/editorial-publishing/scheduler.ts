import prisma from "@/infra/database/prisma";
import { notifyNewCommunityPost } from "@/main/notification/domain-events";
import { isEditorialPublishingEnabled } from "./policy";
import { EditorialRepository } from "./repository";

const repository = new EditorialRepository(prisma);
let timer: ReturnType<typeof setInterval> | undefined;
let running: Promise<void> | undefined;
const tick = () => {
  if (running || !isEditorialPublishingEnabled()) return;
  running = (async () => {
    const posts = await repository.publishDue();
    for (const post of posts) {
      try {
        await notifyNewCommunityPost(post);
      } catch {
        console.error("[EDITORIAL] Publicação concluída, notificação indisponível.");
      }
    }
  })()
    .catch(() => {
      console.error("[EDITORIAL] Falha ao processar agendamentos.");
    })
    .finally(() => {
      running = undefined;
    });
};
export const startEditorialScheduler = () => {
  if (timer || !isEditorialPublishingEnabled()) return;
  timer = setInterval(tick, 30000);
  tick();
};
export const stopEditorialScheduler = async () => {
  if (timer) clearInterval(timer);
  timer = undefined;
  await running;
};
