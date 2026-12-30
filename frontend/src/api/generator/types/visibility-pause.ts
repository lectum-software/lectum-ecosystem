export type VisibilityPause = {
  id: string;
  revision: number;
  reason: string | null;
  note: string | null;
  returnDate: string | null;
  mode: string | null;
  dueAt: string | null;
  defaultDelay: boolean;
  state: string;
};
export type VisibilityPreferences = {
  pauseId: string | null;
  revision: number;
  reason: "full" | "holiday" | "other";
  note: string;
  returnDate: string | null;
  mode: "auto" | "reminder";
};
