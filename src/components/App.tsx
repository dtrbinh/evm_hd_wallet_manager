"use client";
import { useEffect } from "react";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { SeedGate } from "./SeedGate";
import { Shell } from "./Shell";

export function App() {
  const unlocked = useAppState((s) => s.vault !== null);

  useEffect(() => {
    void appStore.setChain(appStore.getState().chain);
  }, []);

  // Any interaction counts as activity for the idle lock.
  useEffect(() => {
    if (!unlocked) return;
    const touch = () => appStore.touch();
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
    return () => {
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
    };
  }, [unlocked]);

  return <Shell>{unlocked ? <p className="p-6 text-muted">Vault unlocked. Screens arrive in the next task.</p> : <SeedGate />}</Shell>;
}
