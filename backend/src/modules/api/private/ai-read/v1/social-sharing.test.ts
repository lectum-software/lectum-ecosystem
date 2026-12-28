import assert from "node:assert/strict";
import { test } from "node:test";
import { reuseAuthorization, socialSharing } from "./repositories/social-sharing";

const base = {
  social_sharing_authorized: false,
  instagram_collaboration_requested: false,
  instagram_username: null as string | null,
  social_sharing_confirmed_at: null as Date | null,
};
test("social sharing distinguishes unanswered, refusal and authorization; only exposes requested handle", () => {
  const pending = socialSharing(base);
  assert.equal(pending.state, "not_answered");
  assert.equal(pending.authorized, null);
  assert.equal(socialSharing({ ...base, social_sharing_authorized: true }).authorized, null);
  const saved = { ...base, social_sharing_confirmed_at: new Date("2026-12-28T15:00:00Z") };
  assert.equal(socialSharing(saved).state, "refused");
  const accepted = socialSharing({
    ...saved,
    social_sharing_authorized: true,
    instagram_collaboration_requested: true,
    instagram_username: "psi.exemplo",
  });
  assert.equal(accepted.instagram_username, "psi.exemplo");
  assert.equal(accepted.confirmed_at, "2026-12-28T12:00:00-03:00");
  assert.equal(accepted.instagram_ownership_verified, false);
  assert.equal(socialSharing({ ...saved, instagram_username: "stale" }).instagram_username, null);
  assert.equal(
    socialSharing({
      ...saved,
      social_sharing_authorized: true,
      instagram_collaboration_requested: true,
      instagram_username: "https://evil.test",
    }).instagram_username,
    null,
  );
  assert.equal(reuseAuthorization(pending, true), null);
  assert.equal(reuseAuthorization(accepted, null), true);
  assert.equal(reuseAuthorization(accepted, false), false);
  assert.equal(reuseAuthorization(socialSharing(saved), true), false);
});
