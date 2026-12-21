"use client";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { Icon, type IconName } from "../../components/ui/Icon";
import { Input, Textarea } from "../../components/ui/Input";
import { Badge, Pill } from "../../components/ui/Pill";
import { Progress } from "../../components/ui/Progress";
import { Skeleton } from "../../components/ui/Skeleton";
import { Table, Td, Th } from "../../components/ui/Table";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";

const ICONS: IconName[] = ["wallet", "send", "inbox", "history", "settings", "lock", "copy", "external", "alert", "check", "x", "search", "chevron", "eye", "eyeOff", "refresh", "download", "globe", "shield", "hexagon"];

// Dev-only showcase. Removed in the hardening task.
export default function Kit() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("a");
  const toast = useToast();
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-8">
      <h1 className="font-display text-3xl font-black uppercase tracking-[0.15em] text-cyan glow-cyan">UI kit</h1>
      <Card title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Card>
      <Card title="Inputs">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Amount" placeholder="0.00" hint="In ETH" />
          <Input label="Receiver" defaultValue="0x12" error="Invalid address" />
          <Textarea label="Seed phrase" rows={3} className="sm:col-span-2" />
        </div>
      </Card>
      <Card title="Chips, tabs, progress">
        <div className="flex flex-wrap items-center gap-2">
          <Pill>Polygon · 137</Pill>
          <Pill tone="magenta">12:34</Pill>
          <Pill tone="green">connected</Pill>
          <Badge tone="amber">pending</Badge>
          <Badge tone="green">done</Badge>
          <Badge tone="red">failed</Badge>
        </div>
        <div className="mt-4 flex flex-col gap-4">
          <Tabs label="Demo" tabs={[{ id: "a", label: "Multi-send" }, { id: "b", label: "Multi-receive" }]} value={tab} onChange={setTab} />
          <Progress value={3} max={5} label="Sending" />
          <div className="flex gap-3"><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-24" /></div>
        </div>
      </Card>
      <Card title="Table">
        <Table caption="Demo wallets">
          <thead><tr><Th>#</Th><Th>Address</Th><Th className="text-right">Balance</Th></tr></thead>
          <tbody>
            <tr><Td>0</Td><Td>0xf39F…2266</Td><Td className="text-right text-green">1.5</Td></tr>
            <tr><Td>1</Td><Td>0x7099…79C8</Td><Td className="text-right text-green">0.25</Td></tr>
          </tbody>
        </Table>
      </Card>
      <Card title="Icons">
        <div className="flex flex-wrap gap-4 text-cyan">{ICONS.map((n) => <span key={n} title={n}><Icon name={n} /></span>)}</div>
      </Card>
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setOpen(true)}>Open dialog</Button>
        <Button variant="ghost" onClick={() => toast("Address copied", "success")}>Toast</Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Confirm transfer">
        <p className="mb-4 text-sm text-muted">Type the network name to confirm.</p>
        <Input label="Network" />
        <div className="mt-4 flex justify-end gap-3"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button>Send</Button></div>
      </Dialog>
    </main>
  );
}
