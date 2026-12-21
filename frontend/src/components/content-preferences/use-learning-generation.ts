"use client";

import { useSyncExternalStore } from "react";
import { getToken } from "@/hooks/cookies/token";
import { useAppSelector } from "@/hooks/redux";
import { useAuthTokenPresence } from "@/hooks/use-auth-token-presence";
import { store } from "@/store";
import {
  learningOwner,
  readLearningGeneration,
  subscribeLearningGeneration,
} from "./learning-generation";

export function currentLearningScope() {
  const token = getToken();
  const userId = token ? store.getState().user?.id : null;
  if (token && !userId) return "loading";
  const owner = learningOwner(userId ?? null);
  return JSON.stringify([owner, readLearningGeneration(owner)]);
}

export function useLearningGeneration() {
  useAuthTokenPresence();
  useAppSelector((state) => state.user?.id ?? null);
  return useSyncExternalStore(subscribeLearningGeneration, currentLearningScope, () => "loading");
}
