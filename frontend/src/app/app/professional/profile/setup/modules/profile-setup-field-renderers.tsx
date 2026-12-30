import { LockKeyhole } from "lucide-react";
import type { Control, FieldPath } from "react-hook-form";
import { components } from "@/components/controllers";
import type { Field } from "@/hooks/form";
import type { AcademicFormationForm, FreeProfileForm } from "../use-form";

export const renderProfileSetupField = ({
  control,
  fields,
  name,
  override = {},
}: {
  control: Control<FreeProfileForm>;
  fields: Field<FreeProfileForm>[];
  name: keyof FreeProfileForm;
  override?: Partial<Field<FreeProfileForm>>;
}) => {
  const field = fields.find((item) => item.name === name);
  if (!field) return null;

  const Component = components[field.field];
  if (!Component) return null;

  return (
    <div className="relative" data-profile-field={String(name)} key={String(name)}>
      <Component control={control} {...field} {...override} />
      {override.disabled && ["cpf", "crp_region", "crp_number"].includes(String(name)) ? (
        <span
          className="absolute right-0 top-0 inline-flex items-center gap-1 text-xs text-muted"
          title="Dado verificado. Entre em contato com o suporte para corrigir."
        >
          <LockKeyhole className="h-3 w-3" aria-hidden /> Verificado
        </span>
      ) : null}
    </div>
  );
};

export const renderProfileSetupAcademicField = ({
  control,
  disabled = false,
  index,
  label,
  name,
  placeholder,
}: {
  control: Control<FreeProfileForm>;
  disabled?: boolean;
  index: number;
  label: string;
  name: Exclude<keyof AcademicFormationForm, "ongoing">;
  placeholder: string;
}) => {
  const Component = components.input;

  return (
    <Component
      control={control}
      field="input"
      label={label}
      name={`academic_formations.${index}.${name}` as FieldPath<FreeProfileForm>}
      placeholder={placeholder}
      disabled={disabled}
      type={name.endsWith("_year") ? "tel" : "text"}
      length={name.endsWith("_year") ? 4 : undefined}
    />
  );
};
