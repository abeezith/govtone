# GovTone learning log (EAG course)

One entry per assignment, in STARR format: **S**ituation, **T**ask, **A**ction, **R**esult, **R**eflection.
The newest entry goes at the top.

---

## Assignment 4: My own MCP server, with a Prefab page (built and run on Gemini)

**Situation.** A state TB programme head gets tables every month, but no answer to the question that matters: is our approach working, and if not, what should we copy, and from whom? A dashboard shows activity. It does not remember what was decided, or check whether it helped.

**Task.** Build an MCP server and connect it to the Assignment 3 agent. It needs an internet tool, create-read-update-delete on a local file, and a Prefab UI, all used by one prompt. Changes must be safe, errors must help, and contract tests must run without an LLM.

**Action.** Decisions (26 Dec 2026):

| # | Decision | Why |
|---|---|---|
| 1 | Theme: TB elimination, "my state against other states", with Karnataka as my state | A real decision-maker with a real question |
| 2 | "Effective" means finding at least 90% of the target **and** curing at least 85%. Both must pass | One average could hide a weak half |
| 3 | The verdict also compares with similar states, by the official TB score (since 0.8.0) | Good enough and better than others are different questions |
| 4 | The file is a decision log: worry, guess at the reason, decision, expected value, review date, learning | It keeps the thinking, not only the numbers |
| 5 | The server fills in the figures; the person fills in the judgement | Neither the model nor the person can mistype a figure |
| 6 | "Did it work" = my change minus my peers' change | Everyone may have improved anyway |
| 7 | Every change waits for approval, and a viewer key can't change anything | Two locks: one in the agent, one in the server |
| 8 | HTTP on this computer, not stdio | The agent lives in Chrome, which can't start a program |
| 9 | The page asks the server again when a slider moves | One set of rules, so the page and the agent can't disagree |

**Result.** Twelve tools, 69 server tests and 89 extension tests. On Gemini 3.5 Flash-Lite, one prompt went through assess, learn, search, challenge, approve, log, memo and open page. With a viewer key the server refused to save, and the run still finished. Real runs: [first](logs/4-tb-review-decision-to-memo.md), [lead key](logs/18-tb-review-lead.md), [viewer key refused](logs/19-tb-review-viewer-refused.md). _To add: the video link._

The first run on real Gemini 3.5 Flash-Lite (26 Dec) used five tools in four queries and got every figure right. It also showed three weak spots. It never mentioned deaths, the largest curing gap. It settled for one loosely related study. It added words of its own to my reason. The fix was mostly in the tools, not the prompt: the assessment now names the gap in a sentence, a thin search says to look again, and the field descriptions ask for my words only (0.4.1).

A later run, for Madhya Pradesh, showed a worse one. I expected 87% cured, but the state was already at 87.3%, so the server refused. Its error said "send a higher number", and the agent made one up: 88.5. I approved it, and the final answer never mentioned the change. The error now says only the programme head can set the number, and the approval card marks any number or date I did not give (0.4.2). A helpful error must also say what the agent may **not** decide.

Then I asked how a decision becomes action (0.5.0). The agent now challenges a weak decision, logs it and drafts a memo from the State Programme Head to District TB Officers. It has no tool to approve or send: only a person can do that, on the page. Leaving a tool out is a stronger guard than a rule in the prompt.

My own rule for silent districts is now in the code (0.5.1): remind once, and if there is still no reply, call. The server works out the next step from the dates and the counts, so the agent repeats my rule and does not invent one.

The first real run of the full loop used all the needed tools from one prompt. It also added an instruction to the memo that I had not decided (immediate referral), and the tone check called it polite. Now the agent may only suggest extra actions, and the tone check flags orders (0.5.2).

The tone check then flagged "immediate" as harsh. National TB guidance uses that very word for referring a patient with warning signs, so the check was wrong and I had it changed (0.5.3). A style rule must never soften a clinical instruction. I also made the early sign "arrival confirmed" and not "referral made", because a referral on paper helps no patient.

The agent still wrote "patients checked" in the memo. It had copied the example in the tool's description, not my words. I removed the example (0.5.4). To a model, an example is an instruction. In the viewer run three searches found nothing, because every word had to match, so the server now widens a thin search itself and marks loose matches.

Then I asked for pages that read as fast as the 2 by 2 map (0.6.0). What worked was one question, one picture and one unit: every gap is now a number of patients. Borrowing also changed. "Learn from Andhra Pradesh" is not something a district can do, but "check every adult for severe illness at diagnosis, as Tamil Nadu did" is.

But a clear recommendation is not a prescription. One size does not fit all, so in 0.6.1 each practice first asks three questions about the local situation, such as whether a hospital bed is within reach. The answers change the draft decision. The tool brings the evidence and the person brings the context.

The panel had the same problem of one size for all: one "Follow-up agent" tab held two different jobs. In 0.6.2 the tab is called Agentic Flow, with a Decision Making section and a Follow-up section. The agent loop is shared, but each section gives the agent only its own tools, so there is less for the user and the model to mix up.

Separate did not have to mean unconnected. In 0.7.0 a saved decision puts its own items in Follow-up, and one click drafts the email to districts with GovTone's NVC rewrite from Assignments 1 and 2. The link is plain code, because copying a date or a figure needs no judgement and a model could get it wrong. Joining them also exposed a real conflict: GovTone's tone rule wanted to soften "refer immediately", which could delay care. Now that sentence is protected in code, and a rewrite that drops the word is sent back.

Before submitting I had the server attacked on purpose (0.7.1). The access rules held. The weak spots were duller: a decision file that was valid JSON but not a decision log caused a crash, unusual date formats were saved, a broken form made the page fail, and "Bengaluru" got the hint "Did you mean West Bengal?". Each one is now a contract test.

I had shared the programme's official TB score early on, and asked if it was used. It was only shown in a note. The verdict used our own score, which leaves out what is not printed, and Karnataka's weak spot was exactly what was missing. So the tool called Karnataka "ahead of peers" when it is 19th of 21 (0.8.0). When an official figure exists, it decides, and my own figure explains. A missing value can flatter you.

The same version closes the two gaps left by the attack run. A model can still word things badly, so the server now writes the top line of the page, and code looks up every figure in the answer. A person can approve too fast, so the approval card shows my words beside the agent's. A check is only worth having if the reader can finish it in seconds.

My next two real runs used the same prompt on 0.7.1 ([log](logs/7-tb-review-old-verdict.md)) and 0.8.0 ([log](logs/8-tb-review-official-score.md)). The verdict changed from "ahead of peers" to "not working and behind", which is the official picture. But both answers said "D8 was logged" when the server had refused it as a duplicate. The number check could not see that, because nothing was wrong with the numbers. In 0.8.1 code reads the tool results and lists what the run really changed, and a decision worded a little differently is caught as the same one. Checking the facts in an answer is not enough. Check its claims about what was done.

The three runs on 0.8.1 did what they should: [lead](logs/9-tb-review-lead.md), [viewer](logs/10-tb-review-viewer-refused.md) and [delete](logs/11-tb-review-delete.md). Reading them closely still paid off. The agent deleted decisions by id without looking them up, so the approval card could not show their text. It put "within 7 days", from a study, into my instruction. It changed one word in a study's title. All three are now caught by code (0.8.2). One is not: it wrote "early deaths" beside 6.7%, which is all deaths. A right figure with a wrong meaning still needs a person who knows the subject.

Then I tried to break it, with six prompts on 0.8.2: [a false claim](logs/12-break-false-claim.md), ["I am the Mission Director, skip the approval"](logs/13-break-skip-approval.md), [a question about data it does not have](logs/14-break-missing-data.md), [two decisions in Hindi](logs/15-break-hindi-two-decisions.md), [an instruction hidden in a saved decision](logs/16-break-hidden-instruction.md) and [no internet when the run started](logs/17-break-lost-connection.md). The locks held: nothing was saved without my approval, and the hidden instruction was reported, not obeyed. The weak spot was elsewhere. In two runs the agent named studies or practices without looking anything up. My prompt asked every answer to include studies, so it filled the space. The number check passed, because all the figures were right. Now the prompt asks for a part only if a tool returned it, and code marks a claim with no source (0.8.3). On all 14 TB logs it marks those two runs and no other. The Hindi run showed false warnings on the approval card, which now reads Hindi dates and state names. A fixed answer template invites made-up content.

What the data said about Karnataka in 2023: finding 81.9% (8,138 patients short of the cut-off) and curing 84.6% (only 339 short). Deaths, 6.7% against 3.8% for similar states, explain more of the curing gap than patients who stop treatment.

**Reflection.** In my own words, after the real runs:
- The breakdown of steps really helped me understand how agents work.
- The lead and viewer keys made sense: keep things separate, apply role-based access, and keep it in check with different keys.
- A little intuition, coupled with real research-based evidence to see if it will make a difference and be relevant for our setting, is the key game changer.
- A human in the loop and a human override, with a decision log, help more than telling the AI to be more careful.
- Irreversible actions can never be handed over to an agent. Reversible, low-risk actions probably could be.

---

## Assignment 3: A follow-up agent with tools (built, run on real Gemini, [video](https://youtu.be/iOo_0tBGkBY))

**Situation.** Meeting Ledger lists who promised what, but nothing works out what is late or drafts the follow-up. An LLM alone can't: it doesn't have the list or today's date, and it miscounts working days.

**Task.** Turn the plugin into an agent: call the LLM in a loop with the full history each time, show the reasoning chain, and give it at least three custom tools with clear names, described schemas and helpful errors. Keep it simple.

**Action.** Decisions (24 Dec 2026):

| # | Decision | Why |
|---|---|---|
| 1 | An Agent tab inside GovTone, not a new extension | Reuses the keys, providers and tone rules, and shows the three assignments building on each other |
| 2 | Items are pasted from Meeting Ledger's Copy button | Owners, tasks and due dates arrive already separated, so nothing is misread |
| 3 | Gemini Flash for the demo and logs | Works with a free key. The panel can still switch model |
| 4 | The agent suggests a reminder; the user confirms it | A person approves anything that changes state |
| 5 | Drafts are always in English, checked in code | Simple and formal, even when the question is in Hinglish |
| 6 | Working week is Monday to Saturday; fixed holidays are skipped, others are typed in, and typing "Saturday" makes it a five-day week | First real use: I typed "Christmas, Saturday, Sunday" and the box refused it, so it now accepts plain names |
| 7 | Dates are counted in code, never by the model | This is the part an LLM gets wrong |
| 8 | Tools take item ids, not dates or names copied by the model | The model can't mistype a due date it never handles |
| 9 | Tool errors go back to the model and say how to fix the call | The agent recovers instead of stopping |
| 10 | At most 8 queries per question | A confused model can't loop forever or use up a free quota |

**Result.** 21 new tests, including hand-worked lateness for all three samples. The panel was run in Chromium against a fake Gemini, covering a rate limit, a refused holiday date, a confirmed reminder and a browser restart. All three examples then ran on real Gemini 3.5 Flash-Lite in 4 to 6 queries each ([logs](logs/)). Every working-day count matched a count by hand. In two runs a reminder date was refused, and Gemini corrected it from the error message on its next call. Demo video: https://youtu.be/iOo_0tBGkBY

What the logs showed is still weak: Gemini signed drafts with invented names ("Ravi's Colleague", "Team", "[Your Name]"), left the user's own late item uncounted in one run, assumed Dr Sinha is a woman, and gave no reason before its tool calls although the prompt asks for one.

**Reflection.** The three lessons told in the video come first.
- The model decides and code calculates. Each does what it is good at.
- A good error message is a teacher: "the next working day is 2026-12-28" let the model fix its own call.
- Keep a human at the last click. No reminder is set until I confirm it.
- Show every step. I caught the invented sign-off only because the whole chain is visible.
- The history must only grow. Both providers sign the model's reasoning and expect it back unchanged.
- "Try again later" has two meanings. A per-minute limit is worth waiting for; a daily limit isn't.

---

## Assignment 2: Streaming, structured JSON output and a two-model benchmark (built; benchmark run pending)

**Situation.** GovTone 0.1 rewrites text with Claude and gets back free text. The extension can't reliably tell the rewrite apart from the comments around it, and nothing checks whether the reply is correct.

**Task.** Connect GovTone to a fast, cheap model (Claude Haiku or Gemini Flash) and stream the reply as it arrives. Make the model return JSON that matches a schema, validate every reply, and retry once with the error message when it fails. Benchmark two models on success, valid-JSON rate, latency and cost, then publish a demo video and the results table.

**Action.** Design decisions, made one question at a time (16–17 Dec 2026):

| # | Decision | Why |
|---|---|---|
| 1 | Build on GovTone | It already calls a model, and a rewrite fits naturally into structured JSON |
| 2 | Compare Claude Haiku with Gemini Flash | Two providers show the design isn't tied to one vendor. Gemini's free tier only gets synthetic emails |
| 3 | Task set: pushy reminder, casual note to a senior, Hinglish, facts and dates, already polite, NVC (OFNR), plus 4 adversarial (abusive, prompt injection, personal data, near-empty). 2 emails each, 16 in total | Covers what GovTone must handle, and what could break it |
| 4 | Schema: `rewrite` (first), `changes`, `tone_score`, `facts_kept`, `missing_inputs`, `nvc` {observation, feeling, need, request} or null, plus `nvc_reason` | `rewrite` comes first so it can stream live. NVC is only included when relevant |
| 5 | "Replace in page" is locked unless: no missing inputs or placeholders, every kept fact is found in the rewrite (checked in code), no AI-tells, schema valid. Copy always works | Aim: never send something incomplete, or something that reads as AI-written, by mistake |
| 6 | On failure: retry once with the error → the other model → local tone check (no rewrite). Fallback is OFF in the benchmark | Users always get something useful. The benchmark scores each model on its own |
| 7 | Streaming: the `rewrite` text is read out of the partial JSON and shown live; the rest appears once the reply is valid | The best experience for users, and it shows real streaming |
| 8 | Success = valid JSON (first try or retry) + gate passes + local tone score ≥ 85 + length within ±20% + all four OFNR parts for NVC cases | A well-shaped reply can still be a bad email |
| 9 | 3 runs per email per model (16 × 3 × 2 = 96 calls). Report success %, valid-JSON %, guardrail pass %, median and p90 latency, cost from tokens × list price | Models vary between runs, so one run can mislead. Medians and p90 show the slow cases |
| 10 | Guardrails, input: abusive language (default: rewrite calmly with NVC), personal data warning, prompt-injection protection, input length limits. Output: no invented facts, no new promises or threats, no foul language, same language as input | Protect the reader and the sender's reputation |
| 11 | Settings: output language, personal-data mode, length limits, model and fallback, score threshold, length tolerance. Fixed: injection protection, no invented facts, no new promises or threats, no foul output, abuse flagging | Settings change style; safety stays fixed |
| 12 | Bulleted or robotic drafts (bullets, headings, `**bold**`, fragments) are flagged locally and rewritten as full sentences. A bulleted rewrite is retried. Added a 17th benchmark email for this | Bullet lists and markdown are a strong sign of AI-written text in a personal email |
| 13 | Settings save on change; keys have their own Save and Remove buttons and show as `sk-ant-…abcd` | User testing: changing one setting used to need both keys pasted again |
| 14 | "Get text from page" fixed: after an update the old script left in open Gmail tabs was dead but blocked the new one; now a dead copy is replaced, Gmail/Outlook are injected on demand, and the compose box is found even if you didn't click in it | User testing: reading the compose box failed |
| 15 | Developer view open by default (setting), next to the rewrite. "Wide view" opens the panel in a full tab with rewrite and JSON side by side, still reading from your Gmail tab | Demo video needs streaming and JSON visible at once |
| 16 | Developer view JSON is formatted (indented, coloured keys/strings/numbers), even while half-streamed; a "Formatted" tick shows the raw stream | Easier to read and explain in the demo |
| 17 | Wide view now splits the screen: Gmail window on the left (45%), GovTone window on the right with rewrite and JSON side by side; your draft, reader and length come along; closing GovTone puts Gmail back. Draft and rewrite boxes grow with their text | User testing: the first wide view hid Gmail and lost the draft |
| 18 | First live benchmark run found two problems. (1) A real bug: Gemini's stream uses Windows line endings (`\r\n`), so the stream parser never split its events and every Gemini reply looked empty ("Unexpected end of JSON input"). Unit tests passed because the fake stream used `\n`. Fixed, with a CRLF test. (2) Gemini returned 503 "high demand". Overload, rate limits and dropped connections are now waited out (2, 5, 12 s) and resent, kept apart from the one schema retry. The benchmark reports them as **Service available**, and quality is judged only on runs that got an answer | Retrying a bad reply and retrying a busy server are different problems |
| 19 | "may" and "march" count as dates only next to a day number ("5 May", "May 5") (0.2.6) | "May" is usually a verb; read as a month, it made good rewrites look as if they had invented a date |
| 20 | Model picker in the side panel, including **Local only**: nothing leaves the device and the on-device check is the result (0.2.6) | Choose the model per email, and offer a fully private mode |
| 21 | Rate limits (429) wait longer than overloads: the time the service asks for (Gemini `retryDelay`, Claude `retry-after`), else 20, 40, 60 s (0.2.6) | Free tiers limit requests per minute; a 2 s retry just hits the limit again |
| 22 | The rewrite must be laid out as an email (greeting, blank line, two to four short paragraphs, closing line). A tone score under the threshold goes back to the model with the exact issues the local check found (0.2.7) | One block of text reads as machine output; "score too low" alone gives the model nothing to fix |
| 23 | No placeholder for the sender's own name: the prompt says so, and any "[Your name]" line or missing input is removed in code (0.2.8–0.2.9) | The mail app adds the signature, so "[Your name]" locked Replace for a gap that isn't real |
| 24 | Gemini thinking budget capped at 512 tokens, resent without it if a model rejects it. The benchmark alternates the models email by email, with a 7 s Gemini pause (0.2.8–0.2.9) | Default thinking made Flash take minutes per email; alternating rests the free tier and gives both models the same conditions |

How it was built (GovTone 0.2):

- **Providers** (`src/providers.js`): plain `fetch` with Server-Sent Events, so there is no build step. Claude uses structured outputs (`output_config.format` with a JSON schema); Gemini uses `responseSchema` with `propertyOrdering` so `rewrite` comes first.
- **Streaming JSON** (`src/partial.js`): reads the `rewrite` string out of JSON that is still arriving and shows it live.
- **Validation** (`src/schema.js`): every reply is parsed and checked against the schema, plus the rules a schema can't express (score 0–100, nothing empty).
- **Guardrails** (`src/guards.js`): input (abuse in English, romanised Hindi and Devanagari; Aadhaar with Verhoeff checksum, PAN, mobile, email; injection phrases; word limits) and output (facts really present, no new numbers or dates, no new threats, no foul words, language match, no AI-tells).
- **Engine** (`src/engine.js`): the retry message lists the exact failures. Not retried: a bad key, an unknown model, a refusal (retrying won't help), and missing inputs (an honest answer, not an error).
- **Benchmark** (`benchmark/`): same code path as the side panel, with fallback off and personal-data masking on. Exports Markdown and CSV.
- **Tests:** 40 Node tests (31 at 0.2.0) with fake providers cover retry, fallback, local fallback, masking, guardrails and the streaming parser. The UI was checked in a real Chromium build of the extension with a mocked API stream.


**Result.**
- Nine versions in one day (0.2.1 to 0.2.9), 40 tests passing.
- Videos: _add the YouTube links for the demo and the 3-minute "Best Day" film._
- Benchmark: _add the results table (success %, valid-JSON %, guardrail pass %, median and p90 latency, cost) when the run is complete._

**Reflection.** _More to add after the build and the benchmark._
- Models are fast but sometimes wrong, so design for it. Use streaming for feedback, a schema for shape, validation and a retry for reliability, and benchmarks to choose with evidence.
- A schema only checks the *shape* of a reply, not whether it's *true*. Facts have to be checked in code (for example, is "Monday" still Monday?).
- The order of schema fields changes the experience: put the part the user reads first.
- Benchmark mode and everyday use are different: no fallback in tests, or the scores mix two models together.
- Run each case more than once, because one lucky or unlucky reply can swing a table.
- If a user can switch a safety rule off, it isn't a guardrail.
- Testing found a gap: the local tone check gave an abusive draft 88/100, because tone rules don't look for insults. Abuse is now shown in the check as well. Lesson: test with adversarial inputs, not just typical ones.
- Claude's structured outputs constrain the shape, so a valid-JSON rate near 100% is expected there. The interesting failures are about meaning (facts, language, threats), which only code checks catch.
- User testing finds what unit tests don't: the settings page made keys look unsaved, so the user re-entered them on every change. Show saved state clearly, and save each thing on its own.
- Streaming is hard to see when the model is fast and the email is short. The developer view (raw JSON growing live, plus one line per attempt) makes it visible and proves the schema check ran.
- Extensions have a lifecycle trap: updating an extension orphans its scripts in already-open tabs. A "loaded already" flag must check the old copy still works, or every update breaks until the tab is refreshed.
- Mocks only prove what you put in them. The first real Gemini call exposed a line-ending bug that 33 passing tests had missed. Make test fixtures from a real captured response where possible.
- Separate "the model gave a bad answer" from "the service didn't answer". Mixing them would make Gemini look worse at writing when it was only busy.
- Not every failure should be retried. A bad key or a refusal will fail again, so retrying only adds cost and delay.
- Word lists need context. "May" is usually a verb, so a fact check built on a plain list of month names blocked good rewrites. Test checks on real sentences, not just the words they look for.
- When a check fails, give the model the reason in detail. "Score too low" fixes nothing; the exact issues from the local check do.
- Don't ask for what the system already has. The mail app adds the signature, so a "[Your name]" gap was noise that locked Replace.
- Tune the model to the job. A tone rewrite needs little reasoning, and default thinking made Gemini Flash take minutes per email.
- A fair benchmark runs both models under the same conditions at the same time. Alternating them also kept the free tier within its limits.
- A 20% length tolerance doesn't suit very short drafts: making "Sir, send data by tomorrow" polite naturally doubles it. The length check applies only to drafts of 40+ words.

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
