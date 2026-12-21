"use client";
import { appStore } from "../state/store";
import { useAppState } from "../state/useAppState";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Icon } from "./ui/Icon";
import { Input } from "./ui/Input";

export function SettingsView() {
  const settings = useAppState((s) => s.settings);
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 p-4 md:p-6">
      <h1 className="glow-cyan font-display text-xl font-bold uppercase tracking-widest">Settings</h1>
      <Card>
        <div className="flex flex-col gap-4">
          <Input
            label="Auto-lock after (minutes)"
            type="number"
            min={1}
            max={120}
            inputMode="numeric"
            value={settings.idleMinutes}
            onChange={(e) => appStore.setSettings({ idleMinutes: Math.min(120, Math.max(1, Math.trunc(Number(e.target.value)) || 1)) })}
            hint="Applies the next time you unlock."
          />
          <Input
            label="Fee bump (%)"
            type="number"
            min={0}
            max={200}
            inputMode="numeric"
            value={settings.feeBumpPercent}
            onChange={(e) => appStore.setSettings({ feeBumpPercent: Math.min(200, Math.max(0, Math.trunc(Number(e.target.value)) || 0)) })}
            hint="Added on top of the network's suggested fee to help transactions confirm."
          />
        </div>
      </Card>
      <Button variant="danger" onClick={() => appStore.lock()}><Icon name="lock" size={16} /> Lock now</Button>
    </div>
  );
}
