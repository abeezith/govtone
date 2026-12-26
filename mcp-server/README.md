# TB review MCP server

An MCP server that helps a state TB programme head answer four questions: who is doing well, where is our gap, what can we borrow, and did it make a difference? It connects to the GovTone agent, a Chrome extension, and works with any agent that speaks MCP over HTTP.

Figures are published state totals for 2022 and 2023. There is no patient data. The method, cut-offs and limits are in [SCORING.md](SCORING.md).

## Tools

| Tool | What it does | Kind |
|---|---|---|
| `assess_state` | Verdict, both cut-offs, patients still needed, every indicator against peers, and where patients are missed or lost | Reads |
| `rank_states` | States ranked on one indicator | Reads |
| `states_to_learn_from` | Peers that lead now, and peers that started near you and then improved | Reads |
| `check_change` | Change from 2022 to 2023, less the change peers saw anyway | Reads |
| `search_studies` | Published studies on what works, live from Europe PMC | Reads the **internet** |
| `list_decisions` | The decision log | Reads the **local file** |
| `challenge_decision` | Tests a decision before it is logged: small or low goal, larger gap elsewhere, review too early | Reads |
| `log_decision` | Adds a decision. The server fills in today's figures | **Changes the file** |
| `review_decision` | Records the result and what was learned | **Changes the file** |
| `delete_decision` | Removes a decision logged by mistake | **Changes the file** |
| `draft_memo` | Drafts a memo from the State Programme Head to District TB Officers. It can't approve or send | **Changes the file** |
| `show_dashboard` | Opens the interactive review page | **Prefab UI** |

## One prompt that uses all of it

> Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

## The Prefab page

- Sliders move the two cut-offs. The server applies the rules again, so the page and the agent never disagree.
- Pick another state in the list, or click a row in the table.
- Four tabs, one for each question. The last one compares what happened with where the state would be if it had moved like its peers.
- The last three tabs open in a simple view, with one picture for each question. A switch brings back the detailed view.
  - **Gap:** every gap is counted in patients, so they can be compared.
  - **Borrow:** pick a gap, see which similar state does it best, and read what was tried in India and whether it worked, including one idea that had no effect. **Does it fit us?** asks three questions about your own state before you copy a practice. The draft decision changes with the answers: what to fix first, or which districts to start in. The practices are in `data/practices.json`, written from the published abstracts.
  - **Difference:** a map of who moved faster than similar states, on finding and on curing. Each decision shows its start, its goal and its result on one line.
- A form logs a decision and shows the server's refusal if something is wrong.

Real runs on Gemini 3.5 Flash-Lite: [lead key](../docs/logs/5-tb-review-lead.md) (9 queries, decision and memo saved), [viewer key](../docs/logs/6-tb-review-viewer-refused.md) (the server refuses to save, and the agent finishes the rest), and an [earlier run](../docs/logs/4-tb-review-decision-to-memo.md). In the earlier run the agent added an instruction the user had not decided. Version 0.5.2 tells it to suggest such actions, not write them into the memo. The example question above now includes that step, decided by the user and checked against the [national guidance](https://tbcindia.mohfw.gov.in/wp-content/uploads/2025/07/National-Guidance-on-Differential-TB-Care_Final_March-2025-3.pdf) (section 2.3.2 and page 26): refer at once, and track the patient until the facility has seen them. In the lead run the agent reported "patients checked" where the user had asked for "arrival confirmed". The tool description held an example it had copied, so 0.5.4 removes the example.

## From decision to action

1. The agent challenges the decision, logs it, and drafts a memo with one to four instructions and an early sign districts can report within weeks.
2. The programme head edits and approves the memo on the page, then prints it or saves it as PDF and sends it. The server adds the figures and a reply form.
3. They mark it as sent, then record how many districts replied, how many started, and the early sign.
4. The page and `list_decisions` say what comes next. After the report date, silent districts get one reminder, with the text ready to send. Seven days later, the ones still silent get a call. Districts that replied but could not start are listed apart, because they need help and not a reminder.

The figures are state totals, so the memo goes to all districts. It can't say which district is behind.

## Safety

- **The agent can't instruct anyone.** It has no tool to approve, send or record replies. Only a person can, on the page. It also can't put figures in a memo that are not in the decision.
- **Two keys.** A lead key can change the decision log. A viewer key is read only, and the refusal tells the agent what to do next.
- **Approval.** The agent shows every change to the user and waits. A tool counts as safe only if the server marks it read only.
- **No double entries.** The same open decision is never saved twice. The agent retries reads after a lost connection, never writes.
- **Only this computer.** The server listens on 127.0.0.1 and turns other websites away. The page has a long random address, and can do only what the key that opened it could.
- **Errors say what to do next**, for example: `"Karnatka" is not a state or union territory in the data. Did you mean Karnataka?`

## Run it

Needs Python 3.10 or newer.

- **Windows:** double-click `start-windows.bat`.
- **Mac or Linux:** `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python server.py`

The first start makes the two keys and saves them in `.env`, which git ignores. Load the extension (see the [main README](../README.md#install-developer-mode)), open **Agentic Flow**, choose **Decision Making**, paste a key under **TB review tools** and press **Connect**.

## Tests

```bash
python -m pytest tests
```

46 tests, no LLM needed. 34 of them check the server's promises over HTTP: the tool list, viewer refusals, wrong keys, the decision file, the memo steps, helpful errors, the study search during an outage, and the page. Latest output: [tests/test-output.txt](tests/test-output.txt). The extension's side is tested in `../tests/mcp.test.js`.

## Files

`server.py` tools, keys and page addresses · `insights.py` the four questions · `scoring.py` the verdict rules · `decisions.py` the decision file · `memo.py` the memo · `studies.py` Europe PMC · `dashboard.py` and `drawings.py` the Prefab page · `data/` figures, rebuilt from the reports with `tools/`
