# GovTone: short spec

**Version:** 0.1 · **Date:** 11 Dec 2026 · **Owner:** Dr. Abijeet V. Waghmare · Personal open-source project, EAG course · Plan: six-day sprint like RedactKaro (Day 1 repo and name, Day 2 core and store submission, Days 3–5 testers and golden set of 50 emails, Day 6 launch).

## 1. Problem
People in Indian government, NGO, CSR and consulting work write often to IAS officers, Mission CEOs, donors and partners. Drafts take many rounds of "shorten" and "humanise", and a wrong register can read as directive to a senior official. Heavy AI help lowers perceived sincerity (University of Florida study: 83% saw low-AI messages as sincere vs 40–52% for heavily AI-written ones).

## 2. Goals and non-goals
**Goals:** catch AI-sounding phrases, directive words and wrong register before sending; keep emails to a target length; optional rewrite that keeps every fact; work in Gmail, Outlook web and any text box; free, open source, local-first.
**Non-goals (0.1):** sending mail, reading the inbox, Hindi/Odia rewrite, grammar checking, storing drafts.

## 3. Users
| User | Need | Default |
|---|---|---|
| Programme and partnership staff writing to officials | Respectful, brief, human emails | Reader: senior official, short |
| NGO/CSR staff writing to donors | Confident, outcome-first | Reader: donor |
| Team leads | Clear and direct | Reader: team (directive rules off) |

## 4. What 0.1 does
- **Side panel** with reader (official, partner, donor, team) and length (120/200/350 words).
- **Local lint** (`src/lint.js`): AI-tell phrases (23 patterns + em-dash count), directive words for senior readers (10), casual words for formal readers, salutation/closing, "kindly" and "Sir" overuse, length and long sentences. Severity-weighted score 0–100.
- **Rewrite** (`src/background.js`, `src/prompt.js`): Claude Messages API with the user's key; default model Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5 selectable; server-side fallback on refusal; flagged issues passed to the prompt; result re-linted.
- **Page integration** (`src/content.js`): remembers the last compose box focused; reads selection or whole box; writes back with `insertText` or synthetic paste so undo works.

## 5. Architecture and privacy
MV3, no build step, no dependencies. Permissions: `storage`, `sidePanel`, `activeTab`, `scripting`, `contextMenus`; host `api.anthropic.com`; content scripts on Gmail and Outlook web. Other sites via on-demand injection after the toolbar click. Only network call is the user-triggered rewrite.

## 6. Success measures (targets)
- Golden set: ≥90% of hand-labelled issues caught, <5% false alarms on 50 real anonymised emails.
- Rewrites keep 100% of facts in the golden set (manual check).
- Testers: 5, with 3+ giving feedback; launch-week installs 50+.

## 7. Known limits
- Rule-based: it can miss AI tone that avoids listed phrases, and can flag a phrase you meant.
- Rewrite needs an API key, which puts off non-technical users (open question from the 11 Dec retro).
- Gmail/Outlook DOM changes may break "Replace in page"; Copy always works.
- English only in 0.1.
