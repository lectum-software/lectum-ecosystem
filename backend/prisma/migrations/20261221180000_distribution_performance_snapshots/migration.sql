CREATE TABLE "distribution_performance_snapshots" (
    "activation_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "format_version" INTEGER NOT NULL DEFAULT 1,
    "captured_at" TIMESTAMP(3) NOT NULL,
    "metrics" JSONB NOT NULL,
    CONSTRAINT "distribution_performance_snapshots_pkey" PRIMARY KEY ("activation_id", "day"),
    CONSTRAINT "distribution_performance_snapshots_activation_id_fkey"
      FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE
);
