import type { PrismaClient } from "@/external/generated/prisma/client";
import { DistributionActivationInventory } from "./activation-inventory";
import { DistributionActivationRepository } from "./activation-repository";

export const DISTRIBUTION_GATES = [
  "VIDEO_DISTRIBUTION_RESULTS_ENABLED",
  "VIDEO_DISTRIBUTION_RETENTION_ENABLED",
  "VIDEO_DISTRIBUTION_EXPOSURES_ENABLED",
  "VIDEO_DISTRIBUTION_FEED_ENABLED",
  "VIDEO_DISTRIBUTION_DIRECTORY_ENABLED",
  "VIDEO_DISTRIBUTION_POST_ENABLED",
] as const;

export type ActivationCommand = { apply: false } | { apply: true; expectedCount: number };

export function parseActivationCommand(args: readonly string[]): ActivationCommand {
  if (args.length === 0) return { apply: false };
  if (
    args.length !== 4 ||
    args[0] !== "--apply" ||
    args[1] !== "--confirm=global-v1" ||
    args[2] !== "--expected-count" ||
    !/^[1-9][0-9]*$/.test(args[3])
  )
    throw new Error("Invalid activation arguments");
  const expectedCount = Number(args[3]);
  if (!Number.isSafeInteger(expectedCount)) throw new Error("Invalid activation size");
  return { apply: true, expectedCount };
}

export async function runActivationOperation(
  db: PrismaClient,
  command: ActivationCommand,
  env: NodeJS.ProcessEnv = process.env,
  activationId = "global-v1",
) {
  const repository = new DistributionActivationRepository(db, activationId);
  const existing = await repository.read();
  if (existing)
    return {
      status: "already_initialized",
      activatedAt: existing.activated_at,
      enrolled: existing.positions.length,
      changed: false,
    };
  if (command.apply && DISTRIBUTION_GATES.some((key) => env[key] === "true"))
    throw new Error("Disable distribution gates before initialization");
  const inventory = await new DistributionActivationInventory(db).read();
  if (!command.apply)
    return {
      status: "not_initialized",
      inspected: inventory.inspected,
      eligible: inventory.professionalIds.length,
      changed: false,
    };
  if (inventory.professionalIds.length !== command.expectedCount)
    throw new Error("Activation inventory changed");
  const activation = await repository.initialize(inventory.professionalIds);
  return {
    status: "initialized",
    activatedAt: activation.activated_at,
    enrolled: activation.positions.length,
  };
}
