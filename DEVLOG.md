# DEVLOG: Hinglish Meeting Notes

## 2026-12-10: shipped in one run

**What got built:** a browser-only meeting-notes tool that turns a Hinglish or English call transcript into action items (owner, due date, confidence), decisions, topics, and Markdown output. Core logic is a pure TypeScript module with 21 Vitest cases; the UI is React with a preloaded sample call.

**Why this idea (scores, 1-5):**
| Idea | Demand | Gap | Feasible today | Recognition | LinkedIn/India reach | Total |
|---|---|---|---|---|---|---|
| Hinglish Meeting Notes | 4 | 5 | 5 | 4 | 5 | 23 |
| Prompt Regression Lab | 4 | 3 | 3 | 4 | 3 | 17 |
| Receipt OCR Ledger | 3 | 3 | 2 | 3 | 3 | 14 |

Trend signal: teams in India run calls in Hinglish, and most meeting tools are English-only and cloud-hosted. Picked this because a polished version fits in one run with no paid API and no upload of call content. Runners-up stay in the ROADMAP queue.

**Key decision:** rules, not a model. An LLM or in-browser model would add a 100+ MB download and a dependency on a hosted key, and the target use (explicit commitments such as "kar dunga", "kal tak") is well covered by a scored rule set. Each sentence gets a score: obligation phrase +2, English modal +1, due date +1, owner signal +1; it becomes an action at score 2 or more, and "high" confidence at 3 or more. Decision sentences are excluded from actions.

**Hard bug and fix:** the addressed-name regex `/(?:^|[.!?,]\s+)([A-Z][a-z]{2,}),\s/` missed `Okay, Sneha, release notes...`. The first match ("Okay,") consumed the comma that the second name needed as its left context, so the owner stayed `null`. Fix: switch the prefix to a lookbehind, `(?<=^|[.!?,]\s+)`, so the comma is not consumed. Covered by a unit test.

**Second bug:** topics were dominated by speaker names (`priya`, `ankit`) and Hindi filler (`dunga`). Fix: exclude speaker name tokens and add the future-tense Hindi forms to the marker list.

**Lint:** oxlint flagged a combining-character class in the Devanagari token regex. Fixed with `\p{Script=Devanagari}` and the `u` flag.

**Lesson:** for rule-based NLP, a lookbehind beats a consuming prefix whenever two matches can share a boundary character.

**Screenshots:** `marketing/` (gitignored).
