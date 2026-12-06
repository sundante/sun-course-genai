# Learn GenAI - Open Work

Only what is being built or still open. Finished work is removed from this file: the record of it is the git history
(the full inventory and changelog up to 2026-12-05 are in `git log -p -- vibes/status.md`).

URL: https://learngenai.sunmintz.com - deploy: see [DEPLOY.md](../DEPLOY.md)

## In progress

- [ ] **Release the 2026-12-05 site changes** (redesign: new tokens, display font, agent-first home page with scroll motion
      and illustrations, new `/learn` curriculum hub + Start learning button, simplified nav; sunmintz orb and product hub, site-wide top nav, home section lock, curriculum sneak peek,
      Terms & Policy, Model Hub favourites). Check by hand first:
  - [ ] Model Hub favourites: star / unstar, select-and-remove, clear all, reset, undo, on a phone too
  - [ ] Model Hub section menus (not yet deployed): Find a model use cases + filters (platform, access, agent kit...), task types, benchmark skills, news sources + topics; on a phone too
  - [ ] Model Hub "Find a model": try real tasks, drop a wrong need, open / compare from the shortlist; tune the
        keyword rules in `src/lib/models/match.ts` where the shortlist is off
  - [ ] Scroll animations in Chrome and Safari (Firefox shows the static page), and with reduced motion on
  - [ ] Dark mode across home, lessons, Model Hub and map
  - [ ] Decide whether `/map` stays (now linked from the home Curriculum section, `/learn` and the sidebar, not the top nav)
  - [ ] Section scroll lock with a real mouse and trackpad
  - [ ] Orb hover, click and touch; dark mode
  - [ ] Phone and tablet widths, including the ☰ menu
  - [ ] admin@sunmintz.com receives mail
  - [ ] Terms wording reviewed; the first-visit popup says "Each page was reviewed before publishing" - confirm or remove

- [ ] **Launch posts** (`vibes/marketing/`: images + copy per platform): `model-hub/` first, then `find-a-model/` a few
      days later. Post only after the release is live - Find a model links go to `/models#find`

## Content

- [ ] 08 Training LLMs from Scratch: Q&A Review Bank, and the planned builds (GPT-2 124M on FineWeb-Edu, Llama-style
      decoder, MoE, tokenizer from scratch)
- [ ] KV Cache note (17-01) has no one-line definition, so its home page preview card is title only
- [ ] More system-design case studies
- [ ] Runnable code labs (CodeSandbox / StackBlitz)
- [ ] More interactive labs, next candidate: self-attention

## Engineering

- [ ] PR check workflow: lint, `tsc --noEmit`, `check:content`, build (nothing runs on PRs today)
- [ ] Application tests (only `test:models` exists)
- [ ] Progress tracking ("mark lesson complete", localStorage first)

## Later

- [ ] AI backend for "Find a model" (an LLM reads the task and ranks the catalog). The site is a static export, so it
      needs a hosted endpoint first; `findModels()` is the one function to swap

- [ ] Accounts, bookmarks, cross-device progress, discussion threads

## Known limits

- No staging environment; rollback means deploying an older commit.
- GPU paths of several labs are unverified (MNIST CUDA AMP, GPT-from-scratch default preset, QLoRA/TRL, vLLM, Helm,
  Triton).
- The GPT lab loads the YouTube IFrame API and Google Fonts at runtime.
- `ng-video-lecture` has no LICENSE file; the reproduced MIT notice has no year.
