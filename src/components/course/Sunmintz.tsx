"use client";

import { useRef, type CSSProperties } from "react";
import Link from "next/link";

// Quiet cross-promotion for sunmintz. Product copy mirrors sunmintz.com (../sunmintz/src/config/products.js).
// Anything not launched sets lab: true, which labels it as work in progress. Colors are each product's brand (sunmintz tailwind.config.js)
const PRODUCTS = [
  { name: "Bantai", href: "https://www.bantai.si", status: "Live · Preview", hook: "Your personal AI, living on your own device.", brand: "#ff6b6b", icon: "/sunmintz/bantai-glow.svg" },
  { name: "Jobamine", href: "https://jobamine.com", status: "Beta", hook: "Run your job search like a pipeline.", brand: "#1a73f0", icon: "/sunmintz/jobamine-icon.png" },
  { name: "Safai", href: "https://safai.sunmintz.com", status: "macOS", hook: "Know what you are deleting.", brand: "#f0444f", icon: "/sunmintz/safai-icon.png" },
  { name: "Mudra", href: "https://sunmintz.com/#products", status: "In the lab", hook: "Money clarity, without the spreadsheet.", brand: "#10b981", emoji: "💸", lab: true },
];

const mono = "font-mono text-[10px] uppercase tracking-[0.14em]";

/** One flat row: icon, name, line. The brand color lives in the status and the hover tint */
function ProductRow({ p }: { p: (typeof PRODUCTS)[number] }) {
  return (
    <a
      href={p.href}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex h-full items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[color-mix(in_srgb,var(--brand)_8%,transparent)]"
      style={{ "--brand": p.brand } as CSSProperties}
    >
      {p.icon ? (
        // eslint-disable-next-line @next/next/no-img-element -- static export, tiny local icon
        <img src={p.icon} alt="" width={24} height={24} className="h-6 w-6 shrink-0" />
      ) : (
        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center text-base">{p.emoji}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-semibold text-sun-dark">{p.name}</span>
          <span className={`${mono} text-[color-mix(in_srgb,var(--brand)_75%,var(--sun-dark))]`}>
            {p.lab ? "In lab · WIP" : p.status}
          </span>
        </span>
        <span className="block text-xs leading-snug text-sun-muted">{p.hook}</span>
      </span>
    </a>
  );
}

/** One-line mention for sidebars and page ends */
export function SunmintzNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-sun-muted leading-snug ${className}`}>
      Made by{" "}
      <a href="https://sunmintz.com/" target="_blank" rel="noopener noreferrer" className="font-semibold text-sun-dark hover:text-sun-amber underline underline-offset-2">
        sunmintz
      </a>
      . Products for people who build and think.{" "}
      <Link href="/terms" className="underline underline-offset-2 hover:text-sun-dark">Terms &amp; Policy</Link>{" "}
      · <a href="mailto:admin@sunmintz.com" className="underline underline-offset-2 hover:text-sun-dark">Contact</a>
    </p>
  );
}

export function SunmintzProducts() {
  return (
    <section aria-labelledby="sunmintz-heading" className="mt-4 border-t border-sun-yellow-bdr pt-6">
      <h2 id="sunmintz-heading" className="text-sm font-bold text-sun-dark">From the makers of Learn GenAI</h2>
      <p className="mt-1 text-xs text-sun-muted">Done comparing models? Here is what we build with them, and alongside them.</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PRODUCTS.map((p) => (
          <li key={p.name} className="overflow-hidden rounded-lg border border-sun-wip/25"><ProductRow p={p} /></li>
        ))}
      </ul>
      <a href="https://sunmintz.com/#products" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-xs font-semibold text-sun-dark hover:text-sun-amber">
        See everything at sunmintz.com →
      </a>
      <p className="mt-4 text-xs text-sun-muted">
        Content is AI-generated and can be wrong. Always verify.{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-sun-dark">Terms &amp; Policy</Link>{" "}
        · <a href="mailto:admin@sunmintz.com" className="underline underline-offset-2 hover:text-sun-dark">Contact</a>
      </p>
    </section>
  );
}

function stillIfReducedMotion(video: HTMLVideoElement | null) {
  if (video && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.autoplay = false;
    video.pause();
  }
}

/** Persistent bottom-right orb: the sunmintz mark. Hover previews the products, a click keeps them open.
 *  Native popover, so Esc and click-outside close it. */
export function SunmintzOrb() {
  const panel = useRef<HTMLDivElement>(null);
  const pinned = useRef(false);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Mouse only: a touch tap goes straight to the click handler
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closing.current);
    if (!panel.current?.matches(":popover-open")) panel.current?.showPopover();
  };
  // The delay lets the cursor cross the gap between orb and panel
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || pinned.current) return;
    closing.current = setTimeout(() => panel.current?.hidePopover(), 250);
  };

  return (
    <>
      <button
        type="button"
        popoverTarget="sunmintz-orb"
        popoverTargetAction="show"
        onPointerEnter={enter}
        onPointerLeave={leave}
        onClick={(e) => {
          if (pinned.current) {
            e.preventDefault();
            panel.current?.hidePopover();
          } else {
            pinned.current = true;
          }
        }}
        aria-label="Meet the sunmintz products"
        className="sun-orb fixed bottom-4 right-4 z-20 h-[4.5rem] w-[4.5rem] rounded-full cursor-pointer"
      >
        {/* The animated mark from sunmintz.com, cropped to drop the wordmark under it */}
        <span className="relative block h-full w-full overflow-hidden rounded-full">
          <video
            ref={stillIfReducedMotion}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden="true"
            poster="/sunmintz/sunmintz-icon-light-poster.jpg"
            className="absolute left-[-63.5%] top-[4%] w-[227%] max-w-none"
          >
            <source src="/sunmintz/sunmintz-icon-light.webm" type="video/webm" />
            <source src="/sunmintz/sunmintz-icon-light.mp4" type="video/mp4" />
          </video>
        </span>
      </button>
      <div
        id="sunmintz-orb"
        popover="auto"
        ref={panel}
        onPointerEnter={enter}
        onPointerLeave={leave}
        onToggle={(e) => {
          if (e.newState === "closed") pinned.current = false;
        }}
        className="fixed inset-auto bottom-24 right-4 m-0 w-72 max-w-[calc(100vw-2rem)] max-h-[calc(100vh-8rem)] overflow-y-auto rounded-xl border border-sun-wip/25 bg-sun-surface p-0 text-sun-dark shadow-2xl shadow-black/10"
      >
        <div aria-hidden="true" className="h-px bg-gradient-to-r from-transparent via-[#f77f00] to-transparent" />
        <p className={`${mono} px-4 pt-3 pb-1.5 text-sun-muted`}>sunmintz labs</p>
        <ul className="divide-y divide-sun-wip/15">
          {PRODUCTS.map((p) => (
            <li key={p.name}><ProductRow p={p} /></li>
          ))}
        </ul>
        <a
          href="https://sunmintz.com/"
          target="_blank"
          rel="noopener noreferrer"
          className={`${mono} flex justify-between border-t border-sun-wip/15 px-4 py-2.5 text-sun-muted hover:text-sun-dark`}
        >
          <span>sunmintz.com</span>
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </>
  );
}
