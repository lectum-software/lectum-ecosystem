import type { DirectoryPsychologistProfile } from "@/api/generator/types/directory";
import type { FreeProfessionalProfile } from "@/api/generator/types/free-profile";
import { type FreeProfileForm, toWhatsappPhoneE164 } from "../use-form";

export function buildProfilePreview(
  data: FreeProfessionalProfile,
  values: FreeProfileForm,
  media: {
    avatar?: string | null;
    cover?: string | null;
    video?: string | null;
    poster?: string | null;
  } = {},
  base?: DirectoryPsychologistProfile,
): DirectoryPsychologistProfile {
  const phone = toWhatsappPhoneE164(values.whatsapp, values.countryCode);
  const select = (kind: "specialties" | "services" | "approaches", ids: string[]) =>
    data.catalogs[kind].filter((item) => ids.includes(item.id));
  return {
    rating_avg: 0,
    rating_count: 0,
    reviews_publicly_visible: true,
    formation_years: null,
    favorited: false,
    followed: false,
    ...base,
    id: data.user.id,
    private_preview: true,
    preview_hidden: !data.profile.published || !data.activation.active,
    name:
      [values.professional_first_name, values.professional_last_name].filter(Boolean).join(" ") ||
      data.user.name,
    whatsapp_name: values.professional_first_name,
    avatar: media.avatar ?? data.user.avatar,
    cover_image_url: media.cover ?? data.profile.cover_image_url,
    headline: values.headline,
    bio: values.bio,
    video_url: media.video ?? data.profile.video_url,
    video_cover_url: media.poster ?? data.profile.video_cover_url,
    crp:
      values.crp_region && values.crp_number
        ? `${values.crp_region.replace(/\D/g, "").padStart(2, "0")}/${values.crp_number}`
        : data.profile.crp,
    regional_crp: values.crp_region,
    registration_number: values.crp_number,
    gender: values.gender,
    modality: values.modality,
    languages: values.languages,
    verified:
      !data.plan.is_free &&
      Boolean(data.profile.cfp_verified_at || data.profile.crp_status === "aprovado"),
    available_today: values.available_days.includes(
      ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"][new Date().getDay()],
    ),
    discount_first_session: values.discount_first_session,
    social_value: values.social_value,
    accepts_insurance: values.accepts_insurance,
    show_experience_tag: values.show_experience_tag,
    whatsapp_url: phone ? `https://wa.me/${phone.replace(/\D/g, "")}` : null,
    whatsapp_available: Boolean(phone),
    specialties: select("specialties", values.specialty_ids),
    services: select("services", values.service_ids),
    approaches: select("approaches", values.approach_ids),
    target_audience: values.target_audience,
    address_city: values.address_city,
    address_state: values.address_state,
    academic_formations: values.academic_formations.filter(
      (item) => item.title || item.institution,
    ),
  };
}
