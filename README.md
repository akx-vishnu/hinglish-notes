# Hinglish Meeting Notes

![hinglish-notes running at https://hinglish-notes-akshaj.vercel.app](docs/screenshot.png)

Paste a sprint call in English, Hindi or Hinglish and get action items with owners and due dates, decisions, and topics, as Markdown. It runs fully in the browser: no upload, no account, no API key.

**Live:** https://hinglish-notes-akshaj.vercel.app

## Features

- **Action items** from Hinglish commitments such as `Main Thursday tak finish kar dunga`, `Ankit ko request karni hai, kal tak`, and English `will`, `please`, `by Friday`.
- **Owner detection**: `@mention`, `Name ko` / `Name ne` / `Name will`, addressed names (`Sneha, ...`), and first-person statements (`main`, `mai`, `I'll`) attributed to the speaker.
- **Due dates** (aaj, kal, parso, weekdays, next week, `12 Dec`) pulled from the sentence.
- **Confidence per item** (high / medium) so you know what to double-check.
- **Decisions** (`decided`, `approved`, `final decision`, `pakka`), kept separate from actions.
- **Language label** (English / Hinglish / English + a little Hindi) from Hindi function-word share.
- **Copy or download** the notes as Markdown with checkboxes.
- Preloaded sample call, empty state, and a no-match state.

## Architecture

```mermaid
flowchart LR
  A[Transcript textarea] --> B[parseTranscript<br/>speaker + line numbers]
  B --> C[splitSentences]
  C --> D[scoreAction<br/>obligation, English modal,<br/>due date, owner signal]
  C --> E[extractDecisions]
  B --> F[detectLanguage / extractTopics]
  D --> G[Analysis]
  E --> G
  F --> G
  G --> H[React UI<br/>action list, decisions, stats]
  G --> I[toMarkdown] --> J[Copy / Download .md]
```

- `src/lib/notes.ts`: pure, dependency-free engine. All NLP is rules and regexes, so it is deterministic and easy to test.
- `src/lib/notes.test.ts`: 21 Vitest cases covering parsing, owners, due dates, decisions, language, topics, and Markdown output.
- `src/App.tsx`: UI. `analyzeTranscript` runs on every keystroke via `useMemo`; it is fast enough for a full call transcript.

## Tech stack

React 19, TypeScript (strict), Vite, Vitest + Testing Library (jsdom), oxlint, GitHub Actions CI.

## Run locally

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # unit tests
npm run lint && npm run typecheck && npm run build
```

## Limits (by design)

This is a rule engine, not a language model. It is good at explicit commitments and common Hinglish phrasing, and it will miss implicit ones or misread a few Hindi words that double as English (for example `kal` can mean "tomorrow" or "yesterday"). The output is a draft: check it before sharing.

## Built by

[Akshaj V Nair](https://akshajvnair.vercel.app)

[![GitHub: akx-vishnu](https://img.shields.io/badge/GitHub-akx--vishnu-181717?logo=github)](https://github.com/akx-vishnu)
