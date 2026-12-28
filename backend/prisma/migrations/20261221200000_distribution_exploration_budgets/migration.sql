CREATE TABLE "distribution_exploration_budgets" (
  "activation_id" TEXT NOT NULL,
  "professional_id" TEXT NOT NULL,
  "selections" BIGINT NOT NULL DEFAULT 0,
  "explorations" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "distribution_exploration_budgets_pkey" PRIMARY KEY ("activation_id", "professional_id"),
  CONSTRAINT "distribution_exploration_budget_valid" CHECK (
    "selections" >= 0 AND "selections" <= 9007199254740990
    AND "explorations" >= 0 AND "explorations" <= "selections" / 5
  ),
  CONSTRAINT "distribution_exploration_budgets_activation_id_fkey" FOREIGN KEY ("activation_id")
    REFERENCES "distribution_activations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "distribution_exploration_budgets_professional_id_fkey" FOREIGN KEY ("professional_id")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "distribution_exploration_budgets_professional_id_idx"
  ON "distribution_exploration_budgets"("professional_id");
