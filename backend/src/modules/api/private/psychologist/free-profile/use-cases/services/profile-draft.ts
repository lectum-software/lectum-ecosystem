import { z } from "zod";
import { error, msg } from "@/helpers/translate";
import prisma from "@/infra/database/prisma";
import type { IFreeProfessionalProfileShowDTO } from "../../DTOs/IFreeProfileDTO";
import { FreeProfileRepository } from "../../repositories/FreeProfileRepository";

// A draft preserves incomplete input privately; it never overwrites verified identity or public fields.
const text = z.string().max(2000);
const list = z.array(z.string().max(160)).max(100);
export const profileDraftSchema = z.object({
  cpf: text.optional(),
  crp_region: text.optional(),
  crp_number: text.optional(),
  social_sharing_authorized: z.boolean(),
  instagram_collaboration: z.boolean(),
  instagram_username: text,
  professional_first_name: text,
  professional_last_name: text,
  gender: text,
  race_color: text.nullable(),
  religion: text.nullable(),
  birthdate: text,
  countryCode: text,
  whatsapp: text,
  headline: text,
  bio: text,
  modality: z.enum(["", "online", "presencial", "hibrido"]),
  languages: list,
  target_audience: list,
  available_days: list,
  specialty_ids: list,
  service_ids: list,
  approach_ids: list,
  discount_first_session: z.boolean(),
  social_value: z.boolean(),
  accepts_insurance: z.boolean(),
  show_experience_tag: z.boolean(),
  academic_formations: z
    .array(
      z.object({
        title: text,
        institution: text,
        graduation_year: text,
        start_year: text.optional(),
        ongoing: z.boolean().optional(),
      }),
    )
    .max(5),
  address_street: text,
  address_number: text,
  address_complement: text,
  address_district: text,
  address_zip: text,
  address_city: text,
  address_state: text,
});

export async function saveDraft(data: IFreeProfessionalProfileShowDTO & { b: unknown }) {
  if (data.auth.role !== "psicologo" || !data.auth.id)
    return { status: 403, ...error("role_not_authorized", {}) };
  const parsed = profileDraftSchema.safeParse(data.b);
  if (!parsed.success) return { status: 400, ...error("invalid_structure", {}) };
  const saved = await prisma.psychologist_profile.updateMany({
    where: { user_id: data.auth.id, deleted: false },
    data: { editing_draft: parsed.data, published: false },
  });
  if (!saved.count)
    return { status: 404, ...error("not_found", { model: "psychologist_profile" }) };
  return {
    status: 200,
    ...msg("professional_profile_updated", {}),
    data: await new FreeProfileRepository().show(data.auth.id),
  };
}

export async function hideProfile(data: IFreeProfessionalProfileShowDTO) {
  if (data.auth.role !== "psicologo" || !data.auth.id)
    return { status: 403, ...error("role_not_authorized", {}) };
  const saved = await prisma.psychologist_profile.updateMany({
    where: { user_id: data.auth.id, deleted: false },
    data: { published: false },
  });
  if (!saved.count)
    return { status: 404, ...error("not_found", { model: "psychologist_profile" }) };
  return {
    status: 200,
    ...msg("professional_profile_updated", {}),
    data: await new FreeProfileRepository().show(data.auth.id),
  };
}
