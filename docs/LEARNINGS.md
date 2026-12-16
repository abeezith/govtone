# GovTone learning log (EAG course)

One entry per assignment, in STARR format: **S**ituation, **T**ask, **A**ction, **R**esult, **R**eflection.
The newest entry goes at the top.

---

## Assignment 2: Streaming, structured JSON output and a two-model benchmark (in progress)

**Situation.** GovTone 0.1 rewrites text with Claude and gets back free text. The extension can't reliably tell the rewrite apart from the comments around it, and nothing checks whether the reply is correct.

**Task.** Connect GovTone to a fast, cheap model (Claude Haiku or Gemini Flash) and stream the reply as it arrives. Make the model return JSON that matches a schema, validate every reply, and retry once with the error message when it fails. Benchmark two models on success, valid-JSON rate, latency and cost, then publish a demo video and the results table.

**Action.** _To fill in as we build._
- Decisions so far: build on GovTone; compare Claude Haiku with Gemini Flash (two providers, not two Claude models).
- Why JSON: the code can trust the shape, each reply can be checked automatically, and results can be measured.

**Result.** _To fill in: results table, video link._

**Reflection.** _To fill in._
- Key idea so far: models are fast but sometimes wrong, so design for it. Use streaming for feedback, a schema for shape, validation and a retry for reliability, and benchmarks to choose with evidence.

---

## Assignment 1: Pick a real problem and ship a Chrome extension (GovTone 0.1)

**Situation.** Public health staff in India write many emails to government officials. Drafts are often too casual or too pushy ("ASAP", "without fail", "do the needful"), or they sound like they were written by AI, which hurts working relationships.

**Task.** Find a real problem worth solving, build a working Chrome extension in about a week, and put it in the Chrome Web Store.

**Action.**
- Mined 38 past AI chats for recurring problems and ranked 7 of them by frequency × severity.
- Started with Paste Guard (hiding personal data before pasting into AI). A market check found 6+ extensions with the same name and idea, so I switched to the next-ranked idea, GovTone.
- Built GovTone as a Manifest V3 extension in plain JS with no build step:
  - a local tone check that needs no internet (AI-tell phrases, pushy words, register, length, a 0–100 score);
  - an optional Claude rewrite using the user's own API key;
  - a side panel that works in Gmail and Outlook.
- Set up the GitHub repo, ran a secret scan, wrote a privacy policy and submitted to the Chrome Web Store (12 Dec 2026).

**Result.**
- In a real demo, a nudge email to a partner organisation went from a score of 68/100 to 100/100.
- The extension was submitted to the Chrome Web Store, with review pending at the time of writing.
- I made a 3-minute YouTube video of the journey.

**Reflection.**
- Check the market before building. It cost one day and saved a week on a crowded idea.
- Rules that run on the device catch most problems for free and privately. Use the model only where judgment is needed, which is the rewrite.
- Ranking problems by evidence (frequency × severity) beat picking by gut feel.
