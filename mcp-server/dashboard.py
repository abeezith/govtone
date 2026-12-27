"""The review page a programme head sees, built with Prefab.

Every number comes from `page_data`. Moving a cut-off or picking another state asks the server again,
so the page and the agent always use the same rules.
"""
from contextlib import contextmanager

from prefab_ui.actions import Fetch, OpenLink, SetState, ShowToast
from prefab_ui.app import PrefabApp
from prefab_ui.components import (
    H1, H3, Alert, AlertDescription, AlertTitle, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Column, DataTable,
    DataTableColumn, Dialog, Div, Field, Form, Grid, Input, Label, Large, Metric, Muted, P, Progress, Row, Select, SelectOption, Separator, Slider,
    Small, Svg, Switch, Tab, Tabs, Text, Textarea,
)
from prefab_ui.components.charts import BarChart, ChartSeries
from prefab_ui.components.control_flow import Else, ForEach, If
from prefab_ui.rx import RESULT
from prefab_ui.themes import Basic

import insights
from drawings import BLUE, ORANGE, ahead_behind, best_strip, change_map, decision_track, gap_bars, pair_bars, slope, verdict_map
from scoring import CutOffs, assess

# Colour carries meaning: blue is the selected state, orange a gap, green a pass, red a miss. Words or a sign always say it too.
CSS = """
body { background: #e9f0fa; }
:root { --foreground: #0f172a; --card-foreground: #0f172a; --muted-foreground: #475569; --border: #b9c8dd; --input: #7f92ad; --primary: #1d5fd1; --ring: #1d5fd1; }
[data-slot=card] { background: #fff; border: 1px solid #b9c8dd; box-shadow: 0 1px 3px rgb(11 42 91 / .12); }
[data-slot=card-title] { color: #0b2a5b; font-weight: 700; }
.tb-top { background: #0b2a5b; color: #fff; border-radius: 14px; padding: 22px 26px; }
.tb-top h1 { color: #fff; }
.tb-top p, .tb-top span { color: #d6e4fb; }
.tb-top [data-slot=select-trigger] { background: #fff; color: #0f172a; }
.tb-top [data-slot=select-trigger] span { color: #0f172a; font-weight: 600; }
.tb-short { background: #fff7db; border: 1px solid #d9a400; border-left-width: 7px; }
.tb-short [data-slot=alert-title] { color: #734600; font-weight: 700; }
.tb-short [data-slot=alert-description] { color: #0f172a; font-size: 15px; }
.tb-gate:has([data-variant=success]) { border-top: 6px solid #0a7a2a; background: #effaf1; }
.tb-gate:has([data-variant=destructive]) { border-top: 6px solid #c0261a; background: #fff3f1; }
[data-slot=badge][data-variant=success] { background: #0a7a2a; color: #fff; }
[data-slot=badge][data-variant=destructive] { background: #c0261a; color: #fff; }
[data-slot=badge][data-variant=warning] { background: #ffd666; color: #4a2d00; }
[data-slot=badge][data-variant=secondary] { background: #dbe8fd; color: #0b2a5b; }
[data-slot=slider-track], .pf-progress { background: #c9d5e6; }
[role=tablist] { background: #cfdef4; }
[role=tab] { color: #0b2a5b; font-weight: 600; }
[role=tab][aria-selected=true] { background: #0b2a5b; color: #fff; }
.pf-table thead { background: #dbe8fd; }
.pf-table th, .pf-table th button { color: #0b2a5b; font-weight: 700; }
.pf-table tbody tr:nth-child(even) { background: #f3f7fd; }
.pf-table tbody tr:hover { background: #dbe8fd; }
.tb-line { background: #0b2a5b; color: #fff; border-radius: 10px; padding: 12px 18px; }
.tb-decision { border-left: 6px solid #1d5fd1; }
.tb-decision [data-slot=alert] { background: #fff7db; border-color: #d9a400; }
/* Beside the side panel the page is narrow. */
@media (max-width: 760px) { .tb-top { flex-wrap: wrap; } [role=tablist] { flex-wrap: wrap; height: auto; justify-content: flex-start; } [role=tab] { flex: none; } }
@media (max-width: 1200px) { .pf-table th, .pf-table td, .pf-table th button { padding-left: 3px; padding-right: 3px; } .pf-table th button { white-space: normal; } }
"""

PART_NAMES = {
    "public_sector_finding": "Finding in the public sector, % of target", "private_sector_finding": "Finding in the private sector, % of target",
    "tests_per_lakh_people": "TB tests per lakh people", "died": "Patients who died, %", "stopped_treatment": "Patients who stopped treatment, %",
}
NAMES = {"Dadra and Nagar Haveli and Daman and Diu": "Dadra, Daman and Diu", "Andaman and Nicobar Islands": "Andaman and Nicobar"}


FIT = (1, 2, 3)  # the three local questions each practice asks
RESULTS = {"helped": "success", "helped a little": "success", "can be done": "secondary", "mixed": "warning", "warning": "warning", "no effect": "destructive"}


def with_tracks(decisions: list[dict]) -> list[dict]:
    return [{**d, "track": decision_track(d)} for d in decisions]


def _simple(state: str, report: dict) -> dict:
    """The simple views: each answers its tab's question in one sentence and one picture."""
    gaps = insights.gaps_in_patients(state)
    top = gaps[0] if gaps and gaps[0]["patients"] else None
    borrow = []
    for g in gaps:
        best = insights.best_at(state, g["gap"])
        lower = g["indicator"] == "treatment_success"
        borrow.append({
            "key": g["gap"], "name": g["name"], "strip": best_strip(state, g["value"], g["peer_median"], best, lower) if best else "",
            "size": f"{g['patients']:,} patients a year" if g["patients"] else "No gap",
            "practices": [{
                **p, **{f"{k}_{i}": c[k] for i, c in enumerate(p["check_first"], 1) for k in c}, "own": p["place"] == state, "drawing": pair_bars(p["bars"]), "variant": RESULTS[p["result"]], "indicator": g["indicator"],
                "learn_from": p["place"] if p["place"] in insights.states() and p["place"] != state else best[0]["state"] if best else "",
                "concern": f"{g['name']}: {g['value']:g}%, against {g['peer_median']:g}% in similar states.",
            } for p in insights.practices() if p["gap"] == g["gap"]],
        })
    middle = {k: insights.change_against_peers(state, k)["peer_median_change"] for k in insights.TRACKED}
    points = []
    for s in [state, *insights.peers(state)]:
        moved = {k: insights.change(s, k) for k in insights.TRACKED}
        points.append({"state": s, "finding": round(moved["notification"]["change"] - middle["notification"], 1), "curing": round(moved["treatment_success"]["change"] - middle["treatment_success"], 1), "caution": moved["notification"].get("caution", "")})
    words = lambda v: "about the same as" if abs(v) < 1 else "faster than" if v > 0 else "slower than"
    f, c = points[0]["finding"], points[0]["curing"]
    ahead = [v >= 1 for v in (f, c)]
    return {
        "gap_line": f"Your largest gap: {top['patients']:,} {top['words']}." if top else f"{state} has no gap to similar states on these four.",
        "gap_bars": gap_bars(gaps), "ahead_behind": ahead_behind(report["indicators"]),
        "borrow": borrow, "borrow_first": gaps[0]["gap"] if gaps else "",
        "change_line": ("Yes, on both." if all(ahead) else "Partly." if any(ahead) else "No clear sign yet.") + f" Finding moved {words(f)} similar states ({f:+g} points). Curing moved {words(c)} similar states ({c:+g}).",
        "change_map": change_map(points, state),
    }


def log_data(decisions: list[dict], deleted: list[dict]) -> dict:
    return {"decisions": with_tracks(decisions), "deleted": [{k: d.get(k, "") for k in ("id", "decision", "deleted_on")} for d in deleted]}


def page_data(state: str, cutoffs: CutOffs, decisions: list[dict], deleted: list[dict]) -> dict:
    """Everything the page shows for one state and one pair of cut-offs."""
    report, results = insights.state_report(state, cutoffs), assess(insights.data(), cutoffs)
    group = insights.peers(state)
    table = [
        {"state": s, "name": NAMES.get(s, s), "finding": insights.value(s, "notification"), "curing": insights.value(s, "treatment_success"), "score": r["official_score"], "verdict": r["verdict"]}
        for s, r in results.items()
    ]
    points = [{**t, "same_group": t["state"] in group} for t in table]
    gap = insights.where_the_gap_is(state)
    trends = {}
    for k, cut in (("notification", cutoffs.notification), ("treatment_success", cutoffs.treatment_success)):
        c = insights.change_against_peers(state, k)
        trends[k] = {**c, "caution": c.get("caution", ""), "drawing": slope(state, c["before"], c["after"], round(c["before"] + c["peer_median_change"], 1), cut),
                     "summary": f"{state} {c['change']:+.1f} points. Peers {c['peer_median_change']:+.1f}. Beyond peers {c['change_beyond_peers']:+.1f}."}
    learn = {}
    for k in insights.TRACKED:
        found = insights.states_to_learn_from(state, k)
        learn[k] = {
            "leaders": [{"state": c["state"], "value": f"{c['value']}%", "detail": f"Died {c['context']['died']}%, stopped treatment {c['context']['stopped_treatment']}%, private sector finding {c['context']['private_sector_finding']}%"} for c in found["leaders"]],
            "improvers": [{"state": c["state"], "value": f"{c['change']:+.1f}", "detail": f"From {c['before']}% to {c['after']}%" + (f", {c['patients_after'] - c['patients_before']:+,} patients found" if k == "notification" else "")} for c in found.get("started_near_and_improved", [])],
        }
    return {
        "similar": f"Similar to {state}: the {len(group)} other {report['peer_group'].lower()}, as the national programme groups them. \"Middle\" is their median.",
        "state": state, "verdict": report["verdict"], "action": report["action"], "effective": report["effective"], "peer_group": report["peer_group"].lower(),
        "top_line": report["top_line"], "official": report["official_score"], "our_score": report["our_score"], "notes": report["notes"],
        "finding": report["finding"], "curing": report["curing"],
        "count": sum(r["effective"] for r in results.values()), "total": len(results),
        "map": verdict_map(points, state, cutoffs.notification, cutoffs.treatment_success), "table": sorted(table, key=lambda t: -t["score"]),
        "bars": [{"name": r["name"], "mine": r["value"], "peers": r["peer_median"]} for r in report["indicators"]],
        "parts": [{"part": PART_NAMES[p["part"]], "mine": p["value"], "peers": p["peer_median"]} for p in gap["parts"]],
        "short": gap["patients_short_of_target"], "trends": trends, "learn": learn, **log_data(decisions, deleted), "simple": _simple(state, report),
    }


def _gate(title: str, key: str, unit: str) -> None:
    with Card(css_class="tb-gate"):
        with CardContent(), Column(gap=3):
            with Row(justify="between", align="center"):
                Text(title, css_class="font-semibold")
                with If(f"d.{key}.pass"):
                    Badge("✓ Passes", variant="success")
                with Else():
                    Badge("✕ Below cut-off", variant="destructive")
            Metric(label=f"Cut-off {{{{ d.{key}.cut_off }}}}%", value=f"{{{{ d.{key}.value }}}}%")
            Progress(value=f"{{{{ d.{key}.value }}}}", max=100, target=f"{{{{ d.{key}.cut_off }}}}")
            with If(f"d.{key}.pass"):
                Muted("At or above the cut-off.")
            with Else():
                Text(f"{{{{ d.{key}.more_patients_needed | number }}}} more patients {unit} would reach it.", css_class="font-medium")


def _borrow(key: str, title: str) -> None:
    with Card():
        with CardHeader():
            CardTitle(title)
        with CardContent(), Column(gap=4):
            for part, heading in (("improvers", "Started near you, then improved"), ("leaders", "Lead your group today")):
                Small(heading, css_class="text-muted-foreground")
                with If(f"d.learn.{key}.{part}.length == 0"):
                    Muted("None in this peer group.")
                with ForEach(f"d.learn.{key}.{part}"), Row(justify="between", align="center", gap=3):
                    with Column(gap=0):
                        Text("{{ $item.state }}", css_class="font-medium")
                        Muted("{{ $item.detail }}")
                    Large("{{ $item.value }}")
                if part == "improvers":
                    Separator()


def _studies(studies: list[dict]) -> None:
    with Card():
        with CardHeader():
            CardTitle("Published studies the agent found")
            CardDescription("Live from Europe PMC. Read the study before you act on it.")
        with CardContent(), Column(gap=3):
            if not studies:
                Muted("The agent did not pick any studies for this page.")
            for s in studies:
                with Row(justify="between", align="center", gap=4):
                    with Column(gap=0):
                        Text(s["title"], css_class="font-medium")
                        Muted(f"{s['journal']}, {s['year']}")
                    Button("Open study", variant="outline", size="sm", on_click=OpenLink(s["url"]))


def _saved(message: str, dialog: str) -> list:
    # The server always answers with the current log, and with an error text when it refused.
    return [SetState("d.decisions", RESULT.decisions), SetState("d.deleted", RESULT.deleted), SetState("problem", RESULT.error), SetState(dialog, "{{ !!$result.error }}"), ShowToast(f"{{{{ $result.error ? 'Not saved' : '{message}' }}}}")]


def _problem() -> None:
    with If("problem"), Alert(variant="destructive"):
        AlertTitle("Not saved")
        AlertDescription("{{ problem }}")


@contextmanager
def _field(label: str):
    with Field():
        Label(label)
        yield


def _decision_form(url: str) -> None:
    names = ("indicator", "learn_from", "concern", "likely_reason", "decision", "owner_role", "expected_value", "review_date")
    with Dialog(name="form_open", title="Log a decision", description="The numbers for today are filled in for you. You add the thinking.", css_class="max-w-2xl max-h-[90vh] overflow-y-auto"):
        Div(css_class="hidden")
        body = {"state": "{{ state }}", **{n: f"{{{{ f_{n} }}}}" for n in names}}
        with Form(on_submit=Fetch.post(url, body=body, on_success=[*_saved("Decision saved", "form_open"), SetState("tab", "difference")], on_error=ShowToast("{{ $error }}", variant="error"))), Column(gap=4):
            _problem()
            with Grid(columns=2, gap=4):
                with _field("About"), Select(name="f_indicator", value="notification"):
                    for k in insights.TRACKED:
                        SelectOption(insights.SHORT[k], value=k)
                with _field("State to learn from"), Select(name="f_learn_from", placeholder="Pick a state"):
                    for s in insights.states():
                        SelectOption(s, value=s)
            with _field("What worries you"):
                Textarea(name="f_concern", rows=2, required=True)
            with _field("Likely reason (your guess, to be tested)"):
                Textarea(name="f_likely_reason", rows=2, required=True)
            with _field("Decision"):
                Textarea(name="f_decision", rows=2, required=True)
            with Grid(columns=3, gap=4):
                with _field("Owner (a role)"):
                    Input(name="f_owner_role", placeholder="State TB Officer", required=True)
                with _field("Expected value, %"):
                    Input(name="f_expected_value", input_type="number", required=True)
                with _field("Review on"):
                    Input(name="f_review_date", input_type="date", required=True)
            Button("Save decision", button_type="submit")


def _memo_dialog(url: str) -> None:
    """Shown for the memo picked in the list. What the programme head sees here is exactly what gets approved."""
    with Dialog(name="memo_open", title="Memo to District TB Officers", description="Edit it, then approve. It is not sent for you.", css_class="max-w-2xl max-h-[90vh] overflow-y-auto"):
        Div(css_class="hidden")
        with Form(on_submit=Fetch.post(url, body={"id": "{{ memo_id }}", "state": "{{ d.state }}", "step": "approve", "instructions": "{{ m_instructions }}", "early_sign": "{{ m_early_sign }}", "report_by": "{{ m_report_by }}"},
                                       on_success=_saved("Memo approved", "memo_open"), on_error=ShowToast("{{ $error }}", variant="error"))), Column(gap=4):
            _problem()
            with If("memo_challenges.length"), Alert():
                AlertTitle("Before you instruct districts")
                with Column(gap=1, css_class="text-sm"), ForEach("memo_challenges"):
                    Text("{{ $item }}")
            with _field("What to do (one action on each line, four at most)"):
                Textarea(name="m_instructions", rows=6, required=True)
            with _field("What districts report"):
                Input(name="m_early_sign", required=True)
            with _field("Report by"):
                Input(name="m_report_by", input_type="date", required=True)
            Muted("The figures, the reason and the reply form are added from the decision.")
            Button("Approve memo", button_type="submit")
    with Dialog(name="replies_open", title="Record the replies", description="Count what the districts sent back."):
        Div(css_class="hidden")
        with Form(on_submit=Fetch.post(url, body={"id": "{{ memo_id }}", "state": "{{ d.state }}", "step": "replies", "asked": "{{ r_asked }}", "replied": "{{ r_replied }}", "confirmed": "{{ r_confirmed }}", "sign_value": "{{ r_sign }}"},
                                       on_success=_saved("Replies saved", "replies_open"), on_error=ShowToast("{{ $error }}", variant="error"))), Column(gap=4):
            _problem()
            for name, label in (("r_asked", "Districts asked"), ("r_replied", "Districts that replied"), ("r_confirmed", "Districts that have started"), ("r_sign", "Early sign across those districts, %")):
                with _field(label):
                    Input(name=name, input_type="number", required=True)
            Button("Save replies", button_type="submit")


def _memo(url: str, can_write: bool) -> None:
    """The memo line under one decision: draft, approved, sent, replies."""
    with Row(justify="between", align="center", gap=3):
        with Column(gap=0):
            Text("Memo to District TB Officers: {{ $item.memo.status }}", css_class="font-medium")
            Muted("Asks for: {{ $item.memo.early_sign }}, by {{ $item.memo.report_by }}")
            with If("$item.memo.replies"):
                Text("{{ $item.memo.replies.replied }} of {{ $item.memo.replies.asked }} districts replied, {{ $item.memo.replies.confirmed }} have started. Early sign: {{ $item.memo.replies.sign_value }}%.")
            Text("Next: {{ $item.memo.next.say }}", css_class="font-medium")
        with Row(gap=2, css_class="shrink-0"):
            Button("Read", variant="outline", size="sm", on_click=OpenLink("{{ origin }}" + url + "/{{ $item.id }}"))
            if can_write:
                pick = [SetState("problem", ""), SetState("memo_id", "{{ $item.id }}")]
                with If("$item.memo.status == 'draft'"):
                    Button("Edit and approve", size="sm", on_click=[*pick, SetState("memo_challenges", "{{ $item.challenges }}"), SetState("m_instructions", "{{ $item.memo.instructions | join:'\n' }}"),
                                                                  SetState("m_early_sign", "{{ $item.memo.early_sign }}"), SetState("m_report_by", "{{ $item.memo.report_by }}"), SetState("memo_open", True)])
                with If("$item.memo.status == 'approved'"):
                    Button("I have sent it", size="sm", on_click=Fetch.post(url, body={"id": "{{ $item.id }}", "state": "{{ d.state }}", "step": "sent"}, on_success=_saved("Marked as sent", "memo_open")))
                for action, step, label in (("remind", "reminded", "I have reminded them"), ("call", "called", "I have called them")):
                    with If(f"$item.memo.next.action == '{action}'"):
                        if action == "remind":
                            Button("Reminder text", variant="outline", size="sm", on_click=OpenLink("{{ origin }}" + url + "/{{ $item.id }}?reminder"))
                        Button(label, size="sm", on_click=Fetch.post(url, body={"id": "{{ $item.id }}", "state": "{{ d.state }}", "step": step}, on_success=_saved("Saved", "memo_open")))
                with If("$item.memo.status == 'sent'"):
                    Button("Record replies", size="sm", on_click=[*pick, SetState("replies_open", True)])


def _log(url: str, memo_url: str, can_write: bool) -> None:
    with Row(justify="between", align="center"):
        with Column(gap=0):
            H3("Decisions")
            Muted("What was decided, who was told, and what happened next.")
        if can_write:
            Button("Log a decision", on_click=[SetState("problem", ""), SetState("form_open", True)])
        else:
            Badge("Read only: a viewer can't change the log", variant="outline")
    with If("d.decisions.length == 0"):
        Muted("No decisions for this state yet.")
    with ForEach("d.decisions"), Card(css_class="tb-decision"):
        with CardContent(), Column(gap=2):
            with Row(justify="between", align="center"):
                Text("{{ $item.id }}: {{ $item.decision }}", css_class="font-semibold")
                Badge("{{ $item.status }}", variant="secondary")
            Text("Worry: {{ $item.concern }}")
            Text("Guess at the reason: {{ $item.likely_reason }}")
            with If("$item.challenges.length && $item.status == 'open'"), Alert():
                AlertTitle("Think again about this")
                with Column(gap=1, css_class="text-sm"), ForEach("$item.challenges") as point:
                    Text(f"{point}")
            with If("simple_change && $item.track"):
                Svg("{{ $item.track }}", width="100%", css_class="max-w-xl")
            Muted("{{ $item.owner_role }} · learning from {{ $item.learn_from }} · was {{ $item.value_then }}%, expects {{ $item.expected_value }}% · review on {{ $item.review_date }}")
            with If("$item.review"), Alert():
                AlertTitle("Now {{ $item.review.new_value }}% ({{ $item.review.change }} points)")
                AlertDescription("{{ $item.review.learning }}")
            with If("$item.memo"):
                Separator()
                _memo(memo_url, can_write)
            with If("!$item.memo && $item.status == 'open'"):
                Muted("No memo yet. Ask the agent to draft one from this decision.")
    with If("d.deleted.length"), Column(gap=2):
        Text("Deleted decisions", css_class="font-semibold")
        with ForEach("d.deleted"), Row(justify="between", align="center", gap=4):
            Muted("{{ $item.id }}: {{ $item.decision }} (deleted {{ $item.deleted_on }})")
            if can_write:
                Button("Restore", variant="outline", size="sm", on_click=Fetch.post(url, body={"state": "{{ d.state }}", "restore": "{{ $item.id }}"}, on_success=[SetState("d.decisions", RESULT.decisions), SetState("d.deleted", RESULT.deleted), ShowToast("{{ $result.error ? $result.error : 'Decision restored' }}")], on_error=ShowToast("{{ $error }}", variant="error")))


def _switch(name: str) -> None:
    with Row(justify="end"):
        Switch(name=name, label="Simple view", value=True, size="sm")


def _simple_gap() -> None:
    with Column(gap=4):
        Large("{{ d.simple.gap_line }}", css_class="tb-line")
        with Grid(columns={"default": 1, "lg": 2}, gap=4):
            with Card():
                with CardHeader():
                    CardTitle("Every gap, counted in patients")
                    CardDescription("How many more patients a year are missed or lost than if the state were level with similar states.")
                with CardContent():
                    Svg("{{ d.simple.gap_bars }}", width="100%")
            with Card():
                with CardHeader():
                    CardTitle("Ahead or behind?")
                    CardDescription("Points away from the middle of similar states.")
                with CardContent():
                    Svg("{{ d.simple.ahead_behind }}", width="100%")
        Muted("The counts are arithmetic, not a forecast. One death and one patient not found are each counted once, but they do not weigh the same.")


def _simple_borrow(can_write: bool) -> None:
    with Column(gap=4):
        with Row(gap=2, css_class="flex-wrap items-center"):
            Text("Which gap?", css_class="font-semibold")
            with ForEach("d.simple.borrow"):
                with If("(borrow_pick || d.simple.borrow_first) == $item.key"):
                    Button("{{ $item.name }} · {{ $item.size }}", size="sm")
                with Else():
                    Button("{{ $item.name }} · {{ $item.size }}", size="sm", variant="outline", on_click=SetState("borrow_pick", "{{ $item.key }}"))
        with ForEach("d.simple.borrow"), If("(borrow_pick || d.simple.borrow_first) == $item.key"), Column(gap=4):
            with Card():
                with CardHeader():
                    CardTitle("1. Who does this best?")
                    CardDescription("Similar states, best on the right. Point at a dot for its name.")
                with CardContent():
                    Svg("{{ $item.strip }}", width="100%", css_class="max-w-2xl")
            Text("2. What has been tried in India, and did it work?", css_class="font-semibold")
            with Grid(columns={"default": 1, "md": 2, "lg": 3}, gap=4), ForEach("$item.practices"), Card():
                with CardContent(), Column(gap=3):
                    with Row(justify="between", align="center", gap=2):
                        Text("{{ $item.own ? $item.place + ' (your state)' : $item.place }}", css_class="font-semibold")
                        Badge("{{ $item.result }}", variant="{{ $item.variant }}")
                    Text("{{ $item.what }}", css_class="font-medium")
                    with If("$item.drawing"):
                        Svg("{{ $item.drawing }}", width="100%")
                    Text("{{ $item.finding }}")
                    Muted("Be careful: {{ $item.limit }}")
                    with Row(gap=2):
                        Button("Read the study", variant="outline", size="sm", on_click=OpenLink("{{ $item.url }}"))
                        if can_write:
                            with If("$item.decision"):
                                Button("Does it fit us?", size="sm", on_click=[
                                    SetState("problem", ""), *[SetState(f"fit_{i}", "") for i in FIT], SetState("fit", "{{ $item }}"), SetState("fit_open", True)])
        Muted("Practices come from published abstracts. The best state on a figure is not always the one that published how it did it, so call them and ask.")


def _fit_check() -> None:
    """One size does not fit all: the person says what is true locally, and the draft decision changes with it."""
    count = lambda answer: " + ".join(f"(fit_{i} == '{answer}' ? 1 : 0)" for i in FIT)
    answered = " && ".join(f"fit_{i}" for i in FIT)
    # "In some districts" limits where to start. "No or not sure" adds what to do first.
    draft = "fit.decision" + "".join(f" + (fit_{i} == 'some' ? ' Start only in districts where ' + fit.where_{i} + '.' : fit_{i} == 'no' ? ' ' + fit.change_{i} : '')" for i in FIT) + f" + (({count('yes')}) == 3 ? ' Start with a few districts, and widen it if it works.' : '')"
    with Dialog(name="fit_open", title="Does it fit our situation?", description="What worked in one place may not work in another. Answer for your state.", css_class="max-w-2xl max-h-[90vh] overflow-y-auto"):
        Div(css_class="hidden")
        with Column(gap=4):
            with Column(gap=1):
                Muted("Tried in {{ fit.place }}")
                Text("{{ fit.what }}", css_class="font-medium")
            for i in FIT:
                with Column(gap=2):
                    Text(f"{i}. {{{{ fit.ask_{i} }}}}")
                    with Row(gap=2):
                        for answer, words in (("yes", "Yes"), ("some", "In some districts"), ("no", "No or not sure")):
                            with If(f"fit_{i} == '{answer}'"):
                                Button(words, size="sm")
                            with Else():
                                Button(words, size="sm", variant="outline", on_click=SetState(f"fit_{i}", answer))
            with If(answered):
                with Alert():
                    AlertTitle(f"{{{{ ({count('no')}) > 0 ? 'Adapt it first' : ({count('some')}) > 0 ? 'Start where it fits' : 'It looks like a fit. Test it in a few districts first' }}}}")
                    AlertDescription(f"{{{{ {draft} }}}}")
                Button("Use this in a decision", on_click=[
                    *[SetState(f"f_{field}", f"{{{{ fit.{field} }}}}") for field in ("indicator", "learn_from", "concern")], SetState("f_decision", f"{{{{ {draft} }}}}"), SetState("fit_open", False), SetState("form_open", True)])
            with Else():
                Muted("Answer all three to see what to change.")
            Muted("The questions are a starting point. They do not come from the study. Your district officers know the answers best.")


def _simple_change() -> None:
    with Card():
        with CardHeader():
            CardTitle("{{ d.simple.change_line }}")
            CardDescription(f"{insights.YEAR_BEFORE} to {insights.YEAR}, compared with what similar states did anyway. The blue dot is your state. A dotted circle means the finding target was cut.")
        with CardContent():
            Svg("{{ d.simple.change_map }}", width="100%", css_class="max-w-3xl mx-auto")


def build(session_id: str, session: dict, decisions: list[dict], deleted: list[dict], origin: str) -> PrefabApp:
    state, cutoffs, base = session["state"], CutOffs(), f"/dashboard/{session_id}"
    start = {"state": state, "cut_finding": cutoffs.notification, "cut_curing": cutoffs.treatment_success, "problem": "", "tab": "well", "simple_gap": True, "simple_borrow": True, "simple_change": True, "borrow_pick": "", "form_open": False, "fit_open": False, "fit": {}, **{f"fit_{i}": "" for i in FIT}, "memo_open": False, "replies_open": False, "memo_id": "", "memo_challenges": [], "origin": origin, "d": page_data(state, cutoffs, decisions, deleted)}
    refresh = Fetch.get(
        f"{base}/data", params={"state": "{{ state }}", "finding": "{{ cut_finding }}", "curing": "{{ cut_curing }}"},
        on_success=[SetState("d", RESULT), SetState("borrow_pick", "")], on_error=ShowToast("The page could not refresh. Ask the agent to open it again.", variant="error"),
    )
    with PrefabApp(title=f"TB review: {state}", state=start, theme=Basic(accent="blue", css=CSS), mode="light") as app, Column(gap=6, css_class="max-w-6xl mx-auto p-6"):
        with Row(justify="between", align="end", gap=4, css_class="tb-top"):
            with Column(gap=1):
                H1("Is our TB approach working?")
                Muted(f"{insights.YEAR} figures from the India TB Report. State totals only, no patient data.")
                Muted("{{ d.similar }}")
            with Select(name="state", value=state, on_change=refresh, aria_label="State", css_class="w-64"):
                for s in insights.states():
                    SelectOption(s, value=s)
        with Alert(css_class="tb-short"):
            AlertTitle("In short")
            AlertDescription("{{ d.top_line }}")
        with Grid(columns={"default": 1, "md": 3}, gap=4):
            with Card(css_class="tb-gate"):
                with CardContent(), Column(gap=3):
                    Muted("Verdict for {{ d.state }}")
                    H3("{{ d.verdict }}")
                    with Row(gap=2):
                        with If("d.effective"):
                            Badge("Next step: {{ d.action }}", variant="success")
                        with Else():
                            Badge("Next step: {{ d.action }}", variant="destructive")
                    P("Official TB score {{ d.official.value }}, ranked {{ d.official.rank }} of {{ d.official.out_of }} {{ d.peer_group }}. The others' median is {{ d.official.peer_median }}.")
                    Muted("{{ d.official.why_ours_differs ? d.official.why_ours_differs : 'Our own score, from the printed figures, is ' + d.our_score + '.' }}")
            _gate("Finding patients", "finding", "found")
            _gate("Curing patients", "curing", "cured")
        with Card():
            with CardContent(), Grid(columns={"default": 1, "md": 3}, gap=6):
                with Column(gap=1):
                    Text("What if the bar moved?", css_class="font-semibold")
                    Muted("{{ d.count }} of {{ d.total }} states and territories pass both cut-offs.")
                for key, words in (("cut_finding", "Finding"), ("cut_curing", "Curing")):
                    with Column(gap=2):
                        Text(f"{words} cut-off: {{{{ {key} }}}}%")
                        Slider(name=key, min=70, max=100, step=1, value=start[key], on_change=refresh, aria_label=f"{words} cut-off")
        with Tabs(name="tab", value="well"):
            with Tab("Who is doing well?", value="well"), Grid(columns={"default": 1, "lg": 2}, gap=4):
                with Card():
                    with CardHeader():
                        CardTitle("Finding and curing, together")
                        CardDescription("Green passes both cut-offs, yellow one, red none. The blue dot is your state, dark dots its peers, white dots the rest. Point at a dot for its name.")
                    with CardContent():
                        Svg("{{ d.map }}", width="100%")
                with Card():
                    with CardHeader():
                        CardTitle("All states and territories")
                        CardDescription("Click a row to look at that state.")
                    with CardContent():
                        DataTable(
                            columns=[
                                DataTableColumn(key="name", header="State", sortable=True), DataTableColumn(key="finding", header="Finding %", sortable=True, align="right"),
                                DataTableColumn(key="curing", header="Curing %", sortable=True, align="right"), DataTableColumn(key="score", header="Official score", sortable=True, align="right"),
                            ],
                            rows="{{ d.table }}", search=True, search_placeholder="Search states", paginated=True, page_size=8,
                            on_row_click=[SetState("state", "{{ $event.state }}"), refresh],
                        )
            with Tab("Where is our gap?", value="gap"), Column(gap=4):
                _switch("simple_gap")
                with If("simple_gap"):
                    _simple_gap()
                with Else(), Grid(columns={"default": 1, "lg": 2}, gap=4):
                    with Card():
                        with CardHeader():
                            CardTitle("{{ d.state }} against its peers")
                            CardDescription("Percent. A missing bar means the report has no figure.")
                        with CardContent():
                            BarChart(data="{{ d.bars }}", x_axis="name", horizontal=True, height=380, bar_radius=4, show_legend=True,
                                     series=[ChartSeries(data_key="mine", label="Selected state", color=BLUE), ChartSeries(data_key="peers", label="Peer median", color=ORANGE)])
                    with Card():
                        with CardHeader():
                            CardTitle("Where patients are missed or lost")
                            CardDescription("This shows where the gap is, not what caused it.")
                        with CardContent(), Column(gap=4):
                            DataTable(columns=[DataTableColumn(key="part", header=""), DataTableColumn(key="mine", header="State", align="right"), DataTableColumn(key="peers", header="Peer median", align="right")], rows="{{ d.parts }}")
                            Text("Patients short of target: {{ d.short.public | number }} in the public sector, {{ d.short.private | number }} in the private sector.")
                            with ForEach("d.notes"):
                                Muted("{{ $item }}")
            with Tab("What can we borrow?", value="borrow"), Column(gap=4):
                _switch("simple_borrow")
                with If("simple_borrow"):
                    _simple_borrow(session["can_write"])
                with Else(), Column(gap=4):
                    with Grid(columns={"default": 1, "lg": 2}, gap=4):
                        _borrow("notification", "Finding patients")
                        _borrow("treatment_success", "Curing patients")
                    _studies(session["studies"])
            with Tab("Did it make a difference?", value="difference"), Column(gap=6):
                _switch("simple_change")
                with If("simple_change"):
                    _simple_change()
                with Else():
                    with Grid(columns={"default": 1, "lg": 2}, gap=4):
                        for key, title in (("notification", "Finding patients"), ("treatment_success", "Curing patients")):
                            with Card():
                                with CardHeader():
                                    CardTitle(title)
                                    CardDescription(f"{{{{ d.trends.{key}.reading }}}}")
                                with CardContent(), Column(gap=2):
                                    Svg(f"{{{{ d.trends.{key}.drawing }}}}", width="100%")
                                    Text(f"{{{{ d.trends.{key}.summary }}}}")
                                    with If(f"d.trends.{key}.caution"):
                                        Badge(f"{{{{ d.trends.{key}.caution }}}}", variant="warning")
                _log(f"{base}/decisions", f"{base}/memo", session["can_write"])
        # Kept outside the tabs, so a button in any tab can open them.
        if session["can_write"]:
            _fit_check()
            _decision_form(f"{base}/decisions")
            _memo_dialog(f"{base}/memo")
    return app
