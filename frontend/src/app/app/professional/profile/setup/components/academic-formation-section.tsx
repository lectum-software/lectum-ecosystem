"use client";
import { GraduationCap, Plus, Trash2 } from "lucide-react";
import type { ProfessionalProfileSetupController } from "../hooks/use-professional-profile-setup-controller";
import { SectionCard } from "./profile-setup-shell";
export function AcademicFormationSection({
  controller,
}: {
  controller: ProfessionalProfileSetupController;
}) {
  const { academicFormations, form, renderAcademicField } = controller;
  return (
    <SectionCard icon={GraduationCap} title="Formação Acadêmica" description="Aparece no perfil">
      <div className="grid gap-4" data-profile-field="academic_formations">
        {academicFormations.fields.map((field, index) => (
          <div className="grid gap-3 rounded-2xl border border-border p-4" key={field.id}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-foreground">Formação {index + 1}</h3>
              <button
                aria-label={`Remover formação ${index + 1}`}
                className="relative grid h-8 w-8 place-items-center rounded-full text-danger transition hover:bg-danger/10 before:absolute before:-inset-1.5"
                onClick={() => academicFormations.remove(index)}
                type="button"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid gap-2">
              {renderAcademicField(
                index,
                "title",
                "Título e especialidade",
                "Ex.: Doutor em Neuropsicologia",
              )}
              {renderAcademicField(
                index,
                "institution",
                "Instituição",
                "Ex.: Universidade de São Paulo",
              )}
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                {renderAcademicField(index, "graduation_year", "Ano de conclusão", "Ex.: 2012")}
                <label className="mt-1 flex min-h-5 items-center gap-2 whitespace-nowrap text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-primary"
                    checked={Boolean(form.hook.watch(`academic_formations.${index}.ongoing`))}
                    onChange={(event) => {
                      form.hook.setValue(
                        `academic_formations.${index}.ongoing`,
                        event.target.checked,
                        { shouldDirty: true, shouldValidate: true },
                      );
                      if (event.target.checked)
                        form.hook.setValue(`academic_formations.${index}.graduation_year`, "", {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                    }}
                  />
                  Em andamento
                </label>
              </div>
            </div>
          </div>
        ))}
        <button
          className="inline-flex items-center justify-center gap-2 rounded-full border border-primary/30 px-4 py-3 text-sm font-bold text-primary transition hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
          disabled={academicFormations.fields.length >= 5}
          onClick={() =>
            academicFormations.append({
              title: "",
              institution: "",
              graduation_year: "",
            })
          }
          type="button"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Adicionar nova formação
        </button>
      </div>
    </SectionCard>
  );
}
