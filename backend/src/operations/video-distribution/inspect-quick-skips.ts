import "dotenv/config";
import prisma from "@/infra/database/prisma";
import { DistributionQuickSkipMonitoring } from "@/modules/video-distribution/quick-skip-repository";

async function main() {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 1 || !args[0]) throw new Error("Expected one professional ID");
    console.log(JSON.stringify(await new DistributionQuickSkipMonitoring(prisma).read(args[0])));
  } catch {
    console.error("Nao foi possivel avaliar as passagens; nenhuma alteracao solicitada.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
void main();
