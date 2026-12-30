import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { socialSharingData, socialSharingSchema } from "./profile-social-sharing";

describe("preferências de compartilhamento social", () => {
  it("não altera preferências com payload legado", () =>
    assert.deepEqual(socialSharingData(null), {}));
  it("recusa explícita confirma sem exigir Instagram", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    const input = socialSharingSchema.parse({
      authorized: false,
      instagram_collaboration: false,
      instagram_username: null,
    });
    assert.deepEqual(socialSharingData(input, now), {
      social_sharing_authorized: false,
      instagram_collaboration_requested: false,
      instagram_username: null,
      social_sharing_confirmed_at: now,
    });
  });
  it("permite redes sociais sem colaboração e sem arroba", () =>
    assert.equal(
      socialSharingSchema.safeParse({
        authorized: true,
        instagram_collaboration: false,
        instagram_username: null,
      }).success,
      true,
    ));
  it("normaliza somente usuário seguro para colaboração", () => {
    const value = socialSharingSchema.parse({
      authorized: true,
      instagram_collaboration: true,
      instagram_username: " @Psi.Exemplo ",
    });
    assert.equal(socialSharingData(value).instagram_username, "psi.exemplo");
    for (const username of [
      "psi.exemplo",
      "https://instagram.com/psi.exemplo",
      "https://www.instagram.com/psi.exemplo/?utm_source=test",
      "instagram.com/psi.exemplo",
    ]) {
      const parsed = socialSharingSchema.parse({ ...value, instagram_username: username });
      assert.equal(socialSharingData(parsed).instagram_username, "psi.exemplo");
    }
    for (const username of [
      "",
      "@",
      "https://instagram.com.evil.invalid/user",
      "https://evil.invalid/user",
      "https://instagram.com/p/123",
      "https://user:password@instagram.com/user",
      "user/other",
      "u..x",
      "x".repeat(31),
      "user?next=bad",
      "user@evil.com",
    ])
      assert.equal(
        socialSharingSchema.safeParse({ ...value, instagram_username: username }).success,
        false,
        username,
      );
  });
  it("recusa consentimento parcial, string booleana e colaboração sem autorização", () => {
    for (const value of [
      { authorized: true },
      { authorized: "true", instagram_collaboration: false, instagram_username: null },
      { authorized: false, instagram_collaboration: true, instagram_username: "user" },
    ])
      assert.equal(socialSharingSchema.safeParse(value).success, false);
  });
});
