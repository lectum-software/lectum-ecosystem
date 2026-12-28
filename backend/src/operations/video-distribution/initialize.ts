import "dotenv/config";
import prisma from "@/infra/database/prisma";
import {
  parseActivationCommand,
  runActivationOperation,
} from "@/modules/video-distribution/activation-operation";

async function main() {
  try {
    const command = parseActivationCommand(process.argv.slice(2));
    console.log(JSON.stringify(await runActivationOperation(prisma, command)));
  } catch {
    console.error(
      "Operacao nao concluida. Confira argumentos, inventario e gates; nao reinicie o marco existente.",
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
void main();
