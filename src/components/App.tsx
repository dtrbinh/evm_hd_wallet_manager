"use client";
import { useEffect, useState } from "react";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { HistoryView } from "./HistoryView";
import { SeedGate } from "./SeedGate";
import { SettingsView } from "./SettingsView";
import { Shell } from "./Shell";
import { TransferForm } from "./TransferForm";
import { WalletsView } from "./WalletsView";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";

export function App() {
  const unlocked = useAppState((s) => s.vault !== null);
  const view = useAppState((s) => s.view);
  const warn = useAppState((s) => s.idleWarning);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    // Demo mode exists for development only; production builds drop it entirely.
    if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).has("demo")) {
      setDemo(true);
      void import("../state/demo").then((m) => m.enableDemo());
    } else void appStore.setChain(appStore.getState().chain);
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

  return (
    <Shell>
      {demo && <p className="border-b border-amber/40 bg-amber/10 px-4 py-1.5 text-center text-xs text-amber">DEMO MODE · simulated chain, no real funds</p>}
      {!unlocked ? (
        <SeedGate demo={demo} />
      ) : view === "wallets" ? (
        <WalletsView />
      ) : view === "send" || view === "receive" ? (
        <TransferForm key={view} mode={view} />
      ) : view === "history" ? (
        <HistoryView />
      ) : (
        <SettingsView />
      )}
      <Dialog open={warn !== null} onClose={() => appStore.extendSession()} title="Locking soon">
        <p className="mb-4 text-sm">The vault locks in {warn}s because of inactivity.</p>
        <Button onClick={() => appStore.extendSession()}>Stay unlocked</Button>
      </Dialog>
    </Shell>
  );
}
