import "./register-source-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const { InvoiceAction } = await import(
  "../src/app/app/professional/billing/components/invoice-action.tsx"
);
const { PaymentHistoryCard } = await import(
  "../src/app/app/professional/billing/components/payment-history-card.tsx"
);

test("referral coverage displays zero without paid status or fiscal actions", () => {
  const html = renderToStaticMarkup(
    createElement(PaymentHistoryCard, {
      items: [
        {
          id: "referral:test",
          title: "Mês coberto por indicação",
          description: "Benefício aplicado sem cobrança.",
          amount_cents: 0,
          status: "processado",
          status_label: "Coberto por indicação",
          occurred_at: "2026-12-15T12:00:00Z",
          gateway: "stripe",
          mode: "test",
          external_id: "referral:test",
        },
      ],
    }),
  );
  assert.match(html, /R\$[\s\u00a0]*0,00/);
  assert.match(html, /Coberto por indicação/);
  assert.match(html, /bg-success\/10/);
  assert.doesNotMatch(html, /lucide-circle-check|Crédito por indicação|Total cobrado/);
  assert.doesNotMatch(html, /Sucesso|Baixar nota|Emissão fiscal|Cobranças confirmadas/);
});
const render = (changes = {}) =>
  renderToStaticMarkup(
    createElement(InvoiceAction, {
      invoice: {
        id: "render-only",
        number: null,
        status: "authorized",
        mode: "live",
        downloadable: true,
        ...changes,
      },
    }),
  );

test("authorized live invoice renders only its download action", () => {
  const html = render();
  assert.match(html, /Baixar nota fiscal/);
  assert.match(html, /aria-label="Baixar nota fiscal em PDF"/);
  assert.match(html, /class="mt-1 grid/);
  assert.match(html, /min-h-6/);
  assert.ok(html.includes("text-[11px]"));
  assert.ok(html.includes("h-3.5 w-3.5"));
  assert.match(html, /justify-self-end/);
  assert.match(html, /<span class="font-semibold">Nota Fiscal<\/span>/);
  assert.doesNotMatch(html, /min-h-11/);
  assert.doesNotMatch(html, /<p>|Nota fiscal autorizada|sem valor fiscal|de teste/);
});

test("actual test invoices retain their identification, without redundant authorized status", () => {
  const html = render({ mode: "test" });
  assert.match(html, /Teste · sem valor fiscal/);
  assert.match(html, /Baixar nota fiscal de teste em PDF/);
  assert.doesNotMatch(html, /Nota fiscal autorizada/);
});

test("pending invoices retain status and never offer download", () => {
  for (const status of ["queued", "processing", "awaiting_configuration", "rejected"]) {
    const html = render({ status });
    assert.match(html, /<p>/);
    assert.doesNotMatch(html, /<button|sem valor fiscal/);
  }
});

test("authorization without an available PDF retains a pending availability message", () => {
  const html = render({ downloadable: false });
  assert.match(html, /Nota fiscal aguardando disponibilização/);
  assert.doesNotMatch(html, /<button|Nota fiscal autorizada/);
});

test("simulated and unverified documents never offer a fiscal PDF, even with stale download flags", () => {
  for (const mode of ["test", "live"]) {
    for (const downloadable of [true, false]) {
      const simulated = render({ status: "simulated", mode, downloadable });
      assert.match(simulated, /Documento simulado — não emitido pelo governo/);
      assert.doesNotMatch(simulated, /<button|Baixar nota fiscal/);
      const unverified = render({ status: "authorization_unverified", mode, downloadable });
      assert.match(unverified, /Autorização fiscal ainda não verificada/);
      assert.doesNotMatch(unverified, /<button|Baixar nota fiscal/);
    }
  }
});
