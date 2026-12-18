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
  assert.match(message, /operação de pagamento pendente/);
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
