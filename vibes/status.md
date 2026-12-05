# Learn GenAI - Open Work

Only what is being built or still open. Finished work is removed from this file: the record of it is the git history
(the full inventory and changelog up to 2026-12-05 are in `git log -p -- vibes/status.md`).

URL: https://learngenai.sunmintz.com - deploy: see [DEPLOY.md](../DEPLOY.md)

## In progress

- [ ] **Ship the SSH deploy**: set the GitHub secrets, then merge `dev` to `main`.
- [ ] **Release the 2026-12-05 site changes** (sunmintz orb and product hub, site-wide top nav, home section lock,
      curriculum sneak peek, Terms & Policy). Check by hand first:
  - [ ] Section scroll lock with a real mouse and trackpad
  - [ ] Orb hover, click and touch; dark mode
  - [ ] Phone and tablet widths, including the ☰ menu
  - [ ] admin@sunmintz.com receives mail
  - [ ] Terms wording reviewed; the first-visit popup says "Each page was reviewed before publishing" - confirm or remove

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

- [ ] Accounts, bookmarks, cross-device progress, discussion threads

## Known limits

- No staging environment; rollback means deploying an older commit.
- GPU paths of several labs are unverified (MNIST CUDA AMP, GPT-from-scratch default preset, QLoRA/TRL, vLLM, Helm,
  Triton).
- The GPT lab loads the YouTube IFrame API and Google Fonts at runtime.
- `ng-video-lecture` has no LICENSE file; the reproduced MIT notice has no year.
