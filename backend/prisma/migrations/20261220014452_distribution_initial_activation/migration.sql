-- CreateTable
CREATE TABLE "distribution_activations" (
    "id" TEXT NOT NULL,
    "activated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "distribution_activations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distribution_initial_positions" (
    "professional_id" TEXT NOT NULL,
    "activation_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "distribution_initial_positions_pkey" PRIMARY KEY ("professional_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "distribution_initial_positions_activation_id_position_key" ON "distribution_initial_positions"("activation_id", "position");

-- AddForeignKey
ALTER TABLE "distribution_initial_positions" ADD CONSTRAINT "distribution_initial_positions_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_initial_positions" ADD CONSTRAINT "distribution_initial_positions_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "distribution_activations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
