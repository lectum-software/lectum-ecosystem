import assert from "node:assert/strict";
import test from "node:test";
import { getSafeAdminApiError } from "./errors.ts";

test("account deletion conflict explains billing without echoing server details", () => {
  const message = getSafeAdminApiError({
    response: {
      status: 409,
      data: {
        code: "account_delete_active_subscription",
        error: "PRIVATE_DATABASE_DETAIL",
      },
    },
  });
  assert.match(message, /teste grátis em andamento/);
  assert.doesNotMatch(message, /PRIVATE_DATABASE_DETAIL/);
  assert.match(
    getSafeAdminApiError({
      response: {
        status: 409,
        data: {
          code: "unknown",
          error: "PRIVATE_DATABASE_DETAIL",
        },
      },
    }),
    /dados foram alterados/,
  );
});

test("reconciliation conflict has a safe actionable message, not a duplicate-data error", () => {
  const message = getSafeAdminApiError({
    response: {
      status: 409,
      data: {
        code: "account_delete_reconciliation_required",
        error: "PRIVATE_PROVIDER_DETAILS",
      },
    },
  });
  assert.match(message, /operação financeira que precisa de conferência/);
  assert.doesNotMatch(message, /PRIVATE_PROVIDER_DETAILS|dados foram alterados/);
});
