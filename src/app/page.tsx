import Link from "next/link";
import { getNavigationTree } from "@/lib/content/nav";
import { Search } from "@/components/course/Search";
import { ThemeToggle } from "@/components/course/ThemeToggle";
import { SiteNav, StartLearning } from "@/components/course/SiteNav";
import { CurriculumTiles } from "@/components/course/CurriculumTiles";
import { getModulePreview } from "@/lib/content/preview";
import { getCourseStats } from "@/lib/content/stats";
import { LEARNING_PATHS, pathHref } from "@/lib/content/learningPaths";
import { AgentTrace, HarnessDiagram, TRAJECTORY } from "@/components/course/Illustrations";
import { BookOpen, MessagesSquare, FlaskConical, BarChart3, Boxes, Sparkles, Plug, Layers, TerminalSquare, ShieldCheck } from "lucide-react";


function StarSvg() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

export default function HomePage() {
  const { modules } = getNavigationTree();
  const stats = getCourseStats();

  const FEATURES = [
    { icon: BookOpen, stat: String(stats.concepts),  title: "Deep-dive notes",   desc: "Zero fluff, dual-audience (business and technical) explanations for every concept." },
    { icon: MessagesSquare, stat: String(stats.questions), title: "Review questions",  desc: "Interview-grade Q&A banks for every module, plus graded quizzes built from each page's checks." },
    { icon: FlaskConical, stat: String(stats.labs),      title: "Hands-on code labs", desc: "PyTorch, QLoRA, vLLM, Helm, Terraform, GPU profiling, red-teaming, and agents in LangChain, LangGraph, CrewAI and Google ADK." },
    { icon: BarChart3, stat: "Real",                  title: "Benchmarks",        desc: "Base-vs-tuned comparisons and load tests with actual numbers, not just theory." },
  ];


  const STATS: [string, string][] = [
    [String(stats.concepts), "Deep-dive notes"],
    [String(stats.modules), "Modules"],
    [String(stats.questions), "Review Q&A"],
    ["Free", "Always"],
  ];

  const TOPICS = [
    "Agentic harness", "Agent skills", "MCP", "A2A", "Context engineering", "Coding agents", "Computer use",
    "Agent memory", "Tool use", "Verifiers & agent RL", "Spec-driven development", "Durable execution", "Agent evals",
    "Multi-agent systems", "Claude Agent SDK", "OpenAI Agents SDK", "LangGraph", "Google ADK",
    "Transformers", "Tokenization", "Attention", "Scaling laws", "Pretraining", "Fine-tuning", "LoRA & QLoRA", "RLHF & DPO",
    "Reasoning models", "Prompt engineering", "RAG", "Vector search", "Evals", "Red-teaming", "vLLM", "KV cache",
    "Quantization", "Kubernetes", "Observability", "Cloud AI platforms",
  ];

  // The agent topics of the day, each linked to the page that teaches it
  const AGENT_TOPICS = [
    { icon: Boxes, title: "Agentic harness", desc: "The loop, tools and guardrails around the model - where agent quality really comes from.", href: "/learn/agent-engineering/notes-01-harness-engineering" },
    { icon: Sparkles, title: "Agent skills & memory", desc: "Packaged know-how an agent loads on demand, and what it remembers between runs.", href: "/learn/agent-engineering/notes-04-skills-and-memory" },
    { icon: Plug, title: "MCP & A2A", desc: "The protocols connecting agents to tools, data and each other - with auth and security.", href: "/learn/mcp-and-a2a/notes-01-why-mcp" },
    { icon: Layers, title: "Context engineering", desc: "Deciding what goes into the window, turn by turn, so long tasks stay on track.", href: "/learn/agent-engineering/notes-03-context-engineering-for-agents" },
    { icon: TerminalSquare, title: "Coding & computer-use agents", desc: "Agents that write and run code, drive browsers and operate desktops.", href: "/learn/agent-engineering/notes-05-coding-agents" },
    { icon: ShieldCheck, title: "Verifiers, evals & agent RL", desc: "Checking an agent's work, measuring it with pass^k, and training it on environments.", href: "/learn/agent-engineering/notes-07-verifiers-environments-and-agent-rl" },
  ];

  // Hero headline, one word per span so the words rise in one after another
  const HEADLINE: [string, boolean][] = [["LLMs", false], ["are", false], ["the", false], ["brain.", false], ["Build", false], ["the", false], ["agent.", true]];
  const eyebrow = "text-xs font-semibold uppercase tracking-[0.2em] text-sun-subtle";
  const title = "font-display font-semibold tracking-[-0.03em] text-sun-dark";
  const btn = "whitespace-nowrap inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-semibold transition-all";

  return (
    <div className="snap-page min-h-screen flex flex-col bg-sun-bg">
      {/* Header */}
      <header className="bg-glass-nav-bg backdrop-blur-glass-md border-b border-sun-line px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sticky top-0 z-40">
        <a href="#top" className="inline-flex items-center gap-2 font-display font-semibold text-sun-dark tracking-tight text-lg shrink-0">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-gradient-brand" />
          Learn GenAI
        </a>
        <SiteNav />
        <div className="flex items-center gap-2">
          <Search />
          <ThemeToggle />
          <a
            href="https://github.com/sundante/sun-course-genai"
            target="_blank" rel="noopener noreferrer"
            className="hidden md:inline-flex xl:hidden 2xl:inline-flex items-center gap-1.5 text-xs font-semibold text-sun-dark border border-glass-card-border hover:bg-sun-dark/5 rounded-full px-3 py-1.5 transition-colors"
          >
            <StarSvg /> GitHub
          </a>
          <a href="https://sunmintz.com/" target="_blank" rel="noopener noreferrer" className="hidden 2xl:inline text-xs font-semibold text-sun-muted hover:text-sun-dark">
            sunmintz.com
          </a>
          <StartLearning />
        </div>
      </header>

      {/* Hero: oversized headline over a drifting gold-orange aurora */}
      <section id="top" className="snap-section relative isolate overflow-hidden px-5 sm:px-8 lg:px-12 pt-20 pb-16 sm:pt-28 scroll-mt-14">
        <div className="aurora" aria-hidden="true"><span /><span /><span /></div>
        <div className="mx-auto w-full max-w-[1600px] grid items-center gap-10 lg:gap-16 xl:gap-24 lg:grid-cols-[1fr_1fr]">
          <div>
          <p className={`${eyebrow} rise`}>Agents · Harnesses · Skills · MCP · LLMs · RAG</p>
          <h1 className={`${title} mt-5 text-[clamp(2.75rem,min(5.6vw,9vh),5.75rem)] leading-[0.95]`}>
            {HEADLINE.map(([w, accent], i) => (
              <span key={w} className={`rise inline-block mr-[0.22em] ${accent ? "text-gradient pb-[0.08em]" : ""}`} style={{ "--i": i + 1 } as React.CSSProperties}>
                {w}
              </span>
            ))}
          </h1>
          <p className="rise mt-6 max-w-2xl text-lg leading-relaxed text-sun-muted" style={{ "--i": 8 } as React.CSSProperties}>
            The whole GenAI stack, agent-first: how LLMs think and are trained, then the harness that turns one into an agent - tools, skills, memory, MCP, context, verifiers - and how to ship it to production. Built by an engineer who shipped it.
          </p>
          <div className="rise mt-8 flex flex-col sm:flex-row items-start sm:items-center gap-3" style={{ "--i": 9 } as React.CSSProperties}>
            <Link href="/learn" className={`${btn} bg-sun-dark text-sun-bg hover:opacity-85 shadow-glass-md`}>
              Start learning <span aria-hidden="true" className="ml-2">→</span>
            </Link>
            <Link href="/quiz/all" className={`${btn} border border-glass-card-border text-sun-dark hover:bg-sun-dark/5`}>
              Practice quiz
            </Link>
          </div>
          <Link href="/learn/review/01-readiness-self-assessment" className="rise mt-4 inline-block text-sm font-semibold text-sun-muted hover:text-sun-dark" style={{ "--i": 9 } as React.CSSProperties}>
            Not sure where to start? Take the self-assessment →
          </Link>
          <dl className="rise mt-8 grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl border-t border-sun-line pt-6" style={{ "--i": 10 } as React.CSSProperties}>
            {STATS.map(([stat, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className={`${title} text-4xl sm:text-5xl`}>{stat}</dd>
                <dd className="mt-1 text-sm text-sun-muted">{label}</dd>
              </div>
            ))}
          </dl>
          </div>
          <AgentTrace className="rise hidden lg:block w-full" />
        </div>
      </section>

      {/* Agents: how a harness runs an agent - 30 / 70, step list beside the diagram, lit in sync */}
      <section id="agents" className="snap-section px-5 sm:px-8 lg:px-12 py-10 scroll-mt-20">
        <div className="mx-auto w-full max-w-[1600px] grid items-center gap-10 lg:grid-cols-[3fr_7fr] lg:gap-12">
          <div>
            <p className={`${eyebrow} reveal`}>The agent era</p>
            <h2 className={`${title} reveal mt-3 text-3xl xl:text-[2.6rem] leading-[1.06]`}>
              The model is the brain. <span className="text-gradient">The harness makes it an agent.</span>
            </h2>
            <p className="reveal mt-4 text-base leading-relaxed text-sun-muted">
              The frontier isn&apos;t a bigger model - it&apos;s everything around it. One agent run, step by step:
            </p>
            <ol className="reveal mt-4 space-y-0.5">
              {TRAJECTORY.map(([name, desc], i) => (
                <li key={name} className="step flex gap-3 rounded-xl border border-transparent px-3 py-1 text-sun-muted" style={{ "--s": i } as React.CSSProperties}>
                  <span className="font-mono text-xs leading-6 text-sun-orange">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-sm leading-6"><span className="font-semibold text-sun-dark">{name}</span> - {desc}</span>
                </li>
              ))}
            </ol>
            <Link href="/learn/agent-engineering/notes-01-harness-engineering" className="reveal mt-4 inline-block text-sm font-semibold text-sun-amber hover:underline">
              Learn harness engineering →
            </Link>
          </div>
          <HarnessDiagram className="reveal w-full max-h-[calc(100dvh-7rem)]" />
        </div>
      </section>

      {/* The agent topics of the day */}
      <section id="agent-topics" className="snap-section px-5 sm:px-8 lg:px-12 py-16 scroll-mt-20">
        <div className="mx-auto w-full max-w-[1600px]">
          <p className={`${eyebrow} reveal`}>What you will learn</p>
          <h2 className={`${title} reveal mt-4 text-4xl xl:text-5xl leading-[1.04] max-w-5xl`}>
            Every part of a <span className="text-gradient">serious agent</span> - and the LLM foundations underneath.
          </h2>
          <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {AGENT_TOPICS.map((t) => (
              <li key={t.title} className="reveal">
                <Link href={t.href} className="lift group flex h-full gap-4 rounded-3xl border border-glass-card-border bg-sun-surface p-6 shadow-glass-sm">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-glass-card-border bg-sun-bg text-sun-dark">
                    <t.icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-lg font-semibold text-sun-dark group-hover:text-sun-amber">{t.title}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-sun-muted">{t.desc}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="ticker reveal mt-6" aria-label="Topics covered">
            <div className="ticker-track">
              {[...TOPICS, ...TOPICS].map((t, i) => (
                <span key={i} aria-hidden={i >= TOPICS.length || undefined} className="shrink-0 rounded-full border border-glass-card-border bg-sun-surface px-4 py-1.5 text-sm font-medium text-sun-dark">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Curriculum browser */}
      <section id="curriculum" className="snap-section px-5 sm:px-8 lg:px-12 py-16 scroll-mt-20">
        {/* 30 / 70: the pitch on the left, the module browser on the right */}
        <div className="mx-auto w-full max-w-[1600px] grid gap-10 lg:grid-cols-[3fr_7fr] lg:grid-rows-[minmax(0,1fr)] lg:gap-14">
          <div className="flex flex-col justify-center">
            <p className={eyebrow}>Curriculum</p>
            <h2 className={`${title} mt-3 text-4xl xl:text-5xl leading-[1.02]`}>
              {stats.modules} modules, <span className="text-gradient">start to finish.</span>
            </h2>
            <p className="mt-5 text-base xl:text-lg leading-relaxed text-sun-muted">
              One course for the whole GenAI stack. Learn how LLMs are built, measured and tuned, build RAG systems and agents on top of them, engineer the harness, then ship and run it all in production.
            </p>
            <ul className="mt-6 space-y-2.5">
              {stats.tracks.map((track, i) => (
                <li key={track} className="flex items-baseline gap-3 text-sm">
                  <span className="font-mono text-xs text-sun-subtle">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1 font-semibold text-sun-dark">{track}</span>
                  <span className="text-sun-muted">{modules.filter((m) => m.track === track).length} modules</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/learn" className={`${btn} bg-sun-dark text-sun-bg hover:opacity-85`}>
                Start learning <span aria-hidden="true" className="ml-2">→</span>
              </Link>
              <Link href="/map" className={`${btn} border border-glass-card-border text-sun-dark hover:bg-sun-dark/5`}>
                See it as a map
              </Link>
            </div>
          </div>
          <div className="curriculum-col min-w-0">
            <CurriculumTiles
              modules={modules}
              stats={stats.byModule}
              previews={Object.fromEntries(modules.map((m) => [m.slug, getModulePreview(m)]))}
              initial={modules.find((m) => m.track)?.slug}
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="snap-section px-5 sm:px-8 lg:px-12 py-20 scroll-mt-20">
        <div className="mx-auto w-full max-w-[1600px]">
          <p className={`${eyebrow} reveal`}>What you get</p>
          <h2 className={`${title} reveal mt-4 text-4xl sm:text-6xl leading-[1.02] max-w-5xl`}>
            Not a reading list. <span className="text-gradient">A course you work through.</span>
          </h2>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="reveal lift rounded-3xl border border-glass-card-border bg-sun-surface p-6 shadow-glass-sm">
                <div className="flex items-start justify-between">
                  <div className={`${title} text-5xl w-fit`}>{f.stat}</div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-glass-card-border bg-sun-bg text-sun-dark">
                    <f.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
                <div className="mt-4 font-semibold text-sun-dark">{f.title}</div>
                <p className="mt-2 text-sm leading-relaxed text-sun-muted">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Where to begin: the ending - dark in both themes, fixed colors */}
      <section id="start" className="snap-section px-5 sm:px-8 lg:px-12 py-12 scroll-mt-20">
        <div className="reveal relative isolate overflow-hidden mx-auto w-full max-w-[1600px] rounded-[2rem] bg-zinc-950 px-6 sm:px-12 lg:px-16 py-12 sm:py-14 text-white">
          <div className="aurora opacity-70" aria-hidden="true"><span /><span /><span /></div>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">Where to begin</p>
              <h2 className="mt-4 font-display font-semibold tracking-[-0.03em] text-4xl xl:text-6xl leading-[1.02] max-w-3xl">
                LLMs are the brain. <span className="text-gradient">Go build the agent.</span>
              </h2>
            </div>
            <Link href="/learn" className={`${btn} bg-white text-zinc-950 hover:bg-white/85`}>
              Start learning <span aria-hidden="true" className="ml-2">→</span>
            </Link>
          </div>
          <p className="mt-8 text-sm text-white/60">Or jump straight in on the path that fits you - free, no sign-up:</p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {LEARNING_PATHS.map((path) => (
              <Link key={path.label} href={pathHref(path)} className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors hover:border-white/30 hover:bg-white/[0.07]">
                <path.icon className="h-5 w-5 text-[#fcbf49]" aria-hidden="true" />
                <span className="mt-4 font-display text-lg font-semibold">{path.title}</span>
                <span className="mt-1.5 flex-1 text-sm leading-relaxed text-white/60 line-clamp-3">{path.desc}</span>
                <span className="mt-4 text-sm font-semibold text-white group-hover:text-[#fcbf49]">Start with {path.startLabel} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Footer - theme-invariant dark bg, fixed text colors */}
      <footer className="snap-footer bg-zinc-950 text-white/60 px-5 sm:px-8 lg:px-12 pt-10 pb-24 mt-auto">
        <div className="mx-auto w-full max-w-[1600px] flex flex-col sm:flex-row sm:items-end justify-between gap-6 text-sm">
          <div>
            <div className="inline-flex items-center gap-2 font-display text-xl font-semibold text-white">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-gradient-brand" />
              Learn GenAI
            </div>
            <p className="mt-2">
              © 2026{" "}
              <a href="https://sunmintz.com/" className="text-white hover:text-sun-gold transition-colors">sunmintz</a>. Built by{" "}
              <a href="https://suryaprakash.sunmintz.com/" target="_blank" rel="noopener noreferrer" className="text-white hover:text-sun-gold transition-colors">Suryaprakash Singh</a>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/terms" className="hover:text-white transition-colors">Terms &amp; Policy</Link>
            <a href="mailto:admin@sunmintz.com" className="hover:text-white transition-colors">Contact</a>
            <a href="https://github.com/sundante/sun-course-genai" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">GitHub</a>
            <a href="https://www.linkedin.com/in/suryaprakash-s-singh/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">LinkedIn</a>
            <a href="https://x.com/sunsindante" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">X / Twitter</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
