import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("profile referral entry is an eligible account row directly after subscription", () => {
  const source = read("../../app/app/profile/logic.tsx");
  assert.match(
    source,
    /label: "Meus Analytics"[\s\S]*?label: "Minha Assinatura",\s*\},\s*\.\.\.\(referralAvailable[\s\S]*?icon: ReferralGift,[\s\S]*?label: "Minhas Indicações"/,
  );
  assert.equal(source.includes("<ReferralEntry"), false);
  assert.equal(source.match(/label: "Minhas Indicações"/g)?.length, 1);
  assert.match(
    read("./referral-entry.tsx"),
    /user\?\.role === "psicologo" && query.data\?\.referral_dashboard_available/,
  );
});

test("subscription entry uses approved surface, gift and real benefit summary", () => {
  const source = read("./referral-entry.tsx");
  assert.match(source, /<ReferralGift/);
  assert.match(source, /<ChevronRight/);
  assert.match(source, /border border-border bg-surface px-5 py-4 shadow-/);
  assert.match(source, /rounded-full bg-primary-soft/);
  assert.match(source, /Minhas Indicações/);
  assert.match(source, /overview.data\?\.summary/);
  assert.match(
    source,
    /summary.available === 0 \? \(\s*"Ganhe meses grátis no Plano Profissional\."/,
  );
  assert.match(source, /enabled: available/);
  assert.match(source, /queryKey: \["professional-referrals", user\?\.id, "overview"\]/);
  assert.match(
    read("../../app/app/professional/billing/subscription/logic.tsx"),
    /\{!isFreePlan \? <ReferralEntry \/> : null\}\s*\{paymentHistory\}/,
  );
  const billing = read("../../app/app/professional/billing/logic.tsx");
  assert.match(
    billing,
    /<ReferralEntry \/>\s*\{paymentHistory.length > 0 \? \(\s*<PaymentHistoryCard/,
  );
  assert.equal(billing.match(/<ReferralEntry \/>/g)?.length, 1);
});

test("gift retains approved visibility-triggered heartbeat and reduced motion", () => {
  const icon = read("./referral-gift.tsx");
  const css = read("./referral-gift.module.css");
  assert.match(icon, /closest\("a"\)/);
  assert.match(icon, /intersectionRatio >= 0.8/);
  assert.match(icon, /observer.disconnect\(\)/);
  assert.match(css, /heartbeat 1.2s ease-in-out 0.3s 1 both/);
  assert.match(css, /scale\(1.2\)/);
  assert.match(css, /scale\(1.16\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /animation: none/);
});
