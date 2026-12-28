"use client";

import { ChevronDown, ChevronLeft, ChevronUp, Ellipsis, Plus } from "lucide-react";
import { type RefObject, useRef } from "react";
import {
  type ContentPreferenceContext,
  ContentPreferenceMenuItems,
} from "@/components/content-preferences/content-preference-menu-items";
import { useAppSelector } from "@/hooks/redux";
import controls from "./content-video-controls.module.css";
import styles from "./content-video-viewer.module.css";
import { ReplyMenuSurface } from "./reply-menu-surface";

export const ContentVideoHeader = ({
  backRef,
  disabled,
  contextAvailable,
  contextOpen,
  contextChanged,
  onBack,
  onToggleContext,
  onCreate,
  preferenceContext,
  preferencesOpen = false,
  onPreferencesChange,
}: {
  backRef?: RefObject<HTMLButtonElement | null>;
  disabled: boolean;
  contextAvailable: boolean;
  contextOpen: boolean;
  contextChanged: boolean;
  onBack: () => void;
  onToggleContext: () => void;
  onCreate?: () => void;
  preferenceContext?: ContentPreferenceContext;
  preferencesOpen?: boolean;
  onPreferencesChange?: (open: boolean) => void;
}) => {
  const userId = useAppSelector((state) => state.user?.id);
  const hasPreferences = Boolean(
    preferenceContext?.communityId ||
      (preferenceContext?.professionalId && preferenceContext.professionalId !== userId),
  );
  const menuButton = useRef<HTMLButtonElement | null>(null);
  const closePreferences = () => {
    onPreferencesChange?.(false);
    menuButton.current?.focus({ preventScroll: true });
  };
  return (
    <div className={styles.top}>
      <button
        ref={backRef}
        className={controls.back}
        aria-label="Voltar"
        disabled={disabled}
        onClick={onBack}
        type="button"
      >
        <ChevronLeft aria-hidden />
      </button>
      {contextAvailable ? (
        <button
          className={`${styles.contextButton} ${contextChanged ? styles.contextChanged : ""}`}
          aria-expanded={contextOpen}
          onClick={onToggleContext}
          type="button"
        >
          Respondendo a {contextOpen ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </button>
      ) : (
        <span />
      )}
      <div className={controls.headerActions}>
        {onCreate ? (
          <button
            className={controls.create}
            aria-label="Criar publicação"
            title="Criar publicação"
            data-reels-create-post
            disabled={disabled}
            onClick={onCreate}
            type="button"
          >
            <Plus aria-hidden />
          </button>
        ) : null}
        {hasPreferences && onPreferencesChange ? (
          <button
            ref={menuButton}
            className={controls.preferences}
            aria-label="Opções do conteúdo"
            title="Opções do conteúdo"
            aria-haspopup="menu"
            aria-expanded={preferencesOpen}
            disabled={disabled}
            onClick={() => onPreferencesChange(!preferencesOpen)}
            type="button"
          >
            <Ellipsis aria-hidden />
          </button>
        ) : null}
      </div>
      {preferencesOpen && hasPreferences && preferenceContext ? (
        <ReplyMenuSurface triggerRef={menuButton} onClose={closePreferences} width={288}>
          <ContentPreferenceMenuItems
            {...preferenceContext}
            separated={false}
            onSelected={closePreferences}
          />
        </ReplyMenuSurface>
      ) : null}
    </div>
  );
};
