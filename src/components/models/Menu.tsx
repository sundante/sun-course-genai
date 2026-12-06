import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// Left-menu parts shared by the Find a model, Benchmarks and News menus, styled like the lab list.

export function MenuHeading({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pt-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-sun-subtle">{children}</p>;
}

interface ItemProps {
  label: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number | string;
  /** single choice (aria-current) */
  active?: boolean;
  /** on / off toggle (aria-pressed), shows a tick */
  pressed?: boolean;
  onClick: () => void;
}

export function MenuItem({ label, sub, icon: Icon, count, active, pressed, onClick }: ItemProps) {
  const on = active || pressed;
  return (
    <button
      onClick={onClick}
      aria-current={active === undefined ? undefined : active}
      aria-pressed={pressed}
      className={cn(
        "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors",
        active ? "bg-sun-dark text-sun-bg" : pressed ? "bg-sun-yellow-dim text-sun-dark" : "text-sun-dark hover:bg-sun-dark/5",
      )}
    >
      {Icon && <Icon className={cn("h-4 w-4 shrink-0", on ? "" : "text-sun-muted")} />}
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate">{label}</span>
        {sub && <span className={cn("block text-[10px] truncate", active ? "opacity-70" : "text-sun-muted")}>{sub}</span>}
      </span>
      {pressed !== undefined && (
        <span className={cn("grid h-4 w-4 shrink-0 place-items-center rounded border", pressed ? "bg-sun-orange border-sun-orange text-white" : "border-glass-card-border")}>
          {pressed && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      )}
      {count !== undefined && <span className="text-[11px] font-semibold opacity-70 tabular-nums">{count}</span>}
    </button>
  );
}

/** Phones and tablets: the section's menu folded into a panel above it (the sidebar is lg+ only) */
export function MobileMenu({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="lg:hidden mb-4 rounded-2xl border border-glass-card-border bg-sun-surface [&_summary::-webkit-details-marker]:hidden">
      <summary className="cursor-pointer list-none px-4 py-2.5 text-sm font-semibold text-sun-dark flex items-center justify-between">
        {title} <span className="text-sun-muted text-xs">Show ▾</span>
      </summary>
      <div className="px-2 pb-3">{children}</div>
    </details>
  );
}
