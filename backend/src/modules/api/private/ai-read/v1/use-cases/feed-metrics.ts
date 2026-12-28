import type { DeliveryEvidence } from "@/modules/video-measurement/summary";
export function projectFeedMetrics(rows: readonly DeliveryEvidence[]) {
  const obs = rows.flatMap((d) => d.observations.map((o) => o.metrics));
  const received = rows.filter((d) => d.observations.length).length;
  const measured = obs.filter((o) => o.effective_ms !== null);
  const retention = obs.filter((o) => o.watched_fraction !== null);
  const eligible = obs.filter((o) => o.quick_skip_eligible);
  const metric = (
    numerator: number | null,
    denominator: number,
    population: number,
    unit: string,
    basis: string,
    mode: "sum" | "rate" = "rate",
  ) => ({
    value: denominator ? (mode === "sum" ? numerator : numerator! / denominator) : null,
    numerator: denominator ? numerator : null,
    denominator,
    unit,
    denominator_definition: basis,
    sample_size: denominator,
    coverage: {
      observed: denominator,
      eligible: population,
      rate: population ? denominator / population : null,
    },
    unavailable_reason: denominator ? null : "no_observed_denominator",
  });
  const episode = (n: number) =>
    metric(n, obs.length, obs.length, "fraction", "received_observations");
  const delivery = (n: number) =>
    metric(n, rows.length, rows.length, "fraction", "persisted_deliveries");
  const metrics = {
    deliveries: metric(
      rows.length,
      rows.length,
      rows.length,
      "deliveries",
      "persisted_deliveries",
      "sum",
    ),
    player_receipt: delivery(received),
    effective_exposure: metric(
      rows.filter((d) => d.observations.some((o) => o.metrics.exposed)).length,
      received,
      rows.length,
      "fraction",
      "deliveries_with_player_receipt",
    ),
    measurable_playback: metric(
      rows.filter((d) => d.observations.some((o) => o.metrics.playback_observed)).length,
      received,
      rows.length,
      "fraction",
      "deliveries_with_player_receipt",
    ),
    qualified_view: metric(
      measured.filter((o) => o.qualified).length,
      measured.length,
      obs.length,
      "fraction",
      "measurable_observations",
    ),
    effective_time_ms: metric(
      measured.reduce((n, o) => n + o.effective_ms!, 0),
      measured.length,
      obs.length,
      "milliseconds",
      "measurable_observations",
      "sum",
    ),
    unique_duration_ms: metric(
      retention.reduce((n, o) => n + o.unique_watched_ms!, 0),
      retention.length,
      obs.length,
      "milliseconds",
      "observations_with_known_duration",
      "sum",
    ),
    mean_retention: metric(
      retention.reduce((n, o) => n + o.watched_fraction!, 0),
      retention.length,
      obs.length,
      "fraction",
      "observations_with_known_duration",
    ),
    quick_skip: metric(
      eligible.filter((o) => o.quick_skip).length,
      eligible.length,
      obs.length,
      "fraction",
      "reliably_closed_exposed_played_known_duration",
    ),
    technical_failure: episode(obs.filter((o) => o.technical_failure_observed).length),
    reliable_closure: episode(obs.filter((o) => o.reliable_closure).length),
    passed_without_measurable_playback: episode(
      obs.filter((o) => o.passed_without_measurable_playback).length,
    ),
    milestones: Object.fromEntries(
      [25, 50, 75, 100].map((m) => [
        m,
        metric(
          retention.filter((o) => o.milestones!.includes(m)).length,
          retention.length,
          obs.length,
          "fraction",
          "observations_with_known_duration",
        ),
      ]),
    ),
    actions: Object.fromEntries(
      ["unmute", "pause", "repeat", "ended"].map((k) => [
        k,
        metric(
          obs.reduce((n, o) => n + (o.events[k] ?? 0), 0),
          obs.length,
          obs.length,
          "events",
          "received_observations",
          "sum",
        ),
      ]),
    ),
    linked_results: Object.fromEntries(
      (["profile", "save", "useful", "whatsapp"] as const).map((k) => [
        k,
        metric(
          rows.reduce((n, d) => n + d.results[k], 0),
          rows.length,
          rows.length,
          "events",
          "persisted_deliveries_with_linkable_exposure",
          "sum",
        ),
      ]),
    ),
  };
  return {
    metrics,
    coverage: {
      delivered_without_receipt: rows.length - received,
      received_without_exposure: obs.filter((o) => !o.exposed).length,
      exposed_without_measurable_playback: obs.filter((o) => o.exposed && !o.playback_observed)
        .length,
      playback_without_reliable_closure: obs.filter(
        (o) => o.playback_observed && !o.reliable_closure,
      ).length,
      partial_observations: obs.filter((o) => o.status === "partial_measurement").length,
      unrecorded_deliveries: null,
      unrecorded_deliveries_reason: "no_durable_loss_counter",
      total_population: null,
      total_population_reason: "unconsented_and_uninstrumented_population_unknown",
    },
  };
}
