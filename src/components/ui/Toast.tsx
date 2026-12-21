"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { Icon } from "./Icon";

type Kind = "info" | "success" | "error";
type Item = { id: number; message: string; kind: Kind };
type Push = (message: string, kind?: Kind) => void;

const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);

const TONE: Record<Kind, string> = {
  info: "border-cyan/50 text-cyan",
  success: "border-green/50 text-green",
  error: "border-red/60 text-red",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const push = useCallback<Push>((message, kind = "info") => {
    const id = next.current++;
    setItems((cur) => [...cur.slice(-3), { id, message, kind }]);
    const t = setTimeout(() => {
      setItems((cur) => cur.filter((i) => i.id !== id));
      timers.current.delete(t);
    }, 5000);
    timers.current.add(t);
  }, []);

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((i) => (
          <div key={i.id} className={cn("animate-rise pointer-events-auto flex items-center gap-2 border bg-surface px-4 py-2.5 font-mono text-sm", TONE[i.kind])}>
            <Icon name={i.kind === "error" ? "alert" : "check"} size={16} />
            {i.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
