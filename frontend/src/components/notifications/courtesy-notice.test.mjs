import "../../../scripts/register-source-modules.mjs";
import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const url = pathToFileURL(require.resolve("next/link.js")).href;
const bridge =
  "data:text/javascript," +
  encodeURIComponent(`import M from ${JSON.stringify(url)};export default M.default??M;`);
registerHooks({
  resolve(s, c, n) {
    return s === "next/link" ? { shortCircuit: true, url: bridge } : n(s, c);
  },
});
const { CourtesyExpiryBannerView } = await import("./courtesy-expiry-banner.tsx");
const { CourtesyNotificationCard } = await import("./courtesy-notification-card.tsx");
test("banner renders supplied notice, existing colors and safe CTA", () => {
  const html = renderToStaticMarkup(
    createElement(CourtesyExpiryBannerView, {
      notice: {
        title: "Sua cortesia termina em 3 dias",
        body: "Texto do aviso",
        expires_at: "2026-12-07",
        days_remaining: 3,
        scheduled: true,
        href: "/app/profissional/assinatura",
        action: "Ver minha assinatura",
      },
    }),
  );
  assert.match(html, /3 dias/);
  assert.match(html, /Texto do aviso/);
  assert.match(html, /Ver minha assinatura/);
  assert.match(html, /bg-primary-soft/);
  assert.doesNotMatch(html, /Cadastrar cartão/);
});
test("notification preserves backend content, unread state and escapes markup", () => {
  const html = renderToStaticMarkup(
    createElement(CourtesyNotificationCard, {
      title: "<script>bad</script>",
      body: "Mensagem",
      href: "javascript:alert(1)",
      read: false,
      time: "agora",
    }),
  );
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>|javascript:/);
  assert.match(html, /Não lida/);
  assert.match(html, /href="\/app\/profissional\/assinatura"/);
  const read = renderToStaticMarkup(
    createElement(CourtesyNotificationCard, {
      title: "Aviso",
      body: "Mensagem",
      read: true,
      time: "agora",
    }),
  );
  assert.doesNotMatch(read, /Não lida/);
});
