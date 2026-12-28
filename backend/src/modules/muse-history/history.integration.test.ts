import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { StripeCanonicalSubscription } from "@/modules/billing/payment-gateway/stripe-types";
import { captureStripeHistory } from "./stripe";

test("history captures only future professional facts, provider-confirmed renewal and cancellation; rollback restores off", {
  skip: process.env.MUSE_DB_TEST !== "true",
  timeout: 60000,
}, async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55472");
  assert.equal(url.pathname, "/lectum_muse_test");
  const { default: db } = await import("@/modules/muse-capture/database");
  const rollback = new Error("test_rollback");
  const env = process.env.MUSE_HISTORY_CAPTURE_ENABLED;
  try {
    await assert.rejects(
      db.$transaction(
        async (tx) => {
          const pro = randomUUID(),
            patient = randomUUID();
          const [initial] = await tx.$queryRaw<
            Array<{ enabled: boolean }>
          >`SELECT enabled FROM muse_history_coverage WHERE id=1`;
          assert.equal(initial.enabled, false);
          await tx.$executeRaw`UPDATE muse_history_coverage SET enabled=true WHERE id=1`;
          // Deterministic fixture epoch: PostgreSQL microseconds must not race JS millisecond timestamps.
          await tx.$executeRaw`UPDATE muse_history_coverage SET enabled_since=now()-interval '1 minute' WHERE id=1`;
          const user = await tx.user.create({
            data: {
              id: pro,
              role: "psicologo",
              name: "PRIVATE_PRO",
              email: `${pro}@example.invalid`,
              createdAt: new Date(),
              psychologist_profile: { create: { published: false } },
            },
            include: { psychologist_profile: true },
          });
          await tx.user.create({
            data: { id: patient, name: "PRIVATE_PATIENT", email: `${patient}@example.invalid` },
          });
          const specialty = await tx.specialty.create({
            data: { slug: randomUUID(), name: "Test" },
          });
          const service = await tx.service.create({ data: { slug: randomUUID(), name: "Test" } });
          const approach = await tx.approach.create({ data: { slug: randomUUID(), name: "Test" } });
          await tx.psychologist_specialty.create({
            data: { psychologist_id: pro, specialty_id: specialty.id },
          });
          await tx.psychologist_service.create({
            data: { psychologist_id: pro, service_id: service.id },
          });
          await tx.psychologist_approach.create({
            data: { psychologist_id: pro, approach_id: approach.id },
          });
          const asset = await tx.video_asset.create({
            data: {
              owner_id: pro,
              context_id: user.psychologist_profile!.id,
              purpose: "profile_presentation",
              status: "ready",
              provider_uid: randomUUID(),
              mime_type: "video/mp4",
              size_bytes: 100,
              upload_expires_at: new Date(),
              createdAt: new Date(),
              duration_seconds: 10,
            },
          });
          await tx.psychologist_profile.update({
            where: { id: user.psychologist_profile!.id },
            data: {
              published: true,
              video_url: `/api/private/video-assets/${asset.id}/playback`,
              modality: "online",
              target_audience: ["adultos"],
              gender: "test",
              cpf: "PRIVATE_DOCUMENT",
              birthdate: new Date("1990-01-01"),
              crp: "06/123456",
              professional_address_city: "Test",
              professional_address_state: "SP",
            },
          });
          await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
          await tx.psychologist_profile.update({
            where: { id: user.psychologist_profile!.id },
            data: { cfp_verified_at: new Date() },
          });
          const plan = await tx.subscription_plan.create({
            data: { slug: randomUUID(), name: "Public plan" },
          });
          const subscription = await tx.professional_subscription.create({
            data: {
              psychologist_id: user.psychologist_profile!.id,
              plan_id: plan.id,
              status: "ativa",
            },
          });
          await tx.billing_operation.create({
            data: {
              user_id: pro,
              psychologist_id: user.psychologist_profile!.id,
              gateway: "stripe",
              mode: "test",
              account_id: "test",
              kind: "checkout",
              request_key: randomUUID(),
            },
          });
          process.env.MUSE_HISTORY_CAPTURE_ENABLED = "true";
          const remote = {
            gatewayStatus: "active",
            cancelAtPeriodEnd: true,
            latestInvoiceBillingReason: "subscription_cycle",
            latestInvoicePaymentVerified: true,
            latestInvoiceId: "private_provider_invoice",
            latestInvoicePaidAt: new Date(),
          } as StripeCanonicalSubscription;
          await captureStripeHistory(tx, pro, subscription.id, remote);
          await captureStripeHistory(tx, pro, subscription.id, remote);
          await captureStripeHistory(tx, pro, subscription.id, {
            ...remote,
            gatewayStatus: "canceled",
          });
          const events = await tx.muse_history_event.findMany({ where: { professional_id: pro } });
          for (const kind of [
            "account_created",
            "profile_state_observed",
            "profile_completed",
            "video_published",
            "registry_verified",
            "checkout_started",
            "subscription_activated",
            "cancellation_scheduled",
            "subscription_cancelled",
            "subscription_renewed",
          ])
            assert.ok(
              events.some((e) => e.kind === kind),
              kind,
            );
          assert.equal(events.filter((e) => e.kind === "subscription_renewed").length, 1);
          assert.equal(
            await tx.muse_history_event.count({ where: { professional_id: patient } }),
            0,
          );
          const text = JSON.stringify(events, (_, v) => (typeof v === "bigint" ? String(v) : v));
          for (const secret of [
            "PRIVATE_PRO",
            "PRIVATE_PATIENT",
            "PRIVATE_DOCUMENT",
            "@example.invalid",
            "private_provider_invoice",
          ])
            assert.equal(text.includes(secret), false);
          assert.equal(events.find((e) => e.kind === "cancellation_scheduled")!.occurred_at, null);
          await tx.$executeRaw`UPDATE muse_history_coverage SET enabled=false WHERE id=1`;
          await tx.professional_subscription.update({
            where: { id: subscription.id },
            data: { status: "inativa" },
          });
          assert.equal(
            await tx.muse_history_event.count({ where: { professional_id: pro } }),
            events.length,
          );
          throw rollback;
        },
        { timeout: 30000 },
      ),
      (e) => e === rollback,
    );
  } finally {
    if (env === undefined) delete process.env.MUSE_HISTORY_CAPTURE_ENABLED;
    else process.env.MUSE_HISTORY_CAPTURE_ENABLED = env;
    await db.$disconnect();
  }
});
