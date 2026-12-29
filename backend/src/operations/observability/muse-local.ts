import "@/config/dotenv";
import {
  prepareDailyRollup,
  purgeDailyRollups,
} from "@/modules/api/private/ai-read/v1/use-cases/daily-rollup";
import { operationalHealth } from "@/modules/api/private/ai-read/v1/use-cases/operational-health";
import prisma from "@/modules/muse-capture/database";

async function main() {
  const [command, day, ...flags] = process.argv.slice(2);
  const apply = flags.includes("--apply") || day === "--apply";
  if (flags.some((f) => f !== "--apply")) throw new Error("invalid_arguments");
  if (command === "refresh" && !day) {
    if (process.env.MUSE_DAILY_REFRESH_ENABLED !== "true")
      throw new Error("daily_refresh_disabled");
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
      new Date(),
    );
    // Explicit one-shot runner; no scheduler is registered and no provider is called.
    for (const age of [3, 2, 1]) {
      const target = new Date(Date.parse(`${today}T12:00:00Z`) - age * 86400000)
        .toISOString()
        .slice(0, 10);
      console.log(JSON.stringify(await prepareDailyRollup(prisma, target, true)));
    }
    const result = await operationalHealth(prisma);
    console.log(JSON.stringify(result));
    if (result.alerts.length) process.exitCode = 2;
  } else if (command === "check") {
    if (day) throw new Error("invalid_arguments");
    const result = await operationalHealth(prisma);
    console.log(JSON.stringify(result));
    if (result.alerts.length) process.exitCode = 2;
  } else if (command === "daily" && day)
    console.log(JSON.stringify(await prepareDailyRollup(prisma, day, apply)));
  else if (command === "purge" && (!day || day === "--apply"))
    console.log(JSON.stringify(await purgeDailyRollups(prisma, apply)));
  else throw new Error("invalid_arguments");
}
main()
  .catch((cause: unknown) => {
    const codes = [
      "daily_refresh_disabled",
      "daily_invalid_day",
      "daily_requires_closed_recent_day",
      "daily_retention_approval_required",
      "daily_disabled",
      "daily_source_expired",
      "daily_source_shrank",
      "daily_batch_limit",
      "daily_retention_disabled",
      "invalid_arguments",
    ];
    const code =
      cause instanceof Error && codes.includes(cause.message)
        ? cause.message
        : "muse_operation_failed";
    console.error(
      JSON.stringify({
        schema_version: "1.0",
        status: "unavailable",
        code,
        data: null,
      }),
    );
    process.exitCode = 3;
  })
  .finally(() => prisma.$disconnect());
