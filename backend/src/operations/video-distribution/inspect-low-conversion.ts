import "dotenv/config";
import prisma from "@/infra/database/prisma";
import { DistributionLowConversionMonitoring } from "@/modules/video-distribution/low-conversion-repository";

// Explicit internal inspection, with no persistence, queue changes or notifications.
async function main() {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 1 || !args[0]) throw new Error("Expected one professional ID");
    console.log(
      JSON.stringify(await new DistributionLowConversionMonitoring(prisma).read(args[0])),
    );
  } catch {
    console.error("Nao foi possivel avaliar a conversao; nenhuma alteracao solicitada.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
void main();
