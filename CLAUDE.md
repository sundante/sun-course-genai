@AGENTS.md

# Project Conventions

## File Naming - Content Files

All content files under `src/content/` use zero-padded numeric prefixes (`01-`, `02-`, etc.).

- When files are deleted, **renumber the remaining files** so there are no gaps (e.g. if `01` and `02` are deleted, rename `03→01`, `04→02`, etc.)
- Keep `nav.yml` in sync with any file renames - it is the single source of truth for navigation
- Module folders are numbered in nav order (`01-Python-and-Systems` ... `23-Review`); a new top-level module needs a title -> slug entry in `MODULE_SLUG_MAP` (`src/lib/content/nav.ts`) - the build throws if one is missing. The module's content folder is derived from its pages, so there is no second map to update
- Moving or renaming a page changes its URL. Add the old -> new `/learn/...` path to `src/lib/content/legacy-redirects.json`; the 404 page forwards old URLs from that map (static export has no server-side redirects)
- Every module has the same nav shape: `Overview`, concept group(s) (`Concepts`, or named groups like `Core Pipeline` in large modules), `Code Labs`, `Case Studies` (the `SystemDesigns/` folder), and `Review` (`Q&A Review Bank` + `Summary & Key Terms`). Stats and home tiles treat every section except Code Labs / Case Studies / Projects / Review as concepts (`src/lib/content/navSections.ts`)
- Order follows the declared prerequisites: an `objectives` prerequisite may only link to an earlier page, unless it says "optional" or "later"
- Run `npm run check:content` after any content change: broken links, em dashes, numbering gaps, pages missing from `nav.yml`, invalid fence YAML, prerequisites that point ahead in the course

## Note Template & Course Fences

Every concept note follows this shape (module `INDEX.mdx` pages use the same `objectives` fence with `scope: module`):

1. `# Title` and a one-line definition
2. An `objectives` fence - 3-5 measurable "you will be able to..." outcomes, prerequisites, estimated time
3. The body (Mermaid per the Diagrams section; `audience-biz` / `audience-tech` divs where used)
4. `## Check Yourself` + a `quiz` fence (3-5 questions)
5. `## Exercises` + an `exercise` fence (derivations or hands-on tasks, with hidden solutions)
6. `## Study Notes`, then `## References` (primary sources with year + link)

Fences hold YAML and are rendered by `remarkCourseFences.ts` -> `CourseFences.tsx` / `Quiz.tsx`. String fields are Markdown (links to `.mdx` files are rewritten like any other link). Content is compiled as plain Markdown (`format: "md"`), so JSX components cannot be used in `.mdx` files - add a fence type instead.

```objectives
scope: page            # or "module" on INDEX pages
time: 45 min
outcomes:
  - Derive a model's KV-cache size from its configuration
prerequisites:
  - "[Attention Mechanisms](03-Attention-Mechanisms.mdx) - Q/K/V"
```

```quiz
- q: "Question text (Markdown)"
  options: ["first", "second", "third"]
  answer: 2              # 1-based number of the correct option
  explain: "Why - shown after answering"
- q: "Free-text question"
  answer: "Model answer, revealed on click"
```

```exercise
- title: Short title
  task: |
    Markdown task description
  hints: ["optional hint"]
  solution: |
    Markdown solution, hidden until clicked
```

```interactive
src: /labs/gpt/index.html   # a page under public/ - use the full filename (next dev does not serve folder index files)
title: Let's Build GPT, Visualized
poster: /labs/gpt/poster-light.jpg       # optional screenshot shown in the article (16:9); click opens the lab full screen
poster_dark: /labs/gpt/poster-dark.jpg   # optional, shown in dark mode
caption: "Markdown caption"
```

Interactive labs are standalone HTML pages in `public/labs/<name>/` (light default + dark toggle, following `localStorage.theme`); `check:content` fails if `src` or a poster does not exist. The article never runs a lab inline: it shows the poster with a play button, and `InteractiveEmbed.tsx` opens the lab in a full-viewport `<dialog>` closed with an ✕ (or Esc), which unloads the iframe. Labs are pop-ups, not pages: no "new tab" or "back to course" links. Labs built on someone else's work open with a thank-you card linking to the original sources (see `public/labs/gpt/`). Two-pane labs give the user a drag handle to resize the split. Capture a poster with headless Chrome, e.g. `--headless=new --window-size=1600,900 --virtual-time-budget=12000 --screenshot=... "file://.../index.html?theme=light&still#<step-id>"` (`?still` hides the lab's own play button), then `sips -Z 1280` to a JPEG.

Reference implementation: `src/content/17-Inference-and-Serving/Notes/01-KV-Cache-and-Inference-Optimization.mdx`.

## Punctuation

- Always use `-` (hyphen-dash) instead of the em dash character (U+2014) in all prose and content files - `npm run check:content` fails on any em dash under `src/`
- This applies to MDX content, component copy, and any user-facing text throughout the site

## Sidebar Numbering

- **Module-level** headings (e.g. "01. LLM Foundations") - rendered in `Sidebar.tsx > ModuleSection`, number is `NavModule.number` (1-based nav.yml order, computed in `nav.ts`)
- **Track labels** (Conceptual & Mathematical Foundations, Large Language Models, Fundamentals of AI Agents, Building with LLMs & Agents, Production & Operations, Industry Standards & Frontier, Capstones & Review) - `- track: Name` entries in `nav.yml`, rendered unnumbered above the first module of each track (`Sidebar.tsx > ModuleList`, `CurriculumTiles.tsx`)
- **Sub-concept leaf items** (e.g. "01 What Are AI Agents") - rendered in `Sidebar.tsx > NavLeaf`, index passed from `.map((child, i) => ...)` inside `NavSection`
- Section group labels (Concepts, Code Labs, etc.) are **not** numbered - they are structural groupings only

## Project Tracking

- `vibes/status.md` holds **only what is being built or still open** (in progress, backlog, known limits). It is not a feature inventory or a changelog - git history is the record of finished work
- After a build/coding session, remove what was completed and add anything newly open. Do this in the same session, don't defer it
- A dedicated checklist is deleted once complete; don't let finished checklists linger

## Asset Color Scheme

- Generate all assets (HTML pages, dashboards, diagrams, standalone UI mockups, etc.) with **light mode as the default look**, regardless of the viewer's system `prefers-color-scheme`
- Always include an explicit on-page toggle (e.g. via a `data-theme` attribute) to switch to dark mode - never ship a dark-only or light-only asset, and never let system preference silently override the light default

## Site UI Conventions

The site's own design system. Components live in `src/components/`.

- **Tokens**: colors and glass values are plain CSS custom properties in `:root` / `.dark` (`src/app/globals.css`), aliased into Tailwind utilities via `@theme inline`. Add new tokens the same way - a token missing from `@theme inline` gets no utility, and Tailwind v4 drops the class silently
- **Use tokens in components, never hard-coded colors**: `bg-sun-bg`, `bg-sun-surface`, `text-sun-dark`, `text-sun-muted`, `bg-glass-nav-bg`, etc. Hard-coded `bg-white` is what left the dark-mode chrome white (status.md Known Issue 12)
- **Palette**: `--sun-yellow` (`#FFDA47`) is the accent and stays the same in both themes (only surfaces and text swap); `--sun-coral` is the sparing secondary accent; `--sun-wip` is the WIP/disabled gray
- **Glass tokens** come in elevation tiers (`nav`, `panel`, `card`, `modal`, plus `scrim` for modal backdrops) with a `shadow-glass-sm/md/lg/glow` scale. Use them on chrome (header, sidebar, bottom bar, TOC, modals), not on article prose. The `blur-glass-*` scale is currently `0px` (flat surfaces) - change it in `globals.css`, never per component
- **Dark mode** is hand-rolled, with no theming library: an inline `<head>` script in `layout.tsx` reads `localStorage.theme` before hydration, and `ThemeToggle` flips the `.dark` class on `<html>`. Light is the default, and `prefers-color-scheme` is never read
- **Layout**: stock Tailwind breakpoints only. `lg:` is the cutover - persistent `Sidebar` + `TableOfContents` above it, `MobileNav` drawer and no TOC below it. Render the TOC only when the page has headings
- **Prose**: style MDX through `@tailwindcss/typography`'s `.prose` plus `--tw-prose-*` / `.prose` overrides in `globals.css`. Don't build custom table/callout/image components
- **MDX surface stays small**: `MdxComponents.tsx` overrides only `pre` and switches on the code language class (`mermaid`, `agent-navigator`); course fences go through `remarkCourseFences.ts`. A new interactive element = a new fence language, not a component
- **Audience split**: wrap prose in `<div class="audience-biz">` / `<div class="audience-tech">`; CSS hides them from `body[data-audience]`, which `AudienceToggle` / `AudienceSync` set and persist. No React component per block
- **Navigation behavior**: prev/next is computed across the whole flattened nav (it crosses module boundaries); sidebar sections auto-expand to reveal the active page. WIP status is automatic (`isStubFile()` in `nav.ts`, fewer than 8 body lines) - never hand-flag a page as WIP
- **TOC and search anchors**: `extractToc()` in `loader.ts` and the search index (`searchIndex.ts`) both skip fenced code, turn heading markdown into text with the shared `headingText()`, and slug it with `github-slugger`, so ids match `rehype-slug` exactly (including `-1`, `-2` duplicate suffixes). Change heading handling only in `headingText()`, never per caller
- **Course map** (`/map`, `CourseMap.tsx`) is drawn from `nav.yml` by `src/lib/content/courseMap.ts` (`getCourseMap()` + the pure `layoutWide()` / `layoutTall()`), so new modules and tracks appear on it automatically. Landmark names are the subtitles in `src/lib/content/moduleMeta.ts` - give a new module an entry there (it also controls the home page tile). Its colors are the `--map-*` tokens (day parchment / night map); never hard-code ink colors in the SVG. `sitemap.ts` / `robots.ts` also derive from `nav.yml`, on `SITE_URL` in `src/lib/site.ts`
- **Search** is a build-time index (`src/lib/content/searchIndex.ts` -> static route `src/app/search-index.json/route.ts`) searched in the browser by `Search.tsx` (MiniSearch). New content is indexed on build with no extra step
- **Look**: warm off-white page (`--sun-bg`), white cards, neutral hairlines (`border-sun-line`), real shadows. Gold to orange (`--sun-gold`/`--sun-orange`, `.text-gradient`, `.bg-gradient-brand`) is the accent; yellow stays for buttons and highlights. Headlines use the display face (`font-display`, Space Grotesk), body stays Inter
- **Motion is CSS only**, no animation library: `.rise` (on load), `.reveal` / `.reveal-x` (scroll-driven, `animation-timeline: view()`), `.aurora`, `.lift`, `.ticker`, all in `globals.css` and off under reduced motion. Don't give a `.reveal` element's section `overflow` - a scroll container captures the view timeline
- **Illustrations** live in `Illustrations.tsx` (`AgentTrace`, `HarnessDiagram` + `TRAJECTORY`): product-style, not clip-art - hairlines, mono labels, one orange accent, no glowing orbs or gradient icon tiles
- **Home page messaging is agent-first**: LLMs are the brain, the harness (tools, skills, memory, MCP, context, verifiers) makes the agent. The `#agents` section links each topic to its page
- **Top nav** is `SiteNav.tsx`, shared by the home header and the course `Header`: Home, Agents, Curriculum (`/learn`), AI Model Hub, Quiz, plus one `StartLearning` button. Keep it short
- **Home storyline** (one screen each): why (hero) -> how an agent works (`#agents`) -> what you will learn (`#agent-topics`) -> the course (`#curriculum`) -> proof (`#features`) -> where to begin (`#start`). Every start button says "Start learning" and goes to `/learn`: the curriculum hub inside the course shell (paths, a sample lesson, the readiness check, every module). Lesson pages and the hub share the home page type: display headings, mono numbers, `text-sun-subtle` eyebrows, hairline cards
- **Home page section lock**: `.snap-page` / `.snap-section` in `globals.css` (desktop only). A new home section needs `snap-section` and must fit one screen
- **sunmintz promotion** (`Sunmintz.tsx`: orb, product hub, note): product copy, colors and icons are hand-mirrored from `../sunmintz` (`src/config/products.js`). Unlaunched products carry `lab: true`
- **Confirm dialog**: `src/components/ui/confirm-dialog.tsx` (Radix) is the site's one confirm dialog - Cancel focused, Esc / outside click cancel. Use it for removals, clearing and resets; light toggles (a star) get an Undo toast instead
- **Model Hub favourites**: favourite labs per access section (`src/lib/models/favourites.ts`, tested in `scripts/models-normalize.test.mjs`), seeded with the top 5 labs per section, stored in `localStorage` (`models-favourites`); one `All labs` / `Favourites` switch (`LabViewSwitch`) at the top of the lab list. **Find a model** (`Finder.tsx` + `src/lib/models/match.ts`, tested in the same file): a plain-words task -> keyword rules spot needs (hard: modality, open weights, free; soft: skills, cost, speed, context), MiniSearch fuzzy-matches the rest, a shortlist with reasons; runs in the browser, no AI yet. Its filters (`FindFilters` / `filterFn` in `match.ts`, shown in the search card once there is a task, with Sort by and Show) cover access, platform, agent kit, lab, price, context, release date and features; platform = `hosts` from OpenRouter's per-model endpoints and tool calling / structured output from `supported_parameters`, both fetched by `npm run build:models` (run it before a deploy). Agent kits are honest: any kit via tool calling, plus each lab's native kit - no per-kit support is invented. **News** reads keyless, browser-allowed feeds only (Hacker News, Simon Willison's Atom feed, HF Daily Papers, HF trending models) plus the catalog's releases; sources on/off persist in `localStorage` (`models-news-sources`). Layout: a left menu (title, Models / Find a model / Benchmarks / News, then the section's own menu: Access + labs, task types, benchmark skills, or news sources + topics; shared parts in `Menu.tsx`, folded into a panel below `lg:`) and one slim sticky icon toolbar (search, sort, filters, layout, dashboard, check latest); the dashboard is closed by default so model cards come first
- **Don't build speculatively**: search, auth, progress tracking, code sandboxes and tests are backlog items in `vibes/status.md`; build them only when there's a concrete need

## Diagrams & Visual Explanations

- For architecture, pipeline, flow, state-machine, lifecycle, or comparison content, prefer a **Mermaid diagram** over prose-only explanations or ASCII-art box diagrams - not just black markdown windows with text content
- Mermaid already works with **zero setup** - ` ```mermaid ` fenced code blocks in any `.mdx` file are auto-rendered by `MermaidDiagram.tsx` via `MdxComponents.tsx`; no new dependency or wiring is needed
- **House style to imitate:** `src/content/10-Agent-Fundamentals/Notes/01-What-Are-AI-Agents.mdx`, `02-Anatomy-of-an-AI-Agent.mdx`, and `11-Agent-Building-Blocks/Notes/02-Agent-Memory.mdx` - emoji-labeled nodes, explicit per-node `style X fill:#... stroke:#...` overrides layered on the base theme, one `mindmap` for a component taxonomy. Match this look and feel; don't invent a new visual style per page.
- Pick the diagram type to match the content, not habit:
  - `flowchart LR` / `flowchart TD` - pipelines, architectures, decision flows
  - `stateDiagram-v2` - lifecycles / state machines (e.g. connection states, session states)
  - `sequenceDiagram` - protocol or call flows between actors/services
  - `mindmap` - taxonomies / component breakdowns
- **Node conventions** (as in the reference files): lead key node and subgraph labels with one representative emoji (🧠 LLM/reasoning, 🔧 tools, 📋 planning, 💾 memory, 🛡️ guardrails, ✅ result); quote labels (`A["🧠 LLM"]`); group related nodes with `subgraph ID["emoji Title"]`; leave emoji off `mindmap` root branches
- `MermaidDiagram.tsx` falls back to showing the raw fence text in a bordered `<pre>` if a diagram fails to parse - a diagram that renders as text means broken syntax, not a missing dependency
- Colors are handled by the shared warm/earth-tone theme in `MermaidDiagram.tsx` (`themeVariables` cScale palette) - only add per-node `style` overrides when distinguishing categories/stages within one diagram, matching the reference files above; don't hand-roll a new palette
- **Still use a table, not a diagram**, for genuinely tabular attribute comparisons (e.g. Framework Comparison, PEFT Methods Comparison, Model Family Comparison) - tables read better than diagrams when the content is a grid of attributes x options
- **ASCII is fine** for conventional directory-tree listings (e.g. `src/`, file trees) - these are a documentation convention, not a diagram substitute
- Skip diagram conversion for the Q&A review banks (`Notes/*-Interview-QA-Bank.mdx`) and `23-Review/` - Q&A prose format, not diagram-shaped content
