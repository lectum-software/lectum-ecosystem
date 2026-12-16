import type { user } from "@/interfaces/objects";
export interface IReferralsDTO {
  auth: user;
  q: { page?: number; filter?: "all" | "pending" | "earned" | "closed"; history_only?: "true" };
}
