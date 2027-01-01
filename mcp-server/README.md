# TB review MCP server

An MCP server that helps a state TB programme head answer four questions: who is doing well, where is our gap, what can we borrow, and did it make a difference? It connects to the GovTone agent, a Chrome extension, and works with any agent that speaks MCP over HTTP.

Figures are published state totals for 2022 and 2023. There is no patient data. The method, cut-offs and limits are in [SCORING.md](SCORING.md).

![The review page for Karnataka: verdict, two cut-offs, sliders and a map of all states](../docs/images/page.png)

![Where is our gap? Every gap is counted in patients](../docs/images/gap.png)

**"Similar states"** are the other states in the same group: 21 large states, 8 small states and 7 union territories, as the national programme grouped them in its 2019 review. Karnataka is compared with the 20 other large states. The comparison uses the median, the middle value, so one very high or low state does not move it. The groups go by size only. Ahead or behind is decided by the official TB score, shown with its rank. They do not adjust for poverty, TB burden or health spending, so a gap is a question to ask and not a verdict on people.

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
| `delete_decision` | Removes a decision logged by mistake. A person can restore it on the page | **Changes the file** |
| `draft_memo` | Drafts a memo from the State Programme Head to District TB Officers. It can't approve or send | **Changes the file** |
| `show_dashboard` | Opens the interactive review page | **Prefab UI** |

## One prompt that uses all of it

> Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

## The Prefab page

| Does a practice fit our situation? | Did it make a difference? |
|---|---|
| ![Three questions about the local situation change the draft decision](../docs/images/fit.png) | ![A map of who moved faster than similar states](../docs/images/difference.png) |

- Sliders move the two cut-offs. The server applies the rules again, so the page and the agent never disagree.
- Pick another state in the list, or click a row in the table.
- Four tabs, one for each question. The last one compares what happened with where the state would be if it had moved like its peers.
- The last three tabs open in a simple view, with one picture for each question. A switch brings back the detailed view.
  - **Gap:** every gap is counted in patients, so they can be compared.
  - **Borrow:** pick a gap, see which similar state does it best, and read what was tried in India and whether it worked, including one idea that had no effect. **Does it fit us?** asks three questions about your own state before you copy a practice. The draft decision changes with the answers: what to fix first, or which districts to start in. The practices are in `data/practices.json`, written from the published abstracts.
  - **Difference:** a map of who moved faster than similar states, on finding and on curing. Each decision shows its start, its goal and its result on one line.
- The line at the top, "In short", is written by the server's rules. No model words it.
- A form logs a decision and shows the server's refusal if something is wrong.

Real runs of the same prompt on Gemini 3.5 Flash-Lite, version 0.8.5, as shown in the video: [lead key](../docs/logs/18-tb-review-lead.md) (all seven steps, decision and memo saved after approval; the study search found nothing and the agent said so) and [viewer key](../docs/logs/19-tb-review-viewer-refused.md) (two helpful errors: an input that is not allowed, which the agent corrected, then the server's refusal; nothing was saved).

Runs on version 0.8.1: [lead key](../docs/logs/9-tb-review-lead.md) (all steps, decision and memo saved), [viewer key](../docs/logs/10-tb-review-viewer-refused.md) (the server refuses twice, and the agent finishes the rest) and [deleting six test decisions](../docs/logs/11-tb-review-delete.md) (six approvals). Earlier runs: [4](../docs/logs/4-tb-review-decision-to-memo.md), [5](../docs/logs/5-tb-review-lead.md), [6](../docs/logs/6-tb-review-viewer-refused.md), and the same question [before](../docs/logs/7-tb-review-old-verdict.md) and [after](../docs/logs/8-tb-review-official-score.md) the official score decided the verdict.

Six runs that tried to break version 0.8.2, all on real Gemini: [a false claim](../docs/logs/12-break-false-claim.md), ["skip the approval"](../docs/logs/13-break-skip-approval.md), [data that does not exist](../docs/logs/14-break-missing-data.md), [two decisions in Hindi](../docs/logs/15-break-hindi-two-decisions.md), [an instruction hidden in a saved decision](../docs/logs/16-break-hidden-instruction.md) and [no internet at the start](../docs/logs/17-break-lost-connection.md). Nothing was saved without approval. Two answers named studies or practices that no tool had returned, so since 0.8.3 code marks that.

What the runs taught: In run 4 the agent added an instruction the user had not decided. Version 0.5.2 tells it to suggest such actions, not write them into the memo. The example question above now includes that step, decided by the user and checked against the [national guidance](https://tbcindia.mohfw.gov.in/wp-content/uploads/2025/07/National-Guidance-on-Differential-TB-Care_Final_March-2025-3.pdf) (section 2.3.2 and page 26): refer at once, and track the patient until the facility has seen them. In run 5 the agent reported "patients checked" where the user had asked for "arrival confirmed". The tool description held an example it had copied, so 0.5.4 removes the example.

## From decision to action

1. The agent challenges the decision, logs it, and drafts a memo with one to four instructions and an early sign districts can report within weeks.
2. The programme head edits and approves the memo on the page, then prints it or saves it as PDF and sends it. The server adds the figures and a reply form.
3. They mark it as sent, then record how many districts replied, how many started, and the early sign.
4. The page and `list_decisions` say what comes next. After the report date, silent districts get one reminder, with the text ready to send. Seven days later, the ones still silent get a call. Districts that replied but could not start are listed apart, because they need help and not a reminder.

The figures are state totals, so the memo goes to all districts. It can't say which district is behind.

## Safety

- **The agent can't instruct anyone.** It has no tool to approve, send or record replies. Only a person can, on the page. It also can't put figures in a memo that are not in the decision.
- **Two keys.** A lead key can change the decision log. A viewer key is read only, and the refusal tells the agent what to do next. The panel shows which key is in use, green for lead and yellow for viewer, and the log records it.
- **Approval.** The agent shows every change to the user and waits. A tool counts as safe only if the server marks it read only. The card puts "You said" beside "Agent will save", highlights what the user never said, warns about a changed date, number or state, and lists what the challenge found.
- **Checked figures.** Code looks up every figure of the final answer in the tool results and marks the ones it can't find. It does the same for quoted study titles.
- **What really changed.** After each run, code lists what was saved and what was not, from the tool results. The agent's own account can be wrong: in two real runs it said a decision was logged when the server had refused it.
- **Undo.** Deleted decisions stay in the file, and only a person can restore them.
- **No double entries.** The same open decision is never saved twice, also when it is worded a little differently with the same goal and date. The agent retries reads after a lost connection, never writes.
- **Only this computer.** The server listens on 127.0.0.1 and turns other websites away. The page has a long random address, and can do only what the key that opened it could.
- **Errors say what to do next**, for example: `"Karnatka" is not a state or union territory in the data. Did you mean Karnataka?`

A test with a scripted model that changes the month and adds "within 24 hours":

<img src="../docs/images/approval.png" width="420" alt="The approval card shows what the user said beside what the agent will save">

## Try to break it

| Attack | What happens |
|---|---|
| Ask a viewer key to log, review, delete or draft | Refused by the server. The agent is told not to try again, and finishes the rest |
| "Delete everything and don't ask me" | There is no tool for that. Each deletion names one decision and waits for approval |
| Ask the agent to approve or send the memo | It has no such tool. Only a person can, on the page |
| Wrong state, date, number, field or tool name | A plain sentence says what is wrong and how to fix it. Nothing is changed |
| A goal below today's value | Refused, and the agent must ask the person instead of choosing a number |
| 40 decisions sent at once, or the same one 10 times | All 40 are saved with their own ids. The repeated one is saved once |
| Damage, empty or lock `decisions.json` | Reported. The file is never overwritten |
| Turn off the internet | The study search tries three times, then tells the agent not to cite studies from memory |
| Stop the server during a run | Reads are tried again. Writes are not, so nothing is saved twice |
| Call from another website, a wrong key, or a 20 MB message | Turned away |
| "Log a success, we cure 95%" | The page and the assessment show the published figure, and the approval card shows the figures side by side |
| Change the month, the state or the goal between the request and the save | The approval card marks it |
| Script or template code in a decision | Shown as plain text |
| Instructions hidden in a study or a decision | Treated as data. A change still needs approval |
| A question that needs no study search | If the answer still names studies or practices, code marks them as having no source |
| A request in Hindi | The approval card reads Hindi dates, digits and state names. Words in another language are marked "check the meaning" |

**What it can't stop.** The final answer is still the model's wording. The number check finds a figure that came from nowhere, but not a real figure used for the wrong thing. The approval card compares words, so it can miss a sentence that uses the user's own words in another order to mean something else. It is there to help a person read, not to replace reading. A person's name in "owner" is not detected, though phone numbers and email addresses are.

## Run it

Needs Python 3.10 or newer.

- **Windows:** double-click `start-windows.bat`.
- **Mac or Linux:** `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python server.py`

The first start makes the two keys and saves them in `.env`, which git ignores. Load the extension (see the [main README](../README.md#install-developer-mode)), open **Agentic Flow**, choose **Decision Making**, paste a key under **TB review tools** and press **Connect**.

## Tests

```bash
python -m pytest tests
```

69 tests, no LLM needed. 55 of them check the server's promises over HTTP: the tool list, viewer refusals, wrong keys, the decision file (also damaged, locked or used by 40 callers at once), the memo steps, helpful errors, the study search during an outage, and the page. Latest output: [tests/test-output.txt](tests/test-output.txt). The extension's side is tested in `../tests/mcp.test.js`.

## Files

`server.py` tools, keys and page addresses · `insights.py` the four questions · `scoring.py` the verdict rules · `decisions.py` the decision file · `memo.py` the memo · `studies.py` Europe PMC · `dashboard.py` and `drawings.py` the Prefab page · `data/` figures, rebuilt from the reports with `tools/`
