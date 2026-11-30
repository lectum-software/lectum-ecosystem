import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildCourtesyNotice,
  courtesyDaysRemaining,
  courtesyDeliveryId,
  courtesyNoticeStage,
  courtesyNoticesEnabled,
} from "./courtesy-notice-policy";

const end = new Date("2026-12-07T15:00:00Z");
const before = (days: number) => new Date(end.getTime() - days * 86_400_000);
test("courtesy notices use only 7/3/1 windows, never expired or older stages", () => {
  for (const day of [7, 3, 1]) assert.equal(courtesyNoticeStage(end, before(day)), day);
  for (const day of [8, 6, 5, 4, 2, 0, -1])
    assert.equal(courtesyNoticeStage(end, before(day)), null);
  assert.equal(courtesyNoticeStage(end, before(6.1)), 7);
  assert.equal(courtesyNoticeStage(end, before(0.1)), 1);
  assert.equal(courtesyDaysRemaining(end, before(4)), 4);
  assert.equal(courtesyDaysRemaining(new Date("invalid")), null);
  assert.equal(courtesyDaysRemaining(null), null);
});
test("stable delivery identity separates channels, stages, subscriptions and extensions", () => {
  const id = courtesyDeliveryId("grant", end, 7, "email");
  assert.equal(id, courtesyDeliveryId("grant", end, 7, "email"));
  const variants = [
    id,
    courtesyDeliveryId("other", end, 7, "email"),
    courtesyDeliveryId("grant", end, 3, "email"),
    courtesyDeliveryId("grant", end, 7, "push"),
    courtesyDeliveryId("grant", before(-1), 7, "email"),
  ];
  assert.equal(new Set(variants).size, variants.length);
});
test("unscheduled courtesy asks for card, not immediate payment", () => {
  const n = buildCourtesyNotice({ end, days: 1, scheduled: false, amountCents: 9990 });
  assert.match(n.title, /1 dia$/);
  assert.match(n.body, /7 de dezembro de 2026/);
  assert.equal(n.action, "Cadastrar cartão");
  assert.match(n.href, /courtesy-renewal/);
  assert.doesNotMatch(n.body, /99,90/);
});
test("scheduled courtesy states agreed amount without requesting another card", () => {
  for (const days of [7, 3, 1]) {
    const n = buildCourtesyNotice({ end, days, scheduled: true, amountCents: 4990 });
    assert.match(n.body, /49,90/);
    assert.match(n.body, /Não é necessário/);
    assert.equal(n.href, "/app/profissional/assinatura");
    assert.equal(n.action, "Ver minha assinatura");
  }
});
test("unknown contracted price never becomes zero or guessed price", () => {
  for (const amountCents of [null, 0, -1, NaN, Infinity]) {
    const n = buildCourtesyNotice({ end, days: 3, scheduled: true, amountCents });
    assert.doesNotMatch(n.body, /R\$/);
    assert.match(n.body, /Confira o valor/);
  }
});
test("feature flag is opt-in", () => {
  const previous = process.env.COURTESY_EXPIRY_NOTICES_ENABLED;
  try {
    delete process.env.COURTESY_EXPIRY_NOTICES_ENABLED;
    assert.equal(courtesyNoticesEnabled(), false);
    process.env.COURTESY_EXPIRY_NOTICES_ENABLED = "false";
    assert.equal(courtesyNoticesEnabled(), false);
    process.env.COURTESY_EXPIRY_NOTICES_ENABLED = "true";
    assert.equal(courtesyNoticesEnabled(), true);
  } finally {
    if (previous === undefined) delete process.env.COURTESY_EXPIRY_NOTICES_ENABLED;
    else process.env.COURTESY_EXPIRY_NOTICES_ENABLED = previous;
  }
});
