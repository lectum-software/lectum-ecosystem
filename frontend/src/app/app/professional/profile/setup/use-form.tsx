import { z } from "zod";
import type {
  FreeProfessionalProfile,
  FreeProfileCatalogItem,
} from "@/api/generator/types/free-profile";
import { onlyDigits } from "@/components/controllers/utils";
import { type Field, type FieldOption, useFormList } from "@/hooks/form";
import { toBirthdateInput, toBirthdateIso } from "@/utils/birthdate";
import {
  COUNTRY_CALLING_CODE_OPTIONS,
  findCountryCallingCode,
} from "@/utils/country-calling-codes";
import {
  isNationalPhoneLengthValid,
  toWhatsappPhoneE164,
  toWhatsappPhoneInput,
} from "@/utils/phone-number";
import {
  normalizeProfessionalDisplayName,
  normalizeProfessionalNamePart,
} from "@/utils/professional-name";
import { instagramProfileUrl } from "@/utils/profile-social-sharing";
import {
  CRP_REGION_OPTIONS,
  GENDER_OPTIONS,
  MODALITY_OPTIONS,
  RACE_COLOR_OPTIONS,
  RELIGION_OPTIONS,
  STATE_OPTIONS,
} from "./options";

export type AcademicFormationForm = {
  title: string;
  institution: string;
  graduation_year: string;
  start_year?: string;
  ongoing?: boolean;
};

export type FreeProfileForm = {
  social_sharing_authorized: boolean;
  instagram_collaboration: boolean;
  instagram_username: string;
  professional_first_name: string;
  professional_last_name: string;
  gender: string;
  race_color: string | null;
  religion: string | null;
  cpf: string;
  birthdate: string;
  crp_region: string;
  crp_number: string;
  countryCode: string;
  whatsapp: string;
  headline: string;
  bio: string;
  modality: "online" | "presencial" | "hibrido" | "";
  languages: string[];
  published: boolean;
  discount_first_session: boolean;
  social_value: boolean;
  accepts_insurance: boolean;
  show_experience_tag: boolean;
  academic_formations: AcademicFormationForm[];
  address_street: string;
  address_number: string;
  address_complement: string;
  address_district: string;
  address_zip: string;
  address_city: string;
  address_state: string;
  specialty_ids: string[];
  service_ids: string[];
  approach_ids: string[];
  target_audience: string[];
  available_days: string[];
};

export { toBirthdateIso } from "@/utils/birthdate";
export { toWhatsappPhoneE164, toWhatsappPhoneInput };

const isValidBirthdate = (value: string) => Boolean(toBirthdateIso(value));

const requiredText = (message: string) => z.string({ error: message }).trim().min(1, message);

const optionalText = (max: number, message: string) =>
  z.string({ error: message }).trim().max(max, message).nullable();

const stringArray = (message: string) => z.array(z.string(), { error: message });

export const freeProfileSchema = z
  .object({
    social_sharing_authorized: z.boolean(),
    instagram_collaboration: z.boolean(),
    instagram_username: z.string(),
    professional_first_name: requiredText("Nome é obrigatório")
      .min(2, "Informe seu nome")
      .max(80, "O nome deve ter no máximo 80 caracteres"),
    professional_last_name: requiredText("Sobrenome é obrigatório").max(
      120,
      "O sobrenome deve ter no máximo 120 caracteres",
    ),
    gender: requiredText("Gênero é obrigatório").max(
      40,
      "O gênero deve ter no máximo 40 caracteres",
    ),
    race_color: optionalText(40, "Raça/cor deve ter no máximo 40 caracteres"),
    religion: optionalText(80, "Religião deve ter no máximo 80 caracteres"),
    cpf: requiredText("CPF é obrigatório").refine(
      (value) => onlyDigits(value).length === 11,
      "Informe um CPF válido",
    ),
    birthdate: z
      .string({ error: "Data de nascimento é obrigatória" })
      .trim()
      .min(1, "Data de nascimento é obrigatória")
      .refine(isValidBirthdate, "Informe uma data de nascimento válida"),
    crp_region: requiredText("Regional do CRP é obrigatória").max(120, "Regional muito longa"),
    crp_number: requiredText("Nº Registro CRP é obrigatório").max(40, "Registro muito longo"),
    countryCode: requiredText("País é obrigatório"),
    whatsapp: requiredText("WhatsApp profissional é obrigatório"),
    headline: z
      .string({ error: "Bio deve ser um texto válido" })
      .trim()
      .max(120, "A bio curta deve ter no máximo 120 caracteres")
      .refine((value) => value.length === 0 || value.length >= 3, {
        message: "Informe uma bio com pelo menos 3 caracteres",
      }),
    bio: z
      .string({ error: "Apresentação deve ser um texto válido" })
      .trim()
      .max(2000, "A apresentação deve ter no máximo 2000 caracteres")
      .refine((value) => value.length === 0 || value.length >= 20, {
        message: "Escreva uma apresentação com pelo menos 20 caracteres",
      }),
    modality: z
      .enum(["online", "presencial", "hibrido", ""], {
        error: "Modalidade é obrigatória",
      })
      .refine((value) => value !== "", "Modalidade é obrigatória"),
    languages: stringArray("Idiomas devem estar em uma lista válida").min(
      1,
      "Selecione ao menos um idioma",
    ),
    published: z.boolean({ error: "Visibilidade do perfil deve ser informada" }),
    discount_first_session: z.boolean({ error: "Informe se oferece desconto na primeira sessão" }),
    social_value: z.boolean({ error: "Informe se oferece valor social" }),
    accepts_insurance: z.boolean({ error: "Informe se aceita convênios" }),
    show_experience_tag: z.boolean({ error: "Informe se deseja exibir tempo de experiência" }),
    academic_formations: z
      .array(
        z
          .object({
            title: z
              .string({ error: "Título deve ser um texto válido" })
              .trim()
              .max(160, "O título deve ter no máximo 160 caracteres"),
            institution: z
              .string({ error: "Instituição deve ser um texto válido" })
              .trim()
              .max(160, "A instituição deve ter no máximo 160 caracteres"),
            graduation_year: z
              .string({ error: "Ano de formação deve ser um texto válido" })
              .trim()
              .max(20, "O ano de formação deve ter no máximo 20 caracteres"),
            start_year: z.string().optional(),
            ongoing: z.boolean().optional(),
          })
          .superRefine((item, ctx) => {
            if (
              !item.title &&
              !item.institution &&
              !item.graduation_year &&
              !item.start_year &&
              !item.ongoing
            )
              return;
            for (const field of ["title", "institution"] as const) {
              if (!item[field])
                ctx.addIssue({
                  code: "custom",
                  path: [field],
                  message: "Complete a formação ou remova este item",
                });
            }
            for (const field of ["start_year", "graduation_year"] as const) {
              const year = item[field];
              if (field === "graduation_year" && item.ongoing) continue;
              if (!year && field === "start_year" && !item.ongoing) continue;
              if (
                !year ||
                !/^\d{4}$/.test(year) ||
                Number(year) < 1950 ||
                Number(year) > new Date().getFullYear()
              )
                ctx.addIssue({
                  code: "custom",
                  path: [field],
                  message: `Informe um ano entre 1950 e ${new Date().getFullYear()}`,
                });
            }
            if (
              !item.ongoing &&
              item.start_year &&
              item.graduation_year &&
              Number(item.start_year) > Number(item.graduation_year)
            )
              ctx.addIssue({
                code: "custom",
                path: ["graduation_year"],
                message: "Conclusão deve ser igual ou posterior ao início",
              });
          }),
        { error: "Formações acadêmicas devem ser informadas em uma lista válida" },
      )
      .max(5, "Adicione no máximo 5 formações"),
    address_street: z
      .string({ error: "Logradouro deve ser um texto válido" })
      .trim()
      .max(160, "O logradouro deve ter no máximo 160 caracteres"),
    address_number: z
      .string({ error: "Número deve ser um texto válido" })
      .trim()
      .max(40, "O número deve ter no máximo 40 caracteres"),
    address_complement: z
      .string({ error: "Complemento deve ser um texto válido" })
      .trim()
      .max(80, "O complemento deve ter no máximo 80 caracteres"),
    address_district: z
      .string({ error: "Bairro deve ser um texto válido" })
      .trim()
      .max(120, "O bairro deve ter no máximo 120 caracteres"),
    address_zip: z
      .string({ error: "CEP deve ser um texto válido" })
      .trim()
      .max(20, "O CEP deve ter no máximo 20 caracteres"),
    address_city: requiredText("Cidade é obrigatória").max(
      120,
      "A cidade deve ter no máximo 120 caracteres",
    ),
    address_state: requiredText("Estado é obrigatório")
      .min(2, "Estado é obrigatório")
      .max(2, "O estado deve ter no máximo 2 caracteres"),
    specialty_ids: stringArray("Especialidades devem estar em uma lista válida").min(
      1,
      "Especialidade é obrigatória",
    ),
    service_ids: stringArray("Serviços devem estar em uma lista válida").min(
      1,
      "Serviço é obrigatório",
    ),
    approach_ids: stringArray("Abordagem é obrigatória").min(1, "Abordagem é obrigatória"),
    target_audience: stringArray("Público atendido é obrigatório").min(
      1,
      "Público atendido é obrigatório",
    ),
    available_days: stringArray("Dias disponíveis devem estar em uma lista válida"),
  })
  .superRefine((data, context) => {
    if (
      data.social_sharing_authorized &&
      data.instagram_collaboration &&
      !instagramProfileUrl(data.instagram_username)
    ) {
      context.addIssue({
        code: "custom",
        path: ["instagram_username"],
        message: "Informe um @ válido do Instagram",
      });
    }
    const name = [
      normalizeProfessionalNamePart(data.professional_first_name),
      normalizeProfessionalNamePart(data.professional_last_name),
    ]
      .filter(Boolean)
      .join(" ");

    if (name.length > 160) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Nome e sobrenome devem ter juntos no máximo 160 caracteres",
        path: ["professional_last_name"],
      });
    }

    if (!onlyDigits(data.whatsapp)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "WhatsApp profissional é obrigatório",
        path: ["whatsapp"],
      });
      return;
    }

    if (!isNationalPhoneLengthValid(data.whatsapp, data.countryCode)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Informe um WhatsApp válido",
        path: ["whatsapp"],
      });
    }
  });

type ProfileCatalogFieldOptions = {
  genderOptions?: FieldOption[];
  raceColorOptions?: FieldOption[];
  religionOptions?: FieldOption[];
};

export const createFields = ({
  genderOptions = GENDER_OPTIONS,
  raceColorOptions = RACE_COLOR_OPTIONS,
  religionOptions = RELIGION_OPTIONS,
}: ProfileCatalogFieldOptions = {}) =>
  [
    {
      name: "instagram_username",
      field: "input",
      label: "Seu Instagram",
      placeholder: "@seu.usuario",
      autoComplete: "off",
    },
    {
      name: "professional_first_name",
      field: "input",
      label: "Nome",
      placeholder: "Ex.: Roberto",
      after: (
        <span className="mt-1 block text-xs font-normal leading-5 text-muted">
          Esse nome aparece no botão de WhatsApp do seu perfil.
        </span>
      ),
      required: true,
      autoComplete: "given-name",
    },
    {
      name: "professional_last_name",
      field: "input",
      label: "Sobrenome",
      placeholder: "Ex.: Silva",
      required: true,
      autoComplete: "family-name",
    },
    {
      name: "gender",
      field: "select",
      label: "Gênero",
      placeholder: "Selecione seu gênero",
      options: genderOptions,
      required: true,
    },
    {
      name: "race_color",
      field: "select",
      label: "Raça/Cor",
      placeholder: "Selecione sua raça/cor",
      options: raceColorOptions,
    },
    {
      name: "religion",
      field: "select",
      label: "Religião",
      placeholder: "Selecione sua religião",
      options: religionOptions,
    },
    {
      name: "cpf",
      field: "cpf",
      label: "CPF",
      placeholder: "000.000.000-00",
      required: true,
      autoComplete: "off",
    },
    {
      name: "birthdate",
      field: "calendar",
      label: "Data de Nascimento",
      placeholder: "00/00/0000",
      required: true,
      autoComplete: "bday",
      dateDisplayFormat: "pt-BR",
    },
    {
      name: "crp_region",
      field: "select",
      label: "Regional do CRP",
      placeholder: "Selecione a regional",
      options: CRP_REGION_OPTIONS,
      required: true,
    },
    {
      name: "crp_number",
      field: "input",
      label: "Nº Registro CRP",
      placeholder: "000000",
      required: true,
    },
    {
      name: "whatsapp",
      field: "phone",
      label: "WhatsApp profissional",
      placeholder: "(00) 00000-0000",
      countryCodeClassName: "w-32 min-w-32 shrink-0 px-2 py-0.5",
      countryCodeName: "countryCode",
      countryCodeOptions: COUNTRY_CALLING_CODE_OPTIONS,
      required: true,
      autoComplete: "tel",
    },
    {
      name: "headline",
      field: "input",
      label: "Bio",
      placeholder: "Ex.: Especialista em Relacionamentos",
      description:
        "Breve, como a bio do Instagram. Aparece no seu perfil e no vídeo de apresentação.",
      max: 120,
      showCounter: true,
    },
    {
      name: "bio",
      field: "textarea",
      label: "Sobre você",
      description: "Texto completo do perfil",
      placeholder: "Conte sobre sua trajetória, experiência e como você ajuda seus pacientes.",
      rows: 6,
    },
    {
      name: "modality",
      field: "select",
      label: "Modalidades",
      required: true,
      options: MODALITY_OPTIONS,
    },
    {
      name: "address_street",
      field: "input",
      label: "Logradouro",
      placeholder: "Ex.: Rua das Flores",
    },
    {
      name: "address_number",
      field: "input",
      label: "Número",
      placeholder: "123",
    },
    {
      name: "address_complement",
      field: "input",
      label: "Complemento",
      placeholder: "Apto 42",
    },
    {
      name: "address_district",
      field: "input",
      label: "Bairro",
      placeholder: "Centro",
    },
    {
      name: "address_zip",
      field: "input",
      label: "CEP",
      placeholder: "00000-000",
    },
    {
      name: "address_city",
      field: "select",
      label: "Cidade",
      placeholder: "Selecione a cidade",
      options: [],
      required: true,
    },
    {
      name: "address_state",
      field: "select",
      label: "Estado",
      placeholder: "Selecione o estado",
      options: STATE_OPTIONS,
      required: true,
    },
  ] satisfies Field<FreeProfileForm>[];

export const fields = createFields();

export const getLanguages = (value: string[]) => value.map((item) => item.trim()).filter(Boolean);

const emptyAcademicFormation = (): AcademicFormationForm => ({
  title: "",
  institution: "",
  graduation_year: "",
});

const hasAcademicFormationContent = (value: AcademicFormationForm) =>
  Boolean(value.title || value.institution || value.graduation_year);

const getAcademicFormations = (data?: FreeProfessionalProfile | null): AcademicFormationForm[] => {
  const formations =
    data?.profile.academic_formations?.map((item) => ({
      title: item.title || "",
      institution: item.institution || "",
      graduation_year: item.graduation_year || "",
      start_year: item.start_year || "",
      ongoing: Boolean(item.ongoing),
    })) || [];

  if (formations.length > 0) return formations;

  const legacyFormation = {
    title: data?.profile.academic.title || "",
    institution: data?.profile.academic.institution || "",
    graduation_year: data?.profile.academic.graduation_year || "",
  };

  return hasAcademicFormationContent(legacyFormation)
    ? [legacyFormation]
    : [emptyAcademicFormation()];
};

const humanizeCatalogValue = (value: string) =>
  value
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase("pt-BR"));

const ensureCurrentOption = (
  options: FieldOption[],
  currentValue?: string | null,
  fallbackOptions: FieldOption[] = [],
) => {
  if (!currentValue || options.some((option) => option.value === currentValue)) return options;

  const fallbackLabel = fallbackOptions.find((option) => option.value === currentValue)?.label;

  return [
    ...options,
    {
      label: fallbackLabel ?? humanizeCatalogValue(currentValue),
      value: currentValue,
    },
  ];
};

const catalogSlugOptions = (items?: FreeProfileCatalogItem[] | null) =>
  (items ?? []).map((item) => ({ label: item.name, value: item.slug }));

const splitProfessionalNameFallback = (fullName?: string | null) => {
  const parts = normalizeProfessionalDisplayName(fullName).split(/\s+/).filter(Boolean);

  return {
    firstName: parts[0] ?? "",
    lastName: parts.length > 1 ? parts.slice(1).join(" ") : "",
  };
};
export const getSavedProfileValues = (data?: FreeProfessionalProfile | null): FreeProfileForm => {
  const countryCode = findCountryCallingCode(data?.profile.whatsapp);
  const fallbackName = splitProfessionalNameFallback(data?.user.name);

  return {
    professional_first_name:
      normalizeProfessionalNamePart(data?.profile.professional_first_name) ||
      fallbackName.firstName,
    professional_last_name:
      normalizeProfessionalNamePart(data?.profile.professional_last_name) || fallbackName.lastName,
    gender: data?.profile.gender || "",
    race_color: data?.profile.race_color || "",
    religion: data?.profile.religion || "",
    cpf: data?.profile.cpf || "",
    birthdate: toBirthdateInput(data?.profile.birthdate),
    crp_region: data?.profile.crp_region || "",
    crp_number: data?.profile.crp_number || "",
    social_sharing_authorized: data?.profile.social_sharing?.confirmed_at
      ? data.profile.social_sharing.authorized
      : true,
    instagram_collaboration: data?.profile.social_sharing?.confirmed_at
      ? data.profile.social_sharing.instagram_collaboration
      : true,
    instagram_username: data?.profile.social_sharing?.instagram_username ?? "",
    countryCode,
    whatsapp: toWhatsappPhoneInput(data?.profile.whatsapp, countryCode),
    headline: data?.profile.headline || "",
    bio: data?.profile.bio || "",
    modality: (data?.profile.modality as FreeProfileForm["modality"]) || "",
    languages: data?.profile.languages.length ? data.profile.languages : ["Português"],
    published: Boolean(data?.profile.published),
    discount_first_session: Boolean(data?.profile.discount_first_session),
    social_value: Boolean(data?.profile.social_value),
    accepts_insurance: Boolean(data?.profile.accepts_insurance),
    show_experience_tag: data?.plan.is_free
      ? false
      : Boolean(data?.profile.show_experience_tag ?? true),
    academic_formations: getAcademicFormations(data),
    address_street: data?.profile.address.street || "",
    address_number: data?.profile.address.number || "",
    address_complement: data?.profile.address.complement || "",
    address_district: data?.profile.address.district || "",
    address_zip: data?.profile.address.zip || "",
    address_city: data?.profile.address.city || "",
    address_state: data?.profile.address.state || "",
    specialty_ids: data?.selected.specialties.map((item) => item.id) || [],
    service_ids: data?.selected.services.map((item) => item.id) || [],
    approach_ids: data?.selected.approaches.map((item) => item.id) || [],
    target_audience: data?.profile.target_audience || [],
    available_days: data?.profile.available_days || [],
  };
};

export const getDefaultValues = (data?: FreeProfessionalProfile | null): FreeProfileForm => {
  const values = getSavedProfileValues(data);
  const draft = data?.editing_draft;
  if (!draft) return values;
  // Draft data is private, versioned by its shape, and cannot replace verified identity or visibility.
  for (const key of Object.keys(values) as (keyof FreeProfileForm)[]) {
    if (key === "published") continue;
    if (
      ["cpf", "crp_region", "crp_number"].includes(key) &&
      data?.profile.identity_fields_locked !== false
    )
      continue;
    const value = draft[key];
    if (key === "academic_formations") {
      if (
        Array.isArray(value) &&
        value.length <= 5 &&
        value.every(
          (item) =>
            item &&
            typeof item.title === "string" &&
            typeof item.institution === "string" &&
            typeof item.graduation_year === "string" &&
            (item.start_year === undefined || typeof item.start_year === "string") &&
            (item.ongoing === undefined || typeof item.ongoing === "boolean"),
        )
      )
        values[key] = value;
    } else if (Array.isArray(values[key])) {
      if (Array.isArray(value) && value.every((item) => typeof item === "string"))
        Object.assign(values, { [key]: value });
    } else if (typeof value === typeof values[key]) {
      Object.assign(values, { [key]: value });
    }
  }
  return values;
};

export const useFreeProfileForm = (data?: FreeProfessionalProfile | null) => {
  const defaults = getDefaultValues(data);
  const genderOptions = catalogSlugOptions(data?.catalogs.genders);
  const raceColorOptions = catalogSlugOptions(data?.catalogs.race_colors);
  const religionOptions = catalogSlugOptions(data?.catalogs.religions);

  return useFormList<FreeProfileForm>({
    fields: createFields({
      genderOptions: ensureCurrentOption(
        genderOptions.length > 0 ? genderOptions : GENDER_OPTIONS,
        defaults.gender,
        GENDER_OPTIONS,
      ),
      raceColorOptions: ensureCurrentOption(
        raceColorOptions.length > 0 ? raceColorOptions : RACE_COLOR_OPTIONS,
        defaults.race_color,
        RACE_COLOR_OPTIONS,
      ),
      religionOptions: ensureCurrentOption(
        religionOptions.length > 0 ? religionOptions : RELIGION_OPTIONS,
        defaults.religion,
        RELIGION_OPTIONS,
      ),
    }),
    schema: freeProfileSchema,
    defaultValues: defaults,
    values: defaults,
    resetOptions: {
      keepDirtyValues: true,
      keepErrors: true,
    },
  });
};
