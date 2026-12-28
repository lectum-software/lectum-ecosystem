import { randomUUID } from "node:crypto";
import { ContentVideoCursorError } from "@/modules/api/private/posts/repositories/support/content-video-cursor";

export type DiscussionOrder = {
  postId: string;
  replyIds: readonly string[];
  professionalIds: readonly string[];
  featuredReplyId: string | null;
};

export function orderDiscussionItems<T>(
  items: readonly T[],
  professionals: readonly string[],
  professionalId: (item: T) => string | null,
  itemId: (item: T) => string,
  featuredId?: string | null,
): T[] {
  const positions = new Map(professionals.map((id, index) => [id, index]));
  const rank = (item: T) => positions.get(professionalId(item) ?? "") ?? Number.MAX_SAFE_INTEGER;
  return [...items].sort((a, b) => {
    const aFeatured = itemId(a) === featuredId && professionalId(a) !== null;
    const bFeatured = itemId(b) === featuredId && professionalId(b) !== null;
    return Number(bFeatured) - Number(aFeatured) || rank(a) - rank(b);
  });
}

/** ID-only, bounded snapshots. Missing/expired tokens never silently create another order. */
export class DiscussionOrderStore {
  private readonly entries = new Map<string, { value: DiscussionOrder; expires: number }>();
  constructor(
    private readonly now = Date.now,
    private readonly ttl = 30 * 60_000,
    private readonly capacity = 250,
    private readonly maxIds = 10_000,
  ) {}

  create(value: DiscussionOrder) {
    if (value.replyIds.length + value.professionalIds.length > this.maxIds)
      throw new ContentVideoCursorError("capacity");
    for (const [key, entry] of this.entries)
      if (entry.expires <= this.now()) this.entries.delete(key);
    while (this.entries.size >= this.capacity)
      this.entries.delete(this.entries.keys().next().value!);
    const token = randomUUID();
    this.entries.set(token, {
      value: {
        ...value,
        replyIds: [...value.replyIds],
        professionalIds: [...value.professionalIds],
      },
      expires: this.now() + this.ttl,
    });
    return token;
  }

  resolve(token: string, postId: string, newReplyIds: readonly string[] = []): DiscussionOrder {
    const entry = this.entries.get(token);
    if (!entry || entry.expires <= this.now()) {
      this.entries.delete(token);
      throw new ContentVideoCursorError("expired");
    }
    if (entry.value.postId !== postId) throw new ContentVideoCursorError("invalid");
    const known = new Set(entry.value.replyIds);
    const added = newReplyIds.filter((id) => !known.has(id) && Boolean(known.add(id)));
    if (known.size + entry.value.professionalIds.length > this.maxIds)
      throw new ContentVideoCursorError("capacity");
    if (added.length)
      entry.value = { ...entry.value, replyIds: [...entry.value.replyIds, ...added] };
    return {
      ...entry.value,
      replyIds: [...entry.value.replyIds],
      professionalIds: [...entry.value.professionalIds],
    };
  }
}
export const discussionOrders = new DiscussionOrderStore();
