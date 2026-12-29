import type { projectFeedMetrics } from "./feed-metrics";

type Summary = ReturnType<typeof projectFeedMetrics>;
// Only sufficient statistics are added. Rates are recomputed, never averaged.
export function mergeFeedMetrics(a: Summary, b: Summary): Summary {
  function merge(left: unknown, right: unknown): unknown {
    if (typeof left === "number" && typeof right === "number") return left + right;
    if (left === null || typeof left !== "object") return left;
    const l = left as Record<string, unknown>,
      r = right as Record<string, unknown>;
    if ("denominator_definition" in l) {
      const denominator = Number(l.denominator) + Number(r.denominator);
      const numerator = denominator ? Number(l.numerator ?? 0) + Number(r.numerator ?? 0) : null;
      const lc = l.coverage as { observed: number; eligible: number };
      const rc = r.coverage as typeof lc;
      const observed = lc.observed + rc.observed,
        eligible = lc.eligible + rc.eligible;
      return {
        ...l,
        numerator,
        denominator,
        sample_size: denominator,
        value: denominator ? (l.unit === "fraction" ? numerator! / denominator : numerator) : null,
        coverage: { observed, eligible, rate: eligible ? observed / eligible : null },
        unavailable_reason: denominator ? null : "no_observed_denominator",
      };
    }
    return Object.fromEntries(Object.keys(l).map((k) => [k, merge(l[k], r[k])]));
  }
  return merge(a, b) as Summary;
}
