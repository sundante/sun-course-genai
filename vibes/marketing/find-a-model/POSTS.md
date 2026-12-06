# Find a model - launch posts

Link: https://learngenai.sunmintz.com/models#find (opens the Find a model section directly)

Images in `png/`, light and dark of each. Re-render after editing `social.html` (open it in a browser, `?v=square|landscape|story|c1..c4`, toggle dark top right):

```sh
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$C" --headless=new --hide-scrollbars --window-size=1080,1080 --virtual-time-budget=8000 \
  --screenshot="$PWD/png/square-light.png" "file://$PWD/social.html?v=square&theme=light&still"
```

| Image | Size | Use on |
|---|---|---|
| `square-*` | 1080x1080 | Instagram feed, LinkedIn, Facebook, Threads |
| `landscape-*` | 1200x675 | X, LinkedIn / Facebook link posts, Bluesky, Reddit |
| `story-*` | 1080x1920 | Instagram / Facebook / LinkedIn stories, Reels / TikTok / Shorts cover |
| `c1`-`c4` | 1080x1350 | Carousel: Instagram, LinkedIn (upload as a PDF document post) |

The shortlist in the images is the real output for its prompt on the 2026-12-05 catalog. If the catalog changes a lot before posting, re-check it.

---

## LinkedIn (carousel c1-c4, or square)

A new AI model ships almost every week. 340 models from 54 labs, and the honest question is always the same: which one fits *my* task?

So we built **Find a model** into the AI Model Hub on Learn GenAI.

Describe what you're building in plain words - "a coding agent that fixes bugs across a large codebase, budget friendly" - and it:

→ reads what the task needs (low cost, long context, coding, tool use)
→ shortlists models ranked on independent benchmark scores, price and context
→ tells you *why* each one made the list

Guessed a need wrong? Drop it with one tap and the list re-ranks. Then open a model or compare a few side by side.

Free, no sign-up: https://learngenai.sunmintz.com/models#find

What task would you test it with? 👇

#AI #LLM #GenerativeAI #AIAgents #MachineLearning

## X / Bluesky / Threads (landscape)

Stop scrolling 340 models.

Describe your task in plain words → get a shortlist of LLMs, with the reasons (benchmarks, price, context).

New in the AI Model Hub, free: https://learngenai.sunmintz.com/models#find

**Thread follow-up (optional):**

1/ How it works: "a coding agent that fixes bugs in a large codebase, budget friendly" → it spots Low cost · Long context · Coding · Tool use, then ranks 340 models on independent benchmarks + price + context.
2/ Every pick says why: "Coding 55.9% · Agents 69.8% · $0.02 / 1M in · 1M context".
3/ Wrong guess? Tap ✕ on a need and it re-ranks. Then compare side by side.

## Instagram (carousel c1-c4 or square; story for Stories)

Which AI model fits your task? 🤔
340 models. 54 labs. One sentence.

Describe what you're building → get a shortlist with the reasons ✅

Free, no sign-up - link in bio 🔗

#AI #ChatGPT #LLM #AItools #GenerativeAI #TechTips #BuildInPublic

Story sticker: link to https://learngenai.sunmintz.com/models#find, text "Find your model".

## Facebook (square or landscape)

Picking an AI model shouldn't take an afternoon of comparison tables.

Our new **Find a model** tool lets you describe your task in plain words and shortlists models for it - with the reasons, from real benchmark scores, prices and context sizes. 340 models, 54 labs, free and no sign-up.

Try it: https://learngenai.sunmintz.com/models#find

## Reddit (landscape; r/LocalLLaMA, r/artificial, r/SideProject - check each sub's self-promo rules first)

**Title:** I built a "describe your task, get a model shortlist" tool over 340 LLMs - feedback welcome

**Body:** You type what you're building in plain English. It picks out needs (images, audio, open weights, budget, long context, coding / agent / math skills), filters on the hard ones, and ranks the rest using Epoch AI benchmark scores, OpenRouter prices and context, and release date. Every pick lists why it's there, and you can drop a need it guessed wrong.

It's keyword rules + fuzzy matching for now (runs in your browser, no LLM), so I'd love to hear prompts where the shortlist is off. https://learngenai.sunmintz.com/models#find
