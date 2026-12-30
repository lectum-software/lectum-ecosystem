# Profile visibility lifecycle

Status: implemented and validated locally; production rollout pending.

Track visibility intervals separately from result history. Profile row locks serialize hiding, scheduling and reactivation. Queue ranking discounts hidden intervals after its current result-round anchor; no result timestamps or original positions are rewritten.

Additive tables retain pause and manager event history. Return schedules carry a revision; stale modal saves cannot overwrite a newer pause. Manual activation cancels pending work. Jobs start disabled and recheck owner eligibility under lock. In-app notifications are durable; SMTP ambiguous sends require review rather than blind retries.

An additive PostgreSQL trigger records every change of published visibility, including writers from an older application version during rollout. It closes open intervals and cancels pending schedules on manual activation. Profiles already hidden before migration are observed from their first preference change, without invented historical dates. Inactive owners are removed from pending work so they cannot starve the queue.

Use the existing editor, notification delivery storage and transactional email template. No new packages. Approved local preview substitutes for unavailable Builder access. Date-only return uses America/Sao_Paulo civil time, at 09:00; UI does not show a timezone label.

Rollout: additive migration, backend, frontend; inspect pending jobs before enabling. Rollback disables worker first and restores application versions without dropping history tables. No destructive backfill or inferred historical pauses.

Read-only rollout check in the backend container: `cd /app`, then `node dist/operations/profile-visibility/status.js`. Confirm pending/due counts and delivery states before setting `PROFILE_VISIBILITY_RETURNS_ENABLED=true` and redeploying the backend. Missing/false keeps automatic reminders and returns off; owner hide/edit/manual return remains available. This flag is independent of video distribution flags.

Validation evidence: isolated PostgreSQL integration covers owner isolation, stale revisions, invalid dates, trigger intervals, cancellation, duplicate worker execution, blocked and successful auto return, and removal/return to the queue. Local browser fixtures at 390px/1280px cover actual UI controls with all outside requests blocked. No SMTP delivery was sent in these tests; delivery receipts are not inferred from accepted SMTP sends.
