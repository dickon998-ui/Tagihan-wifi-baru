import { cn } from "@/lib/utils";
import type { StatusBulanIni } from "@/lib/types";

export default function StatusBadge({ status, testid }: { status: StatusBulanIni; testid?: string }) {
  return (
    <span
      data-testid={testid}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        status === "lunas" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700",
      )}
    >
      <span className={cn("size-1.5 rounded-full", status === "lunas" ? "bg-green-600" : "bg-red-600")} />
      {status === "lunas" ? "Lunas" : "Nunggak"}
    </span>
  );
}

export function PackageBadge({ name, speed }: { name: string; speed: number | null }) {
  if (!name) return <span className="text-xs text-slate-400">Tanpa paket</span>;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
      {speed ? <span className="font-mono font-semibold">{speed} Mbps</span> : null}
      <span className="text-sky-700/80">· {name}</span>
    </span>
  );
}
