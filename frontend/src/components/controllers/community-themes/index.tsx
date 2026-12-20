"use client";

import { type Control, Controller } from "react-hook-form";
import type { ThemeCommunity } from "@/components/content-preferences/theme-selection-policy";
import { cn } from "@/lib/utils";

export type CommunityThemesValues = { communityIds: string[] };

export function CommunityThemesController({
  control,
  communities,
  disabled,
  errorId,
}: {
  control: Control<CommunityThemesValues>;
  communities: readonly ThemeCommunity[];
  disabled: boolean;
  errorId: string;
}) {
  return (
    <Controller
      control={control}
      name="communityIds"
      render={({ field }) => (
        <fieldset
          aria-label="Temas de interesse"
          aria-describedby={errorId}
          className="flex min-h-0 flex-wrap content-start gap-2.5 overflow-y-auto overscroll-contain p-1 pr-2 [scrollbar-gutter:stable]"
          style={{ maxHeight: "min(280px, 40dvh)" }}
        >
          {communities.map((community, index) => {
            const selected = field.value.includes(community.id);
            return (
              <button
                key={community.id}
                ref={index === 0 ? field.ref : undefined}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onBlur={field.onBlur}
                onClick={() => {
                  const available = new Set(communities.map((item) => item.id));
                  const current = field.value.filter((id) => available.has(id));
                  field.onChange(
                    selected
                      ? current.filter((id) => id !== community.id)
                      : [...current, community.id],
                  );
                }}
                className={cn(
                  "min-h-11 max-w-full shrink-0 rounded-[var(--lectum-control-radius)] border px-4 py-2.5 text-sm font-semibold leading-5 break-words whitespace-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60",
                  selected
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-surface text-foreground",
                )}
              >
                {community.name}
              </button>
            );
          })}
        </fieldset>
      )}
    />
  );
}
