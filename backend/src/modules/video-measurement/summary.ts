import type { deriveMeasurement } from "./policy";

type Metrics = ReturnType<typeof deriveMeasurement>;
export type DeliveryEvidence = {
  delivery: string;
  video: string;
  professional: string;
  observations: { metrics: Metrics }[];
  results: { profile: number; useful: number; save: number; whatsapp: number };
};
const ratio = (numerator: number, denominator: number) => ({
  numerator,
  denominator,
  rate: denominator ? numerator / denominator : null,
});
export function summarizeVideoEvidence(rows: readonly DeliveryEvidence[]) {
  const summarize = (items: readonly DeliveryEvidence[]) => {
    const observations = items.flatMap((d) => d.observations.map((o) => o.metrics));
    const exposed = items.filter((d) => d.observations.some((o) => o.metrics.exposed)).length;
    const played = items.filter((d) =>
      d.observations.some((o) => o.metrics.playback_observed),
    ).length;
    const measured = observations.filter((o) => o.effective_ms !== null);
    const retention = observations.filter((o) => o.watched_fraction !== null);
    const skipEligible = observations.filter((o) => o.quick_skip_eligible);
    return {
      delivered: items.length,
      player_received: ratio(items.filter((d) => d.observations.length > 0).length, items.length),
      effectively_exposed: ratio(exposed, items.length),
      measurable_playback: ratio(played, items.length),
      observations: observations.length,
      qualified_observations: ratio(
        measured.filter((o) => o.qualified === true).length,
        measured.length,
      ),
      ended_observations: ratio(
        observations.filter((o) => (o.events.ended ?? 0) > 0).length,
        observations.length,
      ),
      unique_watched_ms_sum: retention.length
        ? retention.reduce((n, o) => n + o.unique_watched_ms!, 0)
        : null,
      mean_watched_fraction: retention.length
        ? retention.reduce((n, o) => n + o.watched_fraction!, 0) / retention.length
        : null,
      reliably_closed: ratio(
        observations.filter((o) => o.reliable_closure).length,
        observations.length,
      ),
      quick_skips: ratio(
        skipEligible.filter((o) => o.quick_skip === true).length,
        skipEligible.length,
      ),
      passed_without_measurable_playback: ratio(
        observations.filter((o) => o.passed_without_measurable_playback).length,
        observations.length,
      ),
      technical_failures: ratio(
        observations.filter((o) => o.technical_failure_observed).length,
        observations.length,
      ),
      effective_ms: measured.length ? measured.reduce((n, o) => n + o.effective_ms!, 0) : null,
      mean_effective_ms: measured.length
        ? measured.reduce((n, o) => n + o.effective_ms!, 0) / measured.length
        : null,
      playback_coverage: ratio(measured.length, observations.length),
      retention_coverage: ratio(retention.length, observations.length),
      milestones: Object.fromEntries(
        [25, 50, 75, 100].map((t) => [
          t,
          ratio(retention.filter((o) => o.milestones!.includes(t)).length, retention.length),
        ]),
      ),
      actions: Object.fromEntries(
        ["unmute", "pause", "repeat"].map((k) => [
          k,
          {
            count: observations.reduce((n, o) => n + (o.events[k] ?? 0), 0),
            observed_episodes: observations.length,
          },
        ]),
      ),
      attributed_results: {
        profile: items.reduce((n, d) => n + d.results.profile, 0),
        useful: items.reduce((n, d) => n + d.results.useful, 0),
        save: items.reduce((n, d) => n + d.results.save, 0),
        whatsapp: items.reduce((n, d) => n + d.results.whatsapp, 0),
        deliveries_with_whatsapp: ratio(
          items.filter((d) => d.results.whatsapp > 0).length,
          items.length,
        ),
        definition: "Recorded exposure link; not causal proof, message or patient acquisition.",
      },
      coverage: {
        no_player_receipt: items.filter((d) => !d.observations.length).length,
        partial_observations: observations.filter((o) => o.status === "partial_measurement").length,
        not_delivered_population: null,
        unconsented_population: null,
        uninstrumented_delivery_loss: null,
      },
    };
  };
  const group = (key: "video" | "professional") =>
    [...new Set(rows.map((r) => r[key]))].map((id) => ({
      id,
      ...summarize(rows.filter((r) => r[key] === id)),
    }));
  return { by_video: group("video"), by_professional: group("professional") };
}
