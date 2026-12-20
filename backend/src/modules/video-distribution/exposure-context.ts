import { createHash } from "node:crypto";

export type ExposureSurface = "home" | "community" | "reels-home" | "reels-community" | "post";

export function exposureContextKey(surface: string, communitySlug: string): string {
  return `${surface}:${createHash("sha256").update(communitySlug).digest("hex")}`;
}
