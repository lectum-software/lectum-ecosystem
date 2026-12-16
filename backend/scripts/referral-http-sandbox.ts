import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
import Stripe from "stripe";

async function main() {
  assert.equal(process.env.LECTUM_REFERRAL_HTTP_SMOKE, "1");
  const env = parseEnv(
    readFileSync(new URL("../../out/referral-sandbox/.env.local", import.meta.url), "utf8"),
  );
  assert.match(env.STRIPE_SECRET_KEY, /^(sk|rk)_test_/);
  assert.match(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, /^pk_test_/);
  Object.assign(process.env, {
    NODE_ENV: "test",
    BASE: "http://127.0.0.1:55441",
    DATABASE_URL: "postgresql://postgres@127.0.0.1:55439/lectum_referral_test",
    JWT_SECRET_KEY: randomBytes(32).toString("hex"),
    ADMIN_JWT_SECRET: randomBytes(32).toString("hex"),
    STRIPE_ENV: "test",
    STRIPE_ACCOUNT_ID: "acct_1Uct1DGbqOEIkRNH",
    STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY,
    STRIPE_PUBLISHABLE_KEY: env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    BILLING_CHECKOUT_GATEWAY: "stripe",
    BILLING_REFERRALS_ENABLED: "true",
    BILLING_REFERRAL_CHECKOUT_ENABLED: "true",
    BILLING_STRIPE_COLLECTION_ENABLED: "true",
    BILLING_REFERRAL_IDENTITY_KEY: randomBytes(32).toString("hex"),
    BILLING_REFERRAL_NOTICES_ENABLED: "false",
  });
  const client = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-10-28.endive",
    maxNetworkRetries: 0,
    timeout: 15000,
  });
  assert.equal((await client.accounts.retrieve()).id, process.env.STRIPE_ACCOUNT_ID);
  const { default: db } = await import("../src/infra/database/prisma");
  const { default: server } = await import("../src/main/server/app");
  const { generateToken } = await import(
    "../src/modules/api/middlewares/_auth/utils/generateToken"
  );
  const { signAdminJwt } = await import("../src/modules/api/admin/shared/auth/jwt");
  const { StripeBillingRepository } = await import("../src/modules/billing/stripe/repository");
  const { getStripeGateway } = await import("../src/modules/billing/payment-gateway");
  const scope = { gateway: "stripe", mode: "test", account_id: process.env.STRIPE_ACCOUNT_ID! };
  const run = randomUUID();
  const users: string[] = [],
    profiles: string[] = [],
    customers: string[] = [];
  let adminId: string | undefined;
  let createdOffer: string | undefined;
  let createdPrice: string | undefined;
  let createdPlan: string | undefined;
  let stage = "prepare";
  try {
    // Accounts are explicit fixtures. Consent, checkout, registration and approval use real HTTP routes.
    if (!(await new StripeBillingRepository().offer(getStripeGateway().identity))) {
      let plan = await db.subscription_plan.findUnique({ where: { slug: "profissional" } });
      if (!plan) {
        plan = await db.subscription_plan.create({
          data: { slug: "profissional", name: "Plano Profissional" },
        });
        createdPlan = plan.id;
      }
      assert.ok(plan.active && !plan.deleted);
      assert.equal(
        await db.billing_offer.count({
          where: { plan_id: plan.id, gateway: "stripe", mode: "test" },
        }),
        0,
        "Do not overwrite an existing sandbox offer",
      );
      const prices = await client.prices.list({ active: true, type: "recurring", limit: 100 });
      const remote = prices.data.find(
        (p) =>
          !p.livemode &&
          p.currency === "brl" &&
          p.recurring?.interval === "month" &&
          p.recurring.interval_count === 1 &&
          p.billing_scheme === "per_unit" &&
          (p.unit_amount ?? 0) > 0,
      );
      assert.ok(remote?.unit_amount);
      let price = await db.billing_price_version.findFirst({
        where: { ...scope, external_price_id: remote.id },
      });
      if (!price) {
        price = await db.billing_price_version.create({
          data: {
            ...scope,
            plan_id: plan.id,
            external_price_id: remote.id,
            external_product_id:
              typeof remote.product === "string" ? remote.product : remote.product.id,
            amount_cents: remote.unit_amount,
            currency: "BRL",
            interval: "month",
          },
        });
        createdPrice = price.id;
      }
      assert.equal(price.plan_id, plan.id);
      const offer = await db.billing_offer.create({
        data: { ...scope, plan_id: plan.id, price_version_id: price.id, checkout_enabled: true },
      });
      createdOffer = offer.id;
    }
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    const root = "/api/private/psychologist/billing";
    const headers: Record<string, string>[] = [];
    for (const role of ["owner", "recipient"]) {
      const user = await db.user.create({
        data: {
          name: "Sandbox Referral",
          email: `${run}-${role}@example.invalid`,
          role: "psicologo",
          active: true,
          confirmed: true,
        },
      });
      users.push(user.id);
      const profile = await db.psychologist_profile.create({
        data: {
          user_id: user.id,
          cpf: role === "recipient" ? "11144477735" : "52998224725",
          crp: role === "recipient" ? "21/03324" : "21/03325",
          whatsapp: "11999999999",
        },
      });
      profiles.push(profile.id);
      await db.billing_address.create({
        data: {
          user_id: user.id,
          zip: "01001000",
          street: "Sandbox",
          number: "1",
          district: "Teste",
          city: "Sao Paulo",
          state: "SP",
        },
      });
      const token = generateToken({ id: user.id, email: user.email }, "user", user.id);
      await db.user_token.create({ data: { user_id: user.id, device_id: user.id, token } });
      headers.push({
        Authorization: `Bearer ${token}`,
        "x-device": user.id,
        "Content-Type": "application/json",
      });
      const customer = await client.customers.create({
        email: user.email,
        metadata: { referral_http_smoke: run },
      });
      customers.push(customer.id);
      await db.billing_customer.create({
        data: { ...scope, user_id: user.id, external_customer_id: customer.id, state: "ready" },
      });
    }
    async function request(path: string, actor: number, body?: unknown, expected = 200) {
      const response = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers: headers[actor],
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(60000),
      });
      assert.equal(
        response.status,
        expected,
        `HTTP ${path}: ${response.status}, expected ${expected}`,
      );
      return (await response.json()).data;
    }
    assert.equal((await fetch(`${base + root}/stripe/config`)).status, 401);
    stage = "paid_owner_checkout";
    const ownerConfig = await request(`${root}/stripe/config`, 0);
    assert.equal(ownerConfig.enabled, true);
    const owner = await request(`${root}/stripe/checkout`, 0, {
      request_key: randomUUID(),
      quote_revision: ownerConfig.quote.revision,
      flow_version: "credit_only_v1",
    });
    const setup = await db.billing_operation.findUniqueOrThrow({
      where: { id: owner.operation.id },
    });
    assert.ok(setup.provider_setup_intent_id);
    await client.setupIntents.confirm(setup.provider_setup_intent_id, {
      payment_method: "pm_card_visa",
    });
    let ownerPaid = await request(`${root}/stripe/checkout/${owner.operation.id}/confirm`, 0, {
      flow_version: "credit_only_v1",
      confirm_payment: true,
    });
    for (let attempt = 0; attempt < 30 && ownerPaid.operation.state === "processing"; attempt++) {
      await delay(2000);
      ownerPaid = await request(`${root}/stripe/checkout/${owner.operation.id}/confirm`, 0, {
        flow_version: "credit_only_v1",
        confirm_payment: true,
      });
    }
    assert.equal(ownerPaid.operation.state, "complete");
    stage = "issue_code";
    const issued = await request(`${root}/referrals/code`, 0, {});
    assert.ok(issued.code);
    stage = "consent";
    const config = await request(`${root}/stripe/config`, 1);
    assert.equal(config.referral.enabled, true);
    const body = {
      request_key: randomUUID(),
      quote_revision: config.quote.revision,
      flow_version: "credit_referral_v1",
      referral: { code: issued.code, terms_version: config.referral.terms_version, accepted: true },
    };
    await request(
      `${root}/stripe/checkout`,
      1,
      { ...body, referral: { ...body.referral, accepted: false } },
      400,
    );
    assert.equal(
      await db.professional_referral_registration.count({ where: { recipient_id: profiles[1] } }),
      0,
    );
    const begun = await request(`${root}/stripe/checkout`, 1, body);
    const op = await db.billing_operation.findUniqueOrThrow({ where: { id: begun.operation.id } });
    assert.ok(op.provider_setup_intent_id);
    await client.setupIntents.confirm(op.provider_setup_intent_id, {
      payment_method: "pm_card_visa",
    });
    await request(
      `${root}/stripe/checkout/${op.id}/confirm`,
      0,
      { flow_version: "credit_referral_v1" },
      404,
    );
    await request(`${root}/stripe/checkout/${op.id}/confirm`, 1, {
      flow_version: "credit_referral_v1",
    });
    const pending = await db.professional_referral_registration.findUniqueOrThrow({
      where: { recipient_id: profiles[1] },
    });
    assert.equal(pending.trial_started_at, null);
    assert.equal(
      (await client.subscriptions.list({ customer: customers[1], status: "all" })).data.length,
      0,
    );
    stage = "manual_approval";
    const admin = await db.admin.create({
      data: { name: "Sandbox Admin", email: `${run}-admin@example.invalid`, confirmed: true },
    });
    adminId = admin.id;
    const adminToken = signAdminJwt({
      id: admin.id,
      email: admin.email,
      device_id: run,
      randomId: randomUUID(),
      type: "admin",
    });
    await db.admin_token.create({
      data: { admin_id: admin.id, device_id: run, token: adminToken },
    });
    headers.push({
      Authorization: `Bearer ${adminToken}`,
      "x-device": run,
      "Content-Type": "application/json",
    });
    await request(
      `/api/admin/private/psychologists/${profiles[1]}/registry-verification/approve`,
      2,
      {
        full_name: "Sandbox Referral",
        cpf: "11144477735",
        regional_crp: "21",
        crp: "03324",
        crp_registration_date: "2020-01-01",
        situation_confirmed: true,
        confirmation: "APROVAR CRP",
        notes: "Teste isolado de aprovacao HTTP",
      },
    );
    stage = "trial_activation";
    await request(`${root}/stripe/checkout/${op.id}/confirm`, 1, {
      flow_version: "credit_referral_v1",
    });
    const active = await db.professional_referral_registration.findUniqueOrThrow({
      where: { id: pending.id },
    });
    assert.ok(active.trial_started_at && active.trial_ends_at);
    assert.equal(active.trial_ends_at.getTime() - active.trial_started_at.getTime(), 30 * 86400000);
    assert.equal(active.code_id, pending.code_id);
    assert.deepEqual(active.accepted_at, pending.accepted_at);
    await request(`${root}/stripe/checkout/${op.id}/confirm`, 1, {
      flow_version: "credit_referral_v1",
    });
    const replay = await db.professional_referral_registration.findUniqueOrThrow({
      where: { id: pending.id },
    });
    assert.deepEqual(replay.trial_started_at, active.trial_started_at);
    const remote = await client.subscriptions.list({ customer: customers[1], status: "all" });
    assert.equal(remote.data.length, 1);
    assert.equal(remote.data[0].status, "trialing");
    const invoices = await client.invoices.list({ customer: customers[1], limit: 100 });
    assert.equal(invoices.has_more, false);
    assert.ok(invoices.data.every((row) => row.amount_paid === 0));
    console.log(
      JSON.stringify({
        sandbox: true,
        accountsSource: "fixture",
        admissionSource: "authenticated_http",
        consentValidated: true,
        manualApproval: true,
        trialDays: 30,
        recipientCharged: 0,
        replayPreservesDates: true,
      }),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        sandbox: true,
        stage,
        failed: true,
        assertion:
          error instanceof assert.AssertionError ? error.message.slice(0, 180) : "operation_failed",
      }),
    );
    process.exitCode = 1;
  } finally {
    for (const id of customers) await client.customers.del(id);
    await db.notification_delivery.deleteMany({ where: { user_id: { in: users } } });
    await db.notification.deleteMany({ where: { user_id: { in: users } } });
    await db.professional_referral_application.deleteMany({
      where: { owner_id: { in: profiles } },
    });
    await db.professional_referral_credit.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.billing_financial_receipt.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.billing_financial_reconciliation.deleteMany({
      where: { psychologist_id: { in: profiles } },
    });
    await db.professional_referral_registration.deleteMany({
      where: { recipient_id: { in: profiles } },
    });
    await db.professional_referral_code.deleteMany({ where: { owner_id: { in: profiles } } });
    await db.professional_referral_checkout.deleteMany({
      where: { operation: { user_id: { in: users } } },
    });
    await db.billing_operation.deleteMany({ where: { user_id: { in: users } } });
    await db.payment_method.deleteMany({ where: { user_id: { in: users } } });
    await db.professional_subscription.deleteMany({ where: { psychologist_id: { in: profiles } } });
    await db.billing_customer.deleteMany({ where: { user_id: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    if (adminId) await db.admin.delete({ where: { id: adminId } });
    if (createdOffer) await db.billing_offer.delete({ where: { id: createdOffer } });
    if (createdPrice) await db.billing_price_version.delete({ where: { id: createdPrice } });
    if (createdPlan) await db.subscription_plan.delete({ where: { id: createdPlan } });
    server.closeAllConnections();
    const { soc } = await import("../src/main/socket/state");
    if (soc) await new Promise<void>((resolve) => soc.close(() => resolve()));
    if (server.listening)
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    await db.$disconnect();
    console.log(JSON.stringify({ sandboxResourcesRemoved: true }));
  }
}

main().catch(() => {
  console.error("REFERRAL_HTTP_SANDBOX_FAILED");
  process.exitCode = 1;
});
