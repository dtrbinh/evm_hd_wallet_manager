import { cn } from "./cn";

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn("animate-pulse bg-line/60", className ?? "h-4 w-24")} />
);
