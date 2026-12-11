# GovTone

Write to officials, partners and donors politely, briefly and without sounding like AI.

GovTone is a free, open-source Chrome and Edge extension for people in Indian government, NGO, CSR and consulting work. It checks your email in Gmail, Outlook web or any text box, then (optionally) rewrites it in the right register using your own Claude API key.

Personal project built while learning in the EAG course. Same approach as RedactKaro: small, local-first, open source.

## What it does

1. **Pick the reader:** senior official, partner, donor or your team. Pick a length: short (120 words), medium (200) or long (350).
2. **Local check, on your device:**
   - Phrases that read as AI-written ("I hope this email finds you well", "delve", "leverage", "seamless", "Furthermore,", heavy em dashes and more).
   - Words that read as directive to a senior reader ("you must", "ASAP", "please ensure", "as I mentioned", "why haven't").
   - Register: missing salutation or closing, "Hi/Hey" to an official, exclamation marks, "kindly" or "Sir" overuse.
   - Length against your target, and very long sentences.
   - Each issue comes with a suggested fix, and the draft gets a 0–100 score.
3. **Optional rewrite with Claude:** keeps every fact, name, number and date; fixes the flagged points; writes in Indian official English. You review it, then **Replace in page** or **Copy**. The rewrite is checked again locally.

## Install (developer mode)

1. Download or clone this repository.
2. Open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and pick the folder.
3. Click the GovTone icon to open the side panel. For rewrite, open **Settings** and paste a Claude API key from [console.anthropic.com](https://console.anthropic.com).

## Use

- In Gmail or Outlook: click inside your draft, click the GovTone icon, press **Get text from page**. Select part of the draft first to check only that part.
- Anywhere else: click the GovTone icon on that page and press **Get text from page**, or right-click a text box and choose **Check tone with GovTone**, or paste the draft into the panel.

## Privacy

The check never leaves your browser. Rewrite sends the draft to Anthropic only when you press the button, with your own key. No analytics, no servers. See [PRIVACY.md](PRIVACY.md).

## Develop

```bash
npm test        # golden-set tests for the linter and prompt
npm run zip     # package for the Chrome Web Store
```

Code map: `src/lint.js` (rules, runs in the panel and in Node tests), `src/prompt.js` (rewrite prompt), `src/background.js` (API call), `src/content.js` (reads and writes the compose box), `sidepanel/`, `options/`. No build step, no dependencies.

## Roadmap

- **0.1:** local check, four readers, three lengths, BYO-key rewrite, Gmail and Outlook web.
- **0.2:** golden set of 50 real (anonymised) emails, false-alarm button, custom phrase lists, subject-line check.
- **0.3:** Hindi and Odia rewrite, escalation ladder (gentle follow-up → reminder → escalation), shared engine with FormPilot.

## Licence

MIT
