import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test("local PostgreSQL: courtesy claims are unique and expired/extended accounts stay quiet", {
  skip: process.env.LECTUM_COURTESY_DB_TESTS !== "true",
}, async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55432");
  assert.equal(url.pathname, "/lectum_courtesy_review_20261104");
  const { default: prisma } = await import("@/infra/database/prisma");
  const { deliverCourtesyNotice } = await import("./courtesy-notices");
  const { getCourtesyNoticeContext } = await import("./courtesy-notice-context");
  const previous = process.env.COURTESY_EXPIRY_NOTICES_ENABLED;
  let userId: string | undefined;
  try {
    const plan = await prisma.subscription_plan.findFirstOrThrow({
      where: { slug: "profissional", deleted: false },
    });
    const user = await prisma.user.create({
      data: {
        name: "Local courtesy regression",
        email: `courtesy-${randomUUID()}@example.invalid`,
        role: "psicologo",
        active: true,
      },
    });
    userId = user.id;
    const profile = await prisma.psychologist_profile.create({ data: { user_id: user.id } });
    // No external channel is permitted for this disposable account.
    await prisma.notification_preference.create({
      data: {
        user_id: user.id,
        prefs: { courtesy_expiring: { in_app: true, email: false, push: false } },
      },
    });
    const end = new Date(Date.now() + 6.5 * 86_400_000);
    const grant = await prisma.professional_subscription.create({
      data: {
        psychologist_id: profile.id,
        plan_id: plan.id,
        source: "admin_grant",
        status: "ativa",
        current_period_end: end,
      },
    });
    process.env.COURTESY_EXPIRY_NOTICES_ENABLED = "false";
    await deliverCourtesyNotice(user.id);
    assert.equal(await prisma.notification_delivery.count({ where: { user_id: user.id } }), 0);
    process.env.COURTESY_EXPIRY_NOTICES_ENABLED = "true";
    await Promise.all([deliverCourtesyNotice(user.id), deliverCourtesyNotice(user.id)]);
    assert.equal(
      await prisma.notification.count({
        where: { user_id: user.id, message_key: "courtesy_expiring" },
      }),
      1,
    );
    const deliveries = await prisma.notification_delivery.findMany({ where: { user_id: user.id } });
    assert.equal(deliveries.length, 3);
    assert.equal(deliveries.find((d) => d.channel === "in_app")?.status, "delivered");
    assert.ok(
      deliveries
        .filter((d) => d.channel !== "in_app")
        .every((d) => d.status === "skipped" && d.failure_reason === "preference_disabled"),
    );
    await prisma.professional_subscription.update({
      where: { id: grant.id },
      data: { current_period_end: new Date(Date.now() + 30 * 86_400_000) },
    });
    assert.equal(await getCourtesyNoticeContext(user.id), null);
    await deliverCourtesyNotice(user.id);
    await prisma.professional_subscription.update({
      where: { id: grant.id },
      data: { current_period_end: new Date(Date.now() - 1_000) },
    });
    assert.equal(await getCourtesyNoticeContext(user.id), null);
    await deliverCourtesyNotice(user.id);
    assert.equal(await prisma.notification_delivery.count({ where: { user_id: user.id } }), 3);
  } finally {
    if (previous === undefined) delete process.env.COURTESY_EXPIRY_NOTICES_ENABLED;
    else process.env.COURTESY_EXPIRY_NOTICES_ENABLED = previous;
    if (userId) {
      await prisma.notification_delivery.deleteMany({ where: { user_id: userId } });
      await prisma.notification.deleteMany({ where: { user_id: userId } });
      await prisma.user.delete({ where: { id: userId } });
    }
    await prisma.$disconnect();
  }
});
