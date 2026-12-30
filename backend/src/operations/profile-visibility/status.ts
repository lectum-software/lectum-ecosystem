import prisma from "@/infra/database/prisma";

async function main() {
  const pending = await prisma.profile_visibility_pause.count({
    where: { state: "pending", resumed_at: null },
  });
  const due = await prisma.profile_visibility_pause.count({
    where: { state: "pending", resumed_at: null, due_at: { lte: new Date() } },
  });
  const blocked = await prisma.profile_visibility_pause.count({
    where: { state: "blocked", resumed_at: null },
  });
  const email = await prisma.notification_delivery.groupBy({
    by: ["status"],
    where: { trigger_key: "profile_visibility_return", channel: "email", deleted: false },
    _count: { _all: true },
  });
  console.log(
    JSON.stringify({
      enabled: process.env.PROFILE_VISIBILITY_RETURNS_ENABLED === "true",
      pending,
      due,
      blocked,
      email: Object.fromEntries(email.map((row) => [row.status, row._count._all])),
    }),
  );
}
main()
  .catch(() => {
    console.error("Nao foi possivel consultar o estado dos retornos.");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
