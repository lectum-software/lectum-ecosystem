CREATE TABLE "professional_referral_actions" (
  "id" TEXT NOT NULL,
  "subscription_id" TEXT NOT NULL,
  "recipient_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "actor_type" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "professional_referral_actions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "professional_referral_actions_subscription_id_kind_key"
  ON "professional_referral_actions"("subscription_id", "kind");
CREATE INDEX "professional_referral_actions_recipient_id_created_at_idx"
  ON "professional_referral_actions"("recipient_id", "created_at");
