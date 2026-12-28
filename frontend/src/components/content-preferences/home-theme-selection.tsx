"use client";

import { useFeedCommunityOptions } from "@/api/callers/community";
import { ThemeSelectionModal } from "./theme-selection-modal";
import type { ThemeSelection } from "./theme-selection-policy";

// Mount only on home after identity and saved preferences have been resolved.
// Persistence and routing belong to the owner, not the catalog or the modal.
export function HomeThemeSelection({
  onConfirm,
  onSkip,
  onComplete,
}: {
  onConfirm: (selection: ThemeSelection) => Promise<void>;
  onSkip: () => Promise<void>;
  onComplete: (destination: string | null) => void;
}) {
  const catalog = useFeedCommunityOptions();
  return (
    <ThemeSelectionModal
      communities={catalog.data ?? []}
      loading={catalog.isPending}
      failed={catalog.isError}
      onRetry={() => {
        void catalog.refetch();
      }}
      onConfirm={onConfirm}
      onSkip={onSkip}
      onComplete={onComplete}
    />
  );
}
