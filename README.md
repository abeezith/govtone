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

5. **Agentic Flow** (the "Agentic Flow" tab): one agent loop, two sections. Each keeps its own question, run and answer, and gives the agent only its own tools.
   - **Decision Making** (Assignment 4): connect the [TB review server](mcp-server/README.md), ask whether the approach works, borrow a practice, log a decision and draft the memo.
   - **Follow-up** (Assignment 3): paste action items from Meeting Ledger, ask what is overdue, and get a polite nudge. See below.
   - **How they connect:** after a decision or memo is saved, its items appear in Follow-up with owners and dates. "Add from the decision log" brings them back on any later day. One click drafts the email to the districts, or the reminder to silent ones, in Tone check, where the rewrite uses NVC and the usual checks. "Immediately" is kept when it is about referring a patient. GovTone sends nothing itself.
   - The panel makes this link in code (`src/handoff.js`), from the log's own words and figures. The model is used only for the rewrite and the nudge.

## Follow-up (Agentic Flow tab)

**Demo video (3 min):** [My AI Agent Tried to Go Back in Time (Then Fixed Itself)](https://youtu.be/iOo_0tBGkBY)

Ask "What's overdue, and who should I nudge first?" An LLM alone gets this wrong: it doesn't know your action items or today's date, and it miscounts working days. The agent calls tools in a loop instead, and every query carries the whole history: question, replies, tool calls and tool results.

```
question -> LLM -> tool call -> tool result -> LLM -> ... -> LLM -> final answer   (at most 8 queries)
```

The panel shows the full reasoning chain: each query, what the model said, each tool call with its input, and each result or error. **Copy log** and **Download log** save the run as Markdown.

| Tool | What it does | Example of a helpful error |
|---|---|---|
| `find_open_actions` | Finds items by status (open, overdue, done, all) and owner | `Nobody called "Rahul" owns an action item. Owners in this list: Ravi, Meena...` |
| `count_working_days_late` | Counts working days late, Monday to Saturday (or Monday to Friday if you type Saturday), skipping Sundays and holidays | `There is no action item "A9". Valid ids are A1, A2...` |
| `check_nudge_tone` | Runs GovTone's tone rules on the agent's draft, which must be in English | `The draft is not in English... rewrite it and check it again.` |
| `set_reminder` | Suggests a Chrome reminder. You confirm it before it is set | `2026-12-25 is not a working day (Christmas). The next working day is 2026-12-26.` |

An error goes back to the model as a tool result, so it can correct its own call.

**Examples.** Three made-up lists are built in ("Try a made-up list"). Dates are counted back from the day you run them. The working days expected for a fixed date are worked out by hand in `tests/agent.test.js`.

| Example | Question | Tools used |
|---|---|---|
| Screening camp review | What's overdue, and who should I nudge first? Draft the message. | `find_open_actions` ×1, `count_working_days_late` ×1, `check_nudge_tone` ×1, `set_reminder` ×2 (first call refused, second one corrected). [Log](docs/logs/1-screening-camp.md) |
| District data meeting | How many working days late is Dr Sinha? Draft a polite follow-up. Remind me tomorrow at 10:00. | `find_open_actions` ×1, `count_working_days_late` ×1, `check_nudge_tone` ×1, `set_reminder` ×2 (Christmas refused, moved to the next working day). [Log](docs/logs/2-district-data-meeting.md) |
| Hinglish notes | Sunita ke kaunse kaam late hain, aur kitne working days? | `find_open_actions` ×1, `count_working_days_late` ×1, `check_nudge_tone` ×1. [Log](docs/logs/3-hinglish.md) |

_These are real runs on Gemini 3.5 Flash-Lite, 24 December 2026, with Saturday marked as a day off._

**Good to know**
- It works with Gemini or Claude, using your own key. Each query is one request and a run takes several, so free tiers run out quickly. A per-minute limit is waited out; a daily limit stops the run with a clear message.
- The agent drafts messages. It cannot send them.

## TB review tools (Assignment 4)

The same agent can use tools from an MCP server. [`mcp-server/`](mcp-server/README.md) is one: it helps a state TB programme head decide whether the current approach works. It has twelve tools, including a live study search, a decision log in a local file and an interactive page built with [Prefab](https://prefab.prefect.io).

The agent asks the server which tools it has, so nothing about them is written into the extension. Every tool that changes data waits for your approval. How to run it, and the single prompt that uses everything: [mcp-server/README.md](mcp-server/README.md).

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

Code map: `src/lint.js` (local rules), `src/prompt.js` (prompt), `src/schema.js` (JSON schema + validator), `src/providers.js` (Claude and Gemini streaming), `src/partial.js` (shows the rewrite while JSON streams), `src/guards.js` (guardrails), `src/engine.js` (validate, retry, fallback), `src/bench.js` (benchmark scoring), `src/metrics.js` (local usage log), `src/agent.js` (agent loop and log), `src/agent-tools.js` (the four tools, and approval for a server's tools), `src/mcp-client.js` (talks to an MCP server), `src/actions.js` (reads the pasted list, date maths), `src/reminders.js` (Chrome alarms), `src/samples.js` (made-up lists), `src/background.js` (toolbar and menu), `src/content.js` (reads and writes the compose box), `sidepanel/`, `options/`. No build step, no dependencies.

## Roadmap

- **0.1:** local check, four readers, three lengths, BYO-key rewrite, Gmail and Outlook web.
- **0.2:** streaming, Gemini Flash and Claude Haiku, schema-validated JSON with retry and fallback, NVC, guardrails, settings, benchmark, local usage log.
- **0.2.x:** golden set of 50 real (anonymised) emails, false-alarm button, custom phrase lists, subject-line check.
- **0.3:** follow-up agent with four tools and a visible reasoning chain.
- **0.4:** the agent can use tools from a local MCP server, with approval before every change.
- **Later:** Hindi and Odia rewrite, escalation ladder (gentle follow-up → reminder → escalation), shared engine with FormPilot.

## Licence

MIT
