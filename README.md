# GovTone

Write to officials, partners and donors politely, briefly and without sounding like AI.

GovTone is a free, open-source Chrome and Edge extension for people in Indian government, NGO, CSR and consulting work. It checks your email in Gmail, Outlook web or any text box, then (optionally) rewrites it in the right register using your own Claude or Gemini API key.

Personal project built while learning in the EAG course. Same approach as RedactKaro: small, local-first, open source.

## What it does

1. **Pick the reader:** senior official, partner, donor or your team. Pick a length: short (120 words), medium (200) or long (350).
2. **Local check, on your device:**
   - Phrases that read as AI-written ("I hope this email finds you well", "delve", "leverage", "seamless", "Furthermore,", heavy em dashes and more).
   - Words that read as directive to a senior reader ("you must", "ASAP", "please ensure", "as I mentioned", "why haven't").
   - Register: missing salutation or closing, "Hi/Hey" to an official, exclamation marks, "kindly" or "Sir" overuse.
   - Length against your target, and very long sentences.
   - Each issue comes with a suggested fix, and the draft gets a 0–100 score.
3. **Optional rewrite (Claude Haiku, Sonnet, Opus or Gemini Flash):**
   - The reply **streams** into the panel as it is written.
   - The model must return **JSON that follows a schema** (`src/schema.js`): `rewrite`, `changes`, `tone_score`, `facts_kept`, `missing_inputs`, and an `nvc` strip (Observation, Feeling, Need, Request) when the draft is a complaint or conflict.
   - **Every reply is validated.** If it fails, GovTone retries once and tells the model exactly what was wrong. If that fails too, it tries the other provider, then falls back to the local suggestions.
   - **Guardrails**, checked in code: no invented numbers or dates, no new promises or threats, no foul language, same language as the draft (English, Hindi or Hinglish), facts really kept, prompt-injection text treated as data, personal data (Aadhaar, PAN, mobile, email) masked before sending if you choose.
   - **Replace in page stays locked** until every check passes, including no missing inputs (such as a date the model could not know) and a tone score above your threshold. Copy always works.
4. **Benchmark** (`benchmark/benchmark.html`, linked from Settings): runs 16 synthetic emails × N runs on two models and produces a results table (success, valid-JSON rate, latency, cost). See [docs/RESULTS.md](docs/RESULTS.md) once it has been run.

## Install (developer mode)

1. Download or clone this repository.
2. Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and pick the folder.
3. Click the GovTone icon to open the side panel. For rewrite, open **Settings** and paste a Claude API key from [console.anthropic.com](https://console.anthropic.com) and/or a free Gemini key from [Google AI Studio](https://aistudio.google.com/apikey).

## Use

- In Gmail or Outlook: click inside your draft, click the GovTone icon, press **Get text from page**. Select part of the draft first to check only that part.
- Anywhere else: click the GovTone icon on that page and press **Get text from page**, or right-click a text box and choose **Check tone with GovTone**, or paste the draft into the panel.

## Privacy

The check never leaves your browser. Rewrite sends the draft to the provider you chose (Anthropic or Google) only when you press the button, with your own key. A small usage log (numbers only, never text) stays in your browser. No analytics, no servers. See [PRIVACY.md](PRIVACY.md).

## Develop

```bash
npm test        # linter golden set, schema, guardrails, streaming parser, engine retry/fallback, benchmark scoring
npm run zip     # package for the Chrome Web Store
```

Code map: `src/lint.js` (local rules), `src/prompt.js` (prompt), `src/schema.js` (JSON schema + validator), `src/providers.js` (Claude and Gemini streaming), `src/partial.js` (shows the rewrite while JSON streams), `src/guards.js` (guardrails), `src/engine.js` (validate, retry, fallback), `src/bench.js` (benchmark scoring), `src/metrics.js` (local usage log), `src/background.js` (toolbar and menu), `src/content.js` (reads and writes the compose box), `sidepanel/`, `options/`. No build step, no dependencies.

## Roadmap

- **0.1:** local check, four readers, three lengths, BYO-key rewrite, Gmail and Outlook web.
- **0.2:** streaming, Gemini Flash and Claude Haiku, schema-validated JSON with retry and fallback, NVC, guardrails, settings, benchmark, local usage log.
- **0.2.x:** golden set of 50 real (anonymised) emails, false-alarm button, custom phrase lists, subject-line check.
- **0.3:** Hindi and Odia rewrite, escalation ladder (gentle follow-up → reminder → escalation), shared engine with FormPilot.

## Licence

MIT
