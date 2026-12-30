import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

test("rascunho privado e ocultação ficam restritos ao proprietário", {
  skip: process.env.PROFILE_UX_LOCAL_INTEGRATION !== "1",
}, async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.port, "55469");
  assert.equal(url.pathname, "/lectum_profile_ux");
  const { default: prisma } = await import("@/infra/database/prisma");
  const { saveDraft, hideProfile, profileDraftSchema } = await import("./profile-draft");
  const { z } = await import("zod");
  const suffix = randomUUID();
  const ids: string[] = [];
  try {
    const owner = await prisma.user.create({
      data: {
        name: "Fixture privada",
        email: `owner-${suffix}@example.invalid`,
        role: "psicologo",
        psychologist_profile: {
          create: { headline: "Texto publicado", published: true, cpf: "12345678901" },
        },
      },
    });
    ids.push(owner.id);
    const other = await prisma.user.create({
      data: {
        name: "Outro fixture",
        email: `other-${suffix}@example.invalid`,
        role: "psicologo",
        psychologist_profile: { create: { published: true } },
      },
    });
    ids.push(other.id);
    const draft = Object.fromEntries(
      Object.entries(profileDraftSchema.shape).map(([key, schema]) => [
        key,
        schema instanceof z.ZodBoolean ? false : schema instanceof z.ZodArray ? [] : "",
      ]),
    );
    draft.headline = "x";
    draft.published = true;
    draft.cpf = "99999999999";
    const saved = await saveDraft({ auth: owner, b: draft });
    assert.equal(saved.status, 200);
    const row = await prisma.psychologist_profile.findUniqueOrThrow({
      where: { user_id: owner.id },
    });
    assert.equal(row.headline, "Texto publicado");
    assert.equal(row.published, false);
    assert.equal(row.cpf, "12345678901");
    assert.equal((row.editing_draft as Record<string, unknown>).headline, "x");
    assert.equal((row.editing_draft as Record<string, unknown>).cpf, "99999999999");
    assert.equal(Object.hasOwn(row.editing_draft as object, "published"), false);
    assert.equal(
      (await prisma.psychologist_profile.findUniqueOrThrow({ where: { user_id: other.id } }))
        .published,
      true,
    );
    assert.equal((await hideProfile({ auth: { ...owner, role: "paciente" } })).status, 403);
    assert.equal((await hideProfile({ auth: other })).status, 200);
    assert.equal((await saveDraft({ auth: owner, b: {} })).status, 400);
  } finally {
    await prisma.user.deleteMany({
      where: { id: { in: ids }, email: { endsWith: `${suffix}@example.invalid` } },
    });
    await prisma.$disconnect();
  }
});
