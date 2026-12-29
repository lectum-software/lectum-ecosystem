import "dotenv/config";
import prisma from "@/modules/muse-capture/database";

async function main() {
  if (process.env.MUSE_RETENTION_ENABLED !== "true") {
    console.log("Retenção Muse desativada.");
    return;
  }
  const audit = await prisma.$executeRaw`DELETE FROM ai_read_access WHERE id IN
 (SELECT id FROM ai_read_access WHERE created_at < now()-interval '90 days' LIMIT 1000)`;
  const cursors = await prisma.$executeRaw`DELETE FROM ai_read_cursors WHERE id IN
 (SELECT id FROM ai_read_cursors WHERE expires_at < now() LIMIT 1000)`;
  console.log(JSON.stringify({ audit_deleted: audit, cursors_deleted: cursors }));
}
void main()
  .catch(() => {
    console.error("Não foi possível aplicar retenção Muse.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
