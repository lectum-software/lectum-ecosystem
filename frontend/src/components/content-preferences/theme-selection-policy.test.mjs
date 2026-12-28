import assert from "node:assert/strict";
import test from "node:test";
import { resolveThemeSelection } from "./theme-selection-policy.ts";

const communities = [
  { id: "a", name: "Ansiedade", slug: "ansiedade" },
  { id: "b", name: "Nome completo da comunidade", slug: "relacionamentos" },
];
test("one choice opens its community; multiple choices stay home", () => {
  assert.deepEqual(resolveThemeSelection(["a"], communities), {
    communityIds: ["a"],
    destination: "/comunidades/ansiedade",
  });
  assert.equal(resolveThemeSelection(["a", "b"], communities).destination, "/");
});
test("deduplication does not turn one community into multiple choices", () => {
  assert.equal(
    resolveThemeSelection(["b", "b"], communities).destination,
    "/comunidades/relacionamentos",
  );
});
test("empty, stale or partially removed choices cannot silently navigate", () => {
  assert.equal(resolveThemeSelection([], communities), null);
  assert.equal(resolveThemeSelection(["a", "deleted"], communities), null);
  assert.equal(resolveThemeSelection(["a"], []), null);
});
test("new communities are usable without changing the policy", () => {
  const added = [...communities, { id: "new", name: "Nova comunidade", slug: "nova" }];
  assert.equal(resolveThemeSelection(["new"], added).destination, "/comunidades/nova");
});
test("catalog slugs cannot become an external or executable URL", () => {
  const selection = resolveThemeSelection(["x"], [{ id: "x", name: "X", slug: "//outside/?a=#" }]);
  assert.equal(selection.destination, "/comunidades/%2F%2Foutside%2F%3Fa%3D%23");
});
