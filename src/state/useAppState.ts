"use client";
import { useSyncExternalStore } from "react";
import { appStore, type AppState } from "./store";

export function useAppState<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    appStore.subscribe,
    () => select(appStore.getState()),
    () => select(appStore.getState()),
  );
}
