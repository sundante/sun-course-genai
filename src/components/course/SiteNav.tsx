"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/#agents", label: "Agents" },
  { href: "/learn", label: "Curriculum" },
  { href: "/models", label: "AI Model Hub" },
  { href: "/quiz/all", label: "Quiz" },
];

/** The site's main links, on every page: a row from xl up, a menu below it */
export function SiteNav() {
  const pathname = usePathname();
  const current = (href: string) =>
    !href.includes("#") && (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  return (
    <>
      <nav aria-label="Main" className="hidden xl:flex items-center gap-0.5 2xl:gap-1 text-sm font-medium whitespace-nowrap">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current(l.href) ? "page" : undefined}
            className="rounded-full px-3 py-1.5 text-sun-muted hover:text-sun-dark hover:bg-sun-dark/5 aria-[current=page]:text-sun-dark aria-[current=page]:bg-sun-dark/5 transition-colors"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <details className="xl:hidden relative">
        <summary aria-label="Main menu" className="list-none [&::-webkit-details-marker]:hidden cursor-pointer p-1.5 rounded text-sun-dark hover:bg-sun-yellow-dim">
          <Menu className="h-4 w-4" />
        </summary>
        <nav aria-label="Main" className="absolute right-0 top-full mt-2 w-48 rounded-2xl border border-glass-card-border bg-sun-surface p-1.5 shadow-glass-lg">
          <Link href="/learn" onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")} className="mb-1 block rounded-xl bg-sun-dark px-3 py-2 text-sm font-semibold text-sun-bg">
            Start learning →
          </Link>
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}
              className="block rounded-xl px-3 py-2 text-sm font-medium text-sun-dark hover:bg-sun-dark/5"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </details>
    </>
  );
}

/** The one call to action, in every header */
export function StartLearning({ className = "" }: { className?: string }) {
  return (
    <Link href="/learn" className={`hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-sun-dark px-4 py-1.5 text-sm font-semibold text-sun-bg hover:opacity-85 transition-opacity ${className}`}>
      Start learning <span aria-hidden="true">→</span>
    </Link>
  );
}
