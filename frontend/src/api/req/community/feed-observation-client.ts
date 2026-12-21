import { z } from "zod";

export const feedObservationCommandSchema = z
  .object({
    stateId: z.string().uuid(),
    exposureId: z.string().uuid(),
    revision: z.number().int().min(0).max(2_147_483_646),
  })
  .strict();
export type FeedObservationCommand = z.infer<typeof feedObservationCommandSchema>;
export type FeedObservationResult =
  | { status: "closed"; revision: number }
  | { status: "conflict" | "unavailable" };
const receiptSchema = z.object({
  accepted: z.literal(true),
  revision: z.number().int().min(0).max(2_147_483_647),
});

export async function closeFeedObservation(
  input: FeedObservationCommand,
  send: (body: FeedObservationCommand) => Promise<{ status: number; data: unknown }>,
): Promise<FeedObservationResult> {
  const command = feedObservationCommandSchema.safeParse(input);
  if (!command.success) return { status: "unavailable" };
  try {
    const response = await send(command.data);
    if (response.status === 409) return { status: "conflict" };
    const receipt = receiptSchema.safeParse(response.data);
    if (response.status !== 200 || !receipt.success || receipt.data.revision < input.revision)
      return { status: "unavailable" };
    return { status: "closed", revision: receipt.data.revision };
  } catch {
    return { status: "unavailable" };
  }
}
