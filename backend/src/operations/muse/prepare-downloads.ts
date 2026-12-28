import "dotenv/config";
import { prepareDownloads } from "@/modules/api/private/ai-read/v1/use-cases/prepare-downloads";
import prisma from "@/modules/muse-capture/database";

async function main() {
  const ids = process.argv.slice(2);
  if (process.env.MUSE_DOWNLOAD_PREPARE_ENABLED !== "true") {
    console.log("Preparo Muse desativado.");
    return;
  }
  if (!ids.length || ids.length > 10) throw new Error("invalid_batch");
  const result = await prepareDownloads(ids);
  console.log(JSON.stringify(result));
}
void main()
  .catch(() => {
    console.error("Não foi possível concluir o lote Muse.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
