import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

test("courtesy selector offers 14 days without removing existing periods", () => {
  const source = readFileSync(
    new URL(
      "../src/modules/api/admin/private/psychologists/billing/use-cases/services.ts",
      import.meta.url,
    ),
    "utf8",
  );
  const ast = ts.createSourceFile("services.ts", source, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .find((d) => d.name.getText(ast) === "COURTESY_PERIOD_OPTIONS");
  assert.ok(declaration && ts.isArrayLiteralExpression(declaration.initializer));
  const options = declaration.initializer.elements.map((element) =>
    Object.fromEntries(
      element.properties.map((p) => [
        p.name.getText(ast),
        ts.isNumericLiteral(p.initializer) ? Number(p.initializer.text) : p.initializer.text,
      ]),
    ),
  );
  assert.deepEqual(options, [
    { days: 14, label: "14 dias" },
    { days: 30, label: "30 dias" },
    { days: 90, label: "90 dias" },
    { days: 180, label: "180 dias" },
    { days: 365, label: "1 ano" },
  ]);
  assert.match(source, /period_options: COURTESY_PERIOD_OPTIONS/);
});

test("admin keeps 90 days on initial form and reset regardless of option order", () => {
  const source = readFileSync(
    new URL(
      "../../admin/src/app/(admin)/psicologos/[id]/modules/tabs/billing/index.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  assert.equal(source.match(/period_days: "90"/g)?.length, 2);
  assert.doesNotMatch(source, /period_options\[1\]/);
  assert.match(source, /options=\{billing.courtesy.period_options.map/);
  assert.match(source, /period_days: Number\(pendingCourtesyValues.period_days\)/);
});
