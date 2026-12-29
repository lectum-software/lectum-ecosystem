export const SCHEMA_VERSION = "1.0" as const;
export type Domain = "analytics" | "content" | "leads" | "feed" | "monitoring" | "search_terms";
export type Principal = { id: string; domain: Domain; binding?: string };
export class MuseError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
  }
}
export type PageState = {
  domain: Domain;
  asOf: string;
  revision: string;
  after: string | null;
  filters: string;
  monitoringSnapshot?: unknown[];
};
export type MuseResult = { data: unknown; rows: number; signedMedia?: boolean };
