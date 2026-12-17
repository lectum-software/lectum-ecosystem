import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertApprovalTime,
  EDITORIAL_SHEET,
  type EditorialSnapshot,
  importSchema,
  snapshotHash,
} from "./policy";
import { applyEditorialAuthor } from "./public-author";

const snapshot: EditorialSnapshot = {
  source_id: "post-1",
  approval: "Aprovado",
  approved_at: "2026-12-10T06:00:00-03:00",
  public_name: "Carla",
  avatar_url: "https://example.invalid/avatar.jpg",
  title: "Como cuidar de mim?",
  content: "Gostaria de entender melhor o que sinto.",
  community_slug: "autocuidado",
  scheduled_at: "2026-12-10T21:00:00-03:00",
  timezone: "America/Sao_Paulo",
};
test("approval accepts explicit offsets, rejects unapproved, duplicate and invalid rows", () => {
  assert.ok(importSchema.safeParse({ spreadsheet_id: EDITORIAL_SHEET, posts: [snapshot] }).success);
  for (const posts of [
    [{ ...snapshot, approval: "Pendente" }],
    [snapshot, snapshot],
    [{ ...snapshot, scheduled_at: "10/12/2026 21:00" }],
  ])
    assert.equal(importSchema.safeParse({ spreadsheet_id: EDITORIAL_SHEET, posts }).success, false);
  assert.doesNotThrow(() => assertApprovalTime(snapshot, new Date("2026-12-10T12:00:00Z")));
  assert.throws(() => assertApprovalTime(snapshot, new Date("2026-12-11T00:00:00Z")));
  assert.throws(() => assertApprovalTime(snapshot, new Date("2026-12-10T08:59:00Z")));
});
test("revision changes with public content or time but not equivalent timezone representation", () => {
  assert.equal(
    snapshotHash(snapshot),
    snapshotHash({ ...snapshot, scheduled_at: "2026-12-11T00:00:00Z" }),
  );
  for (const next of [
    { ...snapshot, public_name: "Juliana" },
    { ...snapshot, avatar_url: "https://example.invalid/new.jpg" },
    { ...snapshot, content: "Um conteúdo diferente." },
    { ...snapshot, scheduled_at: "2026-12-11T01:00:00Z" },
  ])
    assert.notEqual(snapshotHash(snapshot), snapshotHash(next));
});
test("editorial identity is fixed per post while ordinary and anonymous identity is preserved", () => {
  const author = { id: "internal", name: "Changed account", avatar: "changed.jpg" };
  const post = {
    id: "one",
    anonymous: false,
    editorial_name: "Carla",
    editorial_avatar: "carla.jpg",
    author: { deleted: false, role: "paciente" },
  };
  assert.deepEqual(applyEditorialAuthor(author, post), {
    id: "editorial-one",
    name: "Carla",
    avatar: "carla.jpg",
  });
  assert.equal(applyEditorialAuthor(author, { ...post, editorial_name: null }), author);
  assert.equal(applyEditorialAuthor(author, { ...post, anonymous: true }), author);
  assert.equal(
    applyEditorialAuthor(author, { ...post, author: { deleted: true, role: "paciente" } }),
    author,
  );
});

test("anonymous names accept accents, case and spaces; named posts accept an empty photo", async () => {
  const { isAnonymousName, snapshotSchema } = await import("./policy");
  for (const name of ["Anonimo", "Anônimo", " ANÔNIMO ", "anonimo", "Ano\u0302nimo"]) {
    assert.equal(isAnonymousName(name), true);
    assert.ok(snapshotSchema.safeParse({ ...snapshot, public_name: name, avatar_url: "" }).success);
  }
  for (const name of ["Ana Clara", "Anonimo Silva", "Anônima", ""])
    assert.equal(isAnonymousName(name), false);
  assert.equal(snapshotSchema.safeParse({ ...snapshot, avatar_url: "" }).success, true);
  assert.equal(snapshotSchema.safeParse({ ...snapshot, avatar_url: "broken" }).success, false);
});

test("named editorial author without a photo never falls back to the internal account", () => {
  const author = { id: "internal", name: "Lectum", avatar: "internal.jpg" };
  for (const editorial_avatar of [null, undefined, ""]) {
    assert.deepEqual(
      applyEditorialAuthor(author, {
        id: "named-no-photo",
        anonymous: false,
        editorial_name: "Bianca Mariano",
        editorial_avatar,
        author: { deleted: false, role: "paciente" },
      }),
      { id: "editorial-named-no-photo", name: "Bianca Mariano", avatar: null },
    );
  }
});
