import { type FreeProfileForm, fields, freeProfileSchema } from "../use-form";

export type ProfileChecklistItem = {
  target: keyof FreeProfileForm | "profile_video" | "profile_avatar" | "profile_cover";
  label: string;
};

const labels: Partial<Record<keyof FreeProfileForm, string>> = {
  specialty_ids: "Especialidades",
  service_ids: "Serviços",
  approach_ids: "Abordagens",
  target_audience: "Público",
  languages: "Idiomas",
  academic_formations: "Formação acadêmica",
  countryCode: "País do WhatsApp",
};

export function getProfileChecklist(
  values: FreeProfileForm,
  media: { video: boolean; avatar: boolean; cover: boolean },
) {
  const required: ProfileChecklistItem[] = [];
  const result = freeProfileSchema.safeParse(values);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const target = issue.path[0] as keyof FreeProfileForm;
      if (required.some((item) => item.target === target)) continue;
      const field = fields.find((item) => item.name === target);
      required.push({ target, label: String(field?.label || labels[target] || issue.message) });
    }
  }
  if (!media.video) required.push({ target: "profile_video", label: "Vídeo de apresentação" });
  const recommended: ProfileChecklistItem[] = [];
  if (!media.avatar) recommended.push({ target: "profile_avatar", label: "Foto de perfil" });
  if (!values.headline.trim()) recommended.push({ target: "headline", label: "Bio" });
  if (!values.bio.trim()) recommended.push({ target: "bio", label: "Sobre você" });
  if (!media.cover) recommended.push({ target: "profile_cover", label: "Adicionar capa" });
  if (
    !values.academic_formations.some(
      (item) => item.title || item.institution || item.graduation_year,
    )
  ) {
    recommended.push({ target: "academic_formations", label: "Formação acadêmica" });
  }
  return { required, recommended };
}
