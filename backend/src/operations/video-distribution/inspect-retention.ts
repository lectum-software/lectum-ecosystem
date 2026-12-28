import "dotenv/config";
import prisma from "@/infra/database/prisma";
import { DistributionPerformanceRetention } from "@/modules/video-distribution/performance-retention-service";

// Intentionally read-only, even when the scheduler's flags are enabled.
async function main() {
  try {
    console.log(JSON.stringify(await new DistributionPerformanceRetention(prisma).inspectNext()));
  } catch {
    console.error("Nao foi possivel inspecionar a consolidacao; nenhuma alteracao solicitada.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
void main();
