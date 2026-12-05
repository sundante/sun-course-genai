import type { CSSProperties } from "react";

// Home page visuals. Product-style, not clip-art: a real-looking agent trace, and a schematic of the
// harness drawn in hairlines with mono labels. Colors come from the sun-* tokens; motion lives in
// globals.css (.rise, .stage-ring, .packet) and SVG animateMotion, all off under reduced motion.

const mono = "var(--font-mono)";
const sans = "var(--font-sans)";

// ---------------------------------------------------------------------------------------------
// Hero: one agent run, as a trace

type Kind = "goal" | "ctx" | "plan" | "tool" | "mcp" | "think" | "edit" | "verify" | "done";
const TRACE: [string, Kind, string, string?, ("ok" | "fail")?][] = [
  ["00.00", "goal", "Fix the failing checkout test and open a PR"],
  ["00.41", "ctx", "AGENTS.md, 3 files, skill: run-tests", "4.2k tok"],
  ["01.12", "plan", "reproduce → locate cause → patch → verify"],
  ["01.30", "tool", "bash  npm test checkout", "1 failed", "fail"],
  ["02.05", "mcp", "github.get_issue(#482)", "210 ms"],
  ["02.48", "think", "total is rounded before tax is applied"],
  ["03.10", "edit", "src/cart/total.ts", "+4 −2"],
  ["03.52", "tool", "bash  npm test", "14 passed", "ok"],
  ["04.06", "verify", "diff reviewed · guardrails passed", "pass^3", "ok"],
  ["04.20", "done", "PR #483 opened · trace saved"],
];
const KIND_COLOR: Record<Kind, string> = {
  goal: "text-white", ctx: "text-sky-300", plan: "text-violet-300", tool: "text-amber-300", mcp: "text-emerald-300",
  think: "text-zinc-400", edit: "text-pink-300", verify: "text-emerald-300", done: "text-white",
};

/** A dark console showing an agent run line by line - fixed colors, same in both themes */
export function AgentTrace({ className = "" }: { className?: string }) {
  return (
    <figure className={`overflow-hidden rounded-xl border border-white/10 bg-zinc-950 text-[12.5px] leading-6 text-zinc-300 shadow-glass-lg ${className}`} aria-label="An example agent run: plan, tool calls, an MCP call, an edit, tests and verification, then a pull request">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 font-mono text-[11px] text-zinc-500">
        <span>agent run · checkout-fix</span>
        <span className="inline-flex items-center gap-1.5 text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> completed
        </span>
      </div>
      <ol className="px-4 py-3 font-mono">
        {TRACE.map(([t, kind, text, meta, status], i) => (
          <li key={t} className="rise grid grid-cols-[3.2rem_4.2rem_1fr_auto] gap-2" style={{ "--i": i + 4 } as CSSProperties}>
            <span className="text-zinc-600">{t}</span>
            <span className={`uppercase ${KIND_COLOR[kind]}`}>{kind}</span>
            <span className="truncate text-zinc-300">{text}</span>
            <span className={status === "ok" ? "text-emerald-400" : status === "fail" ? "text-rose-400" : "text-zinc-500"}>{meta}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-white/10 px-4 py-2.5 font-mono text-[11px] text-zinc-500">
        <span>9 steps</span><span>18.4k tokens</span><span>$0.042</span><span>4m 20s</span>
        <span className="ml-auto text-zinc-400">model + harness</span>
      </div>
    </figure>
  );
}

// ---------------------------------------------------------------------------------------------
// Agents section: the harness, as a schematic

type Part = { x: number; y: number; title: string; sub: string; stage?: number };
const W = 176;
const H = 58;
const PARTS: Part[] = [
  { x: 190, y: 92, title: "Context", sub: "what the model sees", stage: 1 },
  { x: 392, y: 92, title: "Memory", sub: "what survives resets" },
  { x: 594, y: 92, title: "Skills", sub: "know-how on demand" },
  { x: 190, y: 228, title: "Planner", sub: "goal → steps" },
  { x: 594, y: 228, title: "Router", sub: "picks the capability" },
  { x: 190, y: 364, title: "Guardrails", sub: "policy · approvals" },
  { x: 392, y: 364, title: "Verifier", sub: "checks the work", stage: 5 },
  { x: 594, y: 364, title: "Trace", sub: "every step, logged" },
];
const ENV = ["tools", "mcp servers", "sandbox", "apis", "files", "browser"];
const CX = 480;
const CY = 257;

/** The steps the diagram lights up, in order; the home page lists the same ones */
export const TRAJECTORY = [
  ["Intent", "you state a goal"],
  ["Context", "the harness builds what the model sees"],
  ["Decision", "the model picks the next step"],
  ["Action", "a tool, MCP server or sandbox runs it"],
  ["Observation", "the results flow back"],
  ["Verification", "the work is checked"],
  ["Outcome", "a result, with a trace of how"],
] as const;

function Lit({ stage, children }: { stage?: number; children: React.ReactNode }) {
  return stage === undefined ? null : <g className="stage-ring" style={{ "--s": stage } as CSSProperties}>{children}</g>;
}

const ink = { stroke: "var(--sun-dark)", strokeOpacity: 0.16, strokeWidth: 1 };
const accent = { stroke: "var(--sun-orange)", strokeWidth: 1.5 };

function Box({ x, y, w, h, title, sub, stage, label }: { x: number; y: number; w: number; h: number; title: string; sub?: string; stage?: number; label?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx="6" fill="var(--sun-surface)" {...ink} />
      <Lit stage={stage}><rect width={w} height={h} rx="6" fill="none" {...accent} /></Lit>
      {label && <text x="12" y="17" fontSize="9" letterSpacing="1.5" fill="var(--sun-subtle)" fontFamily={mono}>{label}</text>}
      <text x="12" y={label ? 36 : 25} fontSize="13.5" fontWeight="600" fill="var(--sun-dark)" fontFamily={sans}>{title}</text>
      {sub && <text x="12" y={label ? 52 : 43} fontSize="11" fill="var(--sun-muted)" fontFamily={mono}>{sub}</text>}
    </g>
  );
}

/** A goal enters the harness; the model reasons at its centre; the harness acts on the environment,
 *  observes, verifies and returns an outcome. Each step lights up in turn, in time with the step list. */
export function HarnessDiagram({ className = "" }: { className?: string }) {
  const act = `M ${CX + 40} ${CY + 44} L 580 310 L 580 498`;
  const observe = `M 380 498 L 380 310 L ${CX - 40} ${CY + 44}`;
  return (
    <svg viewBox="0 0 1000 610" className={className} role="img" aria-label="An agent harness: a goal enters the harness, which gives the model context, memory and skills, routes its decisions to tools, MCP servers and a sandbox, verifies the results and returns an outcome with a trace.">
      <defs>
        <pattern id="hd-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.9" fill="var(--sun-dark)" fillOpacity="0.12" />
        </pattern>
        <marker id="hd-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 z" fill="var(--sun-dark)" fillOpacity="0.55" />
        </marker>
      </defs>

      {/* harness frame */}
      <rect x="160" y="40" width="640" height="420" rx="10" fill="url(#hd-dots)" {...ink} />
      <text x="176" y="64" fontSize="10.5" letterSpacing="2" fill="var(--sun-dark)" fontFamily={mono}>AGENT HARNESS</text>
      <text x="784" y="64" textAnchor="end" fontSize="10.5" fill="var(--sun-subtle)" fontFamily={mono}>orchestrates the run</text>

      {/* wiring */}
      {PARTS.map((p) => (
        <line key={p.title} x1={p.x + W / 2} y1={p.y + H / 2} x2={CX} y2={CY} {...ink} />
      ))}
      {PARTS.map((p) => <Box key={p.title} x={p.x} y={p.y} w={W} h={H} title={p.title} sub={p.sub} stage={p.stage} />)}

      {/* the model: a dark chip, the same in both themes */}
      <g transform={`translate(${CX - 78} ${CY - 44})`}>
        <rect width="156" height="88" rx="8" fill="#16161a" />
        <rect x="8" width="140" height="2" fill="var(--sun-orange)" />
        <text x="78" y="42" textAnchor="middle" fontSize="12" letterSpacing="3" fill="#fff" fontFamily={mono}>MODEL</text>
        <text x="78" y="62" textAnchor="middle" fontSize="11" fill="#a1a1aa" fontFamily={mono}>reasoning core</text>
      </g>
      <Lit stage={2}><rect x={CX - 84} y={CY - 50} width="168" height="100" rx="11" fill="none" {...accent} /></Lit>

      {/* act / observe, with packets moving along them */}
      <path id="hd-act" d={act} fill="none" stroke="var(--sun-dark)" strokeOpacity="0.5" markerEnd="url(#hd-tip)" />
      <path id="hd-obs" d={observe} fill="none" stroke="var(--sun-dark)" strokeOpacity="0.5" strokeDasharray="3 4" markerEnd="url(#hd-tip)" />
      <Lit stage={3}><path d={act} fill="none" {...accent} strokeWidth="2" /></Lit>
      <Lit stage={4}><path d={observe} fill="none" {...accent} strokeWidth="2" /></Lit>
      <g className="packet">
        <circle r="3.5" fill="var(--sun-orange)">
          <animateMotion dur="2.4s" repeatCount="indefinite"><mpath href="#hd-act" /></animateMotion>
        </circle>
        <circle r="3.5" fill="var(--sun-orange)">
          <animateMotion dur="2.4s" begin="1.2s" repeatCount="indefinite"><mpath href="#hd-obs" /></animateMotion>
        </circle>
      </g>
      <text x="592" y="484" fontSize="10.5" letterSpacing="1.5" fill="var(--sun-dark)" fontFamily={mono}>01 ACT</text>
      <text x="368" y="484" textAnchor="end" fontSize="10.5" letterSpacing="1.5" fill="var(--sun-dark)" fontFamily={mono}>02 OBSERVE</text>

      {/* environment */}
      <rect x="160" y="500" width="640" height="96" rx="10" fill="var(--sun-surface)" {...ink} strokeDasharray="4 4" />
      <Lit stage={3}><rect x="160" y="500" width="640" height="96" rx="10" fill="none" {...accent} /></Lit>
      <text x="176" y="524" fontSize="10.5" letterSpacing="2" fill="var(--sun-dark)" fontFamily={mono}>ENVIRONMENT</text>
      {ENV.map((e, i) => (
        <g key={e} transform={`translate(${176 + i * 102} 540)`}>
          <rect width="94" height="38" rx="5" fill="var(--sun-bg)" {...ink} />
          <text x="47" y="23.5" textAnchor="middle" fontSize="11" fill="var(--sun-dark)" fontFamily={mono}>{e}</text>
        </g>
      ))}

      {/* in and out */}
      <Box x={8} y={218} w={132} h={78} label="INPUT" title="Goal" sub="what to get done" stage={0} />
      <path d="M 140 257 L 186 257" stroke="var(--sun-dark)" strokeOpacity="0.5" markerEnd="url(#hd-tip)" />
      <path d="M 770 257 L 852 257" stroke="var(--sun-dark)" strokeOpacity="0.5" markerEnd="url(#hd-tip)" />
      <Box x={856} y={218} w={136} h={78} label="OUTPUT" title="Outcome" sub="result + trace" stage={6} />
    </svg>
  );
}
