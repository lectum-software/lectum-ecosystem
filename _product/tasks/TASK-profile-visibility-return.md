# Profile visibility return

Status: implemented and validated locally; production rollout pending. User approved preview v4 on 2026-12-30 and authorized production after validation.

## Scope
- Hide immediately; optional reason dialog only after success.
- Three reasons; all accept an optional return date; Other also accepts optional text.
- Automatic return or reminder at chosen date. No date: 30-day reminder only for full agenda/vacation.
- Closing never saves or reactivates; Save requires a reason.
- Hidden: reason, date, edit/cancel and activate only in upper block. Visible: lower control.
- Pause queue waiting without removing content, result credit or changing subscriptions.
- Persist manager history and notification delivery status.

## Acceptance
- [x] API ownership, stale writes, cancellation and dates tested.
- [x] Queue pause and hidden candidate exclusion tested.
- [x] Job eligibility, cancellation and deliveries tested.
- [x] UI verified at 390px and desktop with approved copy.
- [x] Additive migration applied locally; checks/builds pass.
- [ ] Local commit, reviewed PR, production smoke.

## Deployment
Backend migration first, frontend second. Return worker defaults disabled. Inspect pending schedules before enabling. No subscription effects. User confirmed disabled preview/homolog deploy triggers and database backup on 2026-12-30.

Local evidence: PostgreSQL at 127.0.0.1:55469/lectum_profile_ux; five policy/integration tests passed, including concurrent auto return, stale email suppression and ambiguous-send recovery with an injected test-only transport. Actual application browser fixtures passed at 390px/1280px with outside requests blocked. Backend and frontend builds passed at 0.1.1058. Compiled backend health/ready returned 200 and unauthenticated visibility mutation returned 401. Production before rollout: backend/frontend 0.1.1056, health/ready 200.

Current provider-browser access is unavailable (kernel assets initialization failure). Do not describe a Git merge as a completed production deployment; confirm deployed versions and worker activation separately.
