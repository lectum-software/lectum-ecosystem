import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./logic.tsx", import.meta.url), "utf8");
test("mobile filters scroll in one row without shrinking chips", () => {
  assert.match(source, /<fieldset className="[^"]*min-w-0 flex-nowrap[^"]*overflow-x-auto/);
  assert.match(source, /shrink-0 whitespace-nowrap rounded-full/);
  assert.match(source, /\[scrollbar-width:none\]/);
  assert.match(source, /\[&::-webkit-scrollbar\]:hidden/);
});
test("overview query identity does not change with history filters", () => {
  assert.match(source, /queryKey: \["professional-referrals", user\?\.id, "overview"\]/);
  assert.match(source, /queryFn: \(\) => getReferralDashboard\(1, "all"\)/);
  assert.match(
    source,
    /queryKey: \["professional-referrals", user\?\.id, "history", page, filter\]/,
  );
  assert.match(source, /queryFn: \(\) => getReferralHistory\(page, filter\)/);
});
test("history errors and loading stay inside the list, with first page seeded", () => {
  assert.match(source, /initialData: page === 1 && filter === "all" && data/);
  assert.match(source, /aria-busy=\{historyQuery.isFetching\}/);
  assert.match(source, /historyQuery.isPending/);
  assert.match(source, /historyQuery.isError/);
  assert.match(source, /historyQuery.refetch\(\)/);
});
