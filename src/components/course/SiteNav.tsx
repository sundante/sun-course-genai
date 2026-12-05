"use client";

import Link from "next/link";
import { Menu } from "lucide-react";

const LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#path", label: "Path" },
  { href: "/#curriculum", label: "Curriculum" },
  { href: "/#paths", label: "Learning Paths" },
  { href: "/map", label: "Course Map" },
  { href: "/models", label: "AI Model Hub" },
  { href: "/quiz/all", label: "Quiz" },
];

/** The site's main links, on every page: a row from xl up, a menu below it */
export function SiteNav() {
  return (
    <>
      <nav aria-label="Main" className="hidden xl:flex items-center gap-3 2xl:gap-5 text-sm font-semibold whitespace-nowrap">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="text-sun-dark hover:text-sun-amber transition-colors">
            {l.label}
          </Link>
        ))}
      </nav>
      <details className="xl:hidden relative">
        <summary aria-label="Main menu" className="list-none [&::-webkit-details-marker]:hidden cursor-pointer p-1.5 rounded text-sun-dark hover:bg-sun-yellow-dim">
          <Menu className="h-4 w-4" />
        </summary>
        <nav aria-label="Main" className="absolute right-0 top-full mt-2 w-44 rounded-lg border border-sun-yellow-bdr bg-sun-surface p-1 shadow-lg">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}
              className="block rounded px-3 py-2 text-sm font-semibold text-sun-dark hover:bg-sun-yellow-dim"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </details>
    </>
  );
}
