import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Eye } from "lucide-react";
import { getNavigationTree } from "@/lib/content/nav";
import { getCourseStats } from "@/lib/content/stats";
import { LEARNING_PATHS, pathHref } from "@/lib/content/learningPaths";

export const metadata: Metadata = {
  title: "Curriculum | Learn GenAI",
  description: "How the Learn GenAI course works, where to begin, and the full outline of every track and module.",
};

const eyebrow = "text-xs font-semibold uppercase tracking-[0.2em] text-sun-subtle";
const title = "font-display font-semibold tracking-[-0.03em] text-sun-dark";
const card = "rounded-2xl border border-glass-card-border bg-sun-surface shadow-glass-sm";

export default function LearnPage() {
  const { modules } = getNavigationTree();
  const stats = getCourseStats();
  const HOW = [
    { n: "01", title: `${stats.tracks.length} tracks, ${stats.modules} modules`, desc: "From foundations to LLMs, agents, building, production and the frontier. Each module opens with an overview of what you will be able to do." },
    { n: "02", title: "Every lesson, the same shape", desc: "Learning objectives, the explanation (switch between technical and non-technical), Check Yourself questions, exercises with hidden solutions, and references." },
    { n: "03", title: "Practice and review", desc: `${stats.labs} code labs, a Q&A review bank per module and graded quizzes - ${stats.questions} review questions in all.` },
  ];

  return (
    <div className="w-full max-w-[1400px] px-6 lg:px-10 py-10 sm:py-14">
        {/* Intro */}
        <p className={eyebrow}>Curriculum</p>
        <h1 className={`${title} mt-4 text-4xl sm:text-5xl leading-[1.04] max-w-4xl`}>
          Start learning. <span className="text-gradient">Pick where to begin.</span>
        </h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-sun-muted">
          Free and self-paced, nothing to sign up for. Choose a path, open a sample lesson to see what you are getting, or go straight to any module below - the sidebar always shows where you are.
        </p>

        {/* Where to begin */}
        <h2 className={`${title} mt-10 text-2xl sm:text-3xl`}>Choose where to begin</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {LEARNING_PATHS.map((p) => (
            <Link key={p.label} href={pathHref(p)} className={`${card} lift group flex flex-col p-6`}>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-glass-card-border bg-sun-bg text-sun-dark">
                <p.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="mt-5 font-display text-xl font-semibold text-sun-dark">{p.title}</span>
              <span className="mt-2 flex-1 text-sm leading-relaxed text-sun-muted">{p.desc}</span>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-sun-dark group-hover:text-sun-amber">
                Start with {p.startLabel} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Link href="/learn/review/01-readiness-self-assessment" className={`${card} lift group flex items-center gap-4 p-5`}>
            <ClipboardCheck className="h-6 w-6 shrink-0 text-sun-amber" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold text-sun-dark">Not sure where you stand?</span>
              <span className="block text-sm text-sun-muted">Take the readiness self-assessment and skip what you already know.</span>
            </span>
            <ArrowRight className="h-4 w-4 text-sun-muted group-hover:text-sun-amber" aria-hidden="true" />
          </Link>
          <Link href="/learn/agent-engineering/notes-01-harness-engineering" className={`${card} lift group flex items-center gap-4 p-5`}>
            <Eye className="h-6 w-6 shrink-0 text-sun-amber" aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-semibold text-sun-dark">See a lesson first</span>
              <span className="block text-sm text-sun-muted">Open a sample: Harness Engineering, from the Agent Engineering module.</span>
            </span>
            <ArrowRight className="h-4 w-4 text-sun-muted group-hover:text-sun-amber" aria-hidden="true" />
          </Link>
        </div>

        {/* The whole course */}
        <div className="mt-14 flex flex-wrap items-end justify-between gap-4">
          <h2 className={`${title} text-2xl sm:text-3xl`}>Every module</h2>
          <Link href="/map" className="text-sm font-semibold text-sun-amber hover:underline">Open the illustrated course map →</Link>
        </div>
        <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2 2xl:grid-cols-3">
          {[...new Set(modules.map((m) => m.track).filter((t): t is string => Boolean(t)))].map((track) => (
            <section key={track}>
              <h3 className={eyebrow}>{track}</h3>
              <ul className="mt-3 divide-y divide-sun-line border-y border-sun-line">
                {modules.filter((m) => m.track === track).map((m) => (
                  <li key={m.slug}>
                    <Link href={m.items[0]?.href ?? `/learn/${m.slug}/index`} className="group flex items-baseline gap-3 py-2.5">
                      <span className="font-mono text-xs text-sun-subtle">{String(m.number).padStart(2, "0")}</span>
                      <span className="flex-1 text-sm font-semibold text-sun-dark group-hover:text-sun-amber">{m.title}</span>
                      {stats.byModule[m.slug]?.concepts ? <span className="text-xs text-sun-muted">{stats.byModule[m.slug].concepts} notes</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {/* How it works - after the choices, for anyone still deciding */}
        <h2 className={`${title} mt-14 text-2xl sm:text-3xl`}>How the course works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {HOW.map((h) => (
            <li key={h.n} className={`${card} p-6`}>
              <span className="font-mono text-xs text-sun-subtle">{h.n}</span>
              <h2 className="mt-3 font-display text-lg font-semibold text-sun-dark">{h.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-sun-muted">{h.desc}</p>
            </li>
          ))}
        </ol>

    </div>
  );
}
