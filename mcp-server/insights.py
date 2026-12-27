"""Answers to a programme head's questions, worked out from the published numbers.

  who is doing well, and why      -> compare_states, where_the_gap_is
  what can laggards borrow        -> states_to_learn_from
  did it make a difference        -> change_against_peers

"Why" here means where the gap sits, not what caused it. Only the programme head can say what caused it.
"""
import json
import unicodedata
from datetime import date, timedelta
from difflib import get_close_matches
from functools import cache
from statistics import median

from scoring import DATA, WEIGHTS, CutOffs, assess, indicators, load, peer_group

YEAR, YEAR_BEFORE = 2023, 2022
SOURCE = "India TB Report 2024 (2023 data) and India TB Report 2023 (2022 data), Central TB Division, public state totals"

LABELS = {
    "notification": "Finding: patients notified, % of target",
    "treatment_success": "Curing: patients treated successfully, %",
    "hiv_status": "HIV status known, %",
    "drug_test": "Drug-resistance test done, % of benchmark",
    "nutrition_paid": "Nutrition support paid, %",
    "dr_treated": "Drug-resistant patients put on treatment, %",
    "child_tpt": "Children in contact given preventive treatment, %",
}
SHORT = {
    "notification": "Finding", "treatment_success": "Curing", "hiv_status": "HIV status", "drug_test": "Drug test",
    "nutrition_paid": "Nutrition", "dr_treated": "Resistant TB", "child_tpt": "Prevention",
}
TRACKED = ("notification", "treatment_success")  # the two indicators we have for both years


class Unknown(ValueError):
    """A wrong input. The message says what to send instead."""


@cache
def data(year: int = YEAR) -> dict[str, dict]:
    return load(DATA.with_name(f"states_{year}.csv"))


def states() -> list[str]:
    return [s for s in data() if s != "INDIA"]


# Older names and common short forms.
OTHER_NAMES = {
    "orissa": "odisha", "uttaranchal": "uttarakhand", "pondicherry": "puducherry", "j and k": "jammu and kashmir", "new delhi": "delhi", "nct of delhi": "delhi",
    "daman and diu": "dadra and nagar haveli and daman and diu", "dadra and nagar haveli": "dadra and nagar haveli and daman and diu", "andaman": "andaman and nicobar islands",
    "up": "uttar pradesh", "mp": "madhya pradesh", "ap": "andhra pradesh", "tn": "tamil nadu", "wb": "west bengal", "hp": "himachal pradesh",
    # Hindi names, for a request typed in Hindi.
    "आंध्र प्रदेश": "andhra pradesh", "अरुणाचल प्रदेश": "arunachal pradesh", "असम": "assam", "बिहार": "bihar", "छत्तीसगढ़": "chhattisgarh", "दिल्ली": "delhi", "गोवा": "goa", "गुजरात": "gujarat", "हरियाणा": "haryana", "हिमाचल प्रदेश": "himachal pradesh", "जम्मू और कश्मीर": "jammu and kashmir", "झारखंड": "jharkhand", "कर्नाटक": "karnataka", "केरल": "kerala", "लद्दाख": "ladakh", "मध्य प्रदेश": "madhya pradesh", "महाराष्ट्र": "maharashtra", "मणिपुर": "manipur", "मेघालय": "meghalaya", "मिज़ोरम": "mizoram", "नागालैंड": "nagaland", "ओडिशा": "odisha", "पुडुचेरी": "puducherry", "पंजाब": "punjab", "राजस्थान": "rajasthan", "सिक्किम": "sikkim", "तमिलनाडु": "tamil nadu", "तेलंगाना": "telangana", "त्रिपुरा": "tripura", "उत्तर प्रदेश": "uttar pradesh", "उत्तराखंड": "uttarakhand", "पश्चिम बंगाल": "west bengal",
}


def _plain(name: str) -> str:
    """Without the dot below some Hindi letters, which people often leave out."""
    return unicodedata.normalize("NFD", name).replace("\u093c", "")


_OTHER = {_plain(k): v for k, v in OTHER_NAMES.items()}


def find_state(name: str) -> str:
    by_lower = {s.lower(): s for s in states()}
    key = " ".join(name.replace("&", "and").split()).lower()
    key = _OTHER.get(_plain(key), key)
    if key in by_lower:
        return by_lower[key]
    close = get_close_matches(key, by_lower, n=3, cutoff=0.75)
    hint = f"Did you mean {' or '.join(by_lower[c] for c in close)}?" if close else f"Known names: {', '.join(states())}."
    raise Unknown(f'"{name[:60]}" is not a state or union territory in the data. {hint} There is no district data yet.')


def find_indicator(name: str, allowed=tuple(LABELS)) -> str:
    if name not in allowed:
        raise Unknown(f'There is no indicator "{name}" for this. Use one of: {", ".join(allowed)}.')
    return name


def pct(part, whole):
    return None if part is None or not whole else round(100 * part / whole, 1)


def _r(v):
    return None if v is None else round(v, 1)


def value(state: str, indicator: str, year: int = YEAR) -> float | None:
    row = data(year)[state]
    if year == YEAR:
        return _r(indicators(row)[indicator])
    part, whole = {"notification": ("notified", "notif_target"), "treatment_success": ("treated_successfully", "outcome_cohort")}[indicator]
    return pct(row[part], row[whole])


def peers(state: str) -> list[str]:
    return [s for s in states() if s != state and peer_group(s) == peer_group(state)]


def peer_median(state: str, indicator: str) -> float | None:
    known = [v for p in peers(state) if (v := value(p, indicator)) is not None]
    return _r(median(known)) if known else None


NEVER_BY_STATE = {"plhiv_tpt", "budget_spent"}  # the report prints these for no state


def ordinal(n: int) -> str:
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def state_report(state: str, cutoffs: CutOffs = CutOffs()) -> dict:
    """The verdict, what it rests on, and how many patients stand between the state and the cut-offs."""
    a, row = assess(data(), cutoffs)[state], data()[state]
    rows = []
    for k in LABELS:
        mine, theirs = value(state, k), peer_median(state, k)
        rows.append({
            "indicator": k, "name": SHORT[k], "meaning": LABELS[k], "value": mine, "peer_median": theirs, "weight": WEIGHTS[k],
            "gap_to_peers": None if mine is None or theirs is None else round(mine - theirs, 1),
        })
    known = sorted((r for r in rows if r["gap_to_peers"] is not None), key=lambda r: r["gap_to_peers"])
    more_found = max(0, round(cutoffs.notification / 100 * row["notif_target"] - row["notified"]))
    more_cured = max(0, round(cutoffs.treatment_success / 100 * row["outcome_cohort"] - row["treated_successfully"]))
    notes = []
    missing = [r["name"] for r in rows if r["value"] is None]
    if missing:
        notes.append(f"Not published for {state}: {', '.join(missing)}. Our own score uses the remaining {a['score_rests_on']} of 100 points.")
    if abs(a["official_score"] - a["official_peer_median"]) < 1:
        notes.append("The official score is within 1 point of similar states, so 'ahead' or 'behind' rests on a small difference.")
    rank = f"{ordinal(a['official_rank'])} of {a['group_size']} {a['peer_group'].lower()}"
    line = f"Official TB score {a['official_score']}: {rank}, where the median of the others is {a['official_peer_median']}."
    gap = round(a["score"] - a["official_score"], 1)
    why = ""
    if abs(gap) > 5:
        why = f"Our own score is {a['score']}, {abs(gap)} points {'higher' if gap > 0 else 'lower'}, because it uses only the figures printed for each state."
        unprinted = [k for k, v in a["indicators"].items() if v is None and k not in NEVER_BY_STATE]
        if gap > 0 and unprinted:
            zero = round(a["score"] * a["score_rests_on"] / (a["score_rests_on"] + sum(WEIGHTS[k] for k in unprinted)), 1)
            why += f" {' and '.join(SHORT[k] for k in unprinted)} is not printed for {state}. Counted as zero, our score would be {zero}, so this may explain the difference. Please check that figure in the state's own records."
    report = {
        "state": state, "year": YEAR, "verdict": a["verdict"], "action": a["action"], "effective": a["effective"], "ahead_of_peers": a["ahead_of_peers"],
        "finding": {"value": value(state, "notification"), "cut_off": cutoffs.notification, "pass": a["gates"]["finding"], "more_patients_needed": more_found},
        "curing": {"value": value(state, "treatment_success"), "cut_off": cutoffs.treatment_success, "pass": a["gates"]["curing"], "more_patients_needed": more_cured},
        "official_score": {"value": a["official_score"], "rank": a["official_rank"], "out_of": a["group_size"], "peer_median": a["official_peer_median"], "line": line, "why_ours_differs": why or None},
        "our_score": a["score"], "peer_group": a["peer_group"],
        "indicators": rows, "strongest": [r["indicator"] for r in known[::-1] if r["gap_to_peers"] > 0][:2], "weakest": [r["indicator"] for r in known if r["gap_to_peers"] < 0][:2],
        "notes": notes, "source": SOURCE,
    }
    return {"top_line": top_line(report), **report}


def top_line(report: dict) -> str:
    """The first thing the programme head reads. Written by these rules, so no model can word it differently."""
    f, c, missed = report["finding"], report["curing"], [n for n in ("finding", "curing") if not report[n]["pass"]]
    if report["verdict"] == "Too few patients to judge":
        return f"{report['state']} has too few patients for a percentage to mean much. Review each patient instead."
    gates = "misses both cut-offs" if len(missed) == 2 else f"passes on {'curing' if missed == ['finding'] else 'finding'} but misses on {missed[0]}" if missed else "passes both cut-offs"
    line = f"{report['state']} {gates}: {f['value']}% of the target found (cut-off {f['cut_off']:g}%) and {c['value']}% cured (cut-off {c['cut_off']:g}%). {report['official_score']['line']}"
    gaps = [g for g in gaps_in_patients(report["state"]) if g["patients"]]
    return line + (f" Largest gap: {gaps[0]['patients']:,} {gaps[0]['words']}." if gaps else " No gap against similar states.")


def where_the_gap_is(state: str) -> dict:
    """Splits the two headline results into parts, to show where patients are being missed or lost."""

    def parts(s):
        r = data()[s]
        return {
            "public_sector_finding": pct(r["notified"] - (r["notified_private"] or 0), r["notif_target"] - (r["notif_target_private"] or 0)),
            "private_sector_finding": pct(r["notified_private"], r["notif_target_private"]),
            "tests_per_lakh_people": r["tests_per_lakh"],
            "died": pct(r["died"], r["outcome_cohort"]),
            "stopped_treatment": pct(r["lost_to_follow_up"], r["outcome_cohort"]),
        }

    mine, others = parts(state), [parts(p) for p in peers(state)]
    row = data()[state]
    rows = [{"part": k, "value": v, "peer_median": _r(median(known)) if (known := [o[k] for o in others if o[k] is not None]) else None} for k, v in mine.items()]
    lost = {r["part"]: round(r["value"] - r["peer_median"], 1) for r in rows if r["part"] in ("died", "stopped_treatment") and None not in (r["value"], r["peer_median"])}
    worst = max(lost, key=lost.get) if lost else None
    if worst and lost[worst] > 0:
        words = {"died": "deaths", "stopped_treatment": "patients who stop treatment"}[worst]
        share = {r["part"]: r for r in rows}[worst]
        curing = f"The largest curing gap is {words}: {share['value']}% against {share['peer_median']}% in similar states. Tell the user this."
    else:
        curing = "Deaths and stopped treatment are no higher than in similar states."
    private_missed = (row["notif_target_private"] or 0) - (row["notified_private"] or 0)
    return {
        "state": state,
        "curing_gap": curing, "parts": rows,
        "patients_short_of_target": {"public": round(max(0, row["notif_target"] - row["notified"] - private_missed)), "private": round(max(0, private_missed))},
        "note": "This shows where the gap is, not what caused it.",
    }


PARTS = {
    "died": ("treatment_success", "Deaths", "more patients a year die than if the state were level with similar states"), "stopped_treatment": ("treatment_success", "Stopped treatment", "more patients a year stop treatment than if the state were level with similar states"),
    "public_sector_finding": ("notification", "Not found: public sector", "more patients a year are not found in the public sector than if the state were level with similar states"), "private_sector_finding": ("notification", "Not found: private sector", "more patients a year are not found in the private sector than if the state were level with similar states"),
}


def gaps_in_patients(state: str) -> list[dict]:
    """Every gap in one unit, largest first: how many more patients a year are missed or lost than if the state were level with similar states."""
    row = data()[state]
    private = row["notif_target_private"] or 0
    size = {"died": row["outcome_cohort"], "stopped_treatment": row["outcome_cohort"], "public_sector_finding": row["notif_target"] - private, "private_sector_finding": private}
    out = []
    for p in where_the_gap_is(state)["parts"]:
        if p["part"] not in PARTS or None in (p["value"], p["peer_median"]):
            continue
        indicator, name, words = PARTS[p["part"]]
        behind = p["value"] - p["peer_median"] if indicator == "treatment_success" else p["peer_median"] - p["value"]
        out.append({"gap": p["part"], "indicator": indicator, "name": name, "words": words, "value": p["value"], "peer_median": p["peer_median"], "patients": max(0, round(behind / 100 * size[p["part"]]))})
    return sorted(out, key=lambda g: -g["patients"])


@cache
def practices() -> tuple[dict, ...]:
    """What Indian programmes tried and what happened, read from the published abstracts. Kept by hand in data/practices.json."""
    rows = json.loads(DATA.with_name("practices.json").read_text(encoding="utf-8"))
    return tuple({**p, "url": f"https://europepmc.org/article/{p['id'].replace(':', '/')}"} for p in rows)


def best_at(state: str, gap: str) -> list[dict]:
    """Peers with the best figure on one gap, not on the indicator as a whole."""
    found = [(p["value"], s) for s in peers(state) for p in where_the_gap_is(s)["parts"] if p["part"] == gap and p["value"] is not None]
    return [{"state": s, "value": v} for v, s in sorted(found, reverse=PARTS[gap][0] == "notification")]


def compare_states(indicator: str, among: list[str] | None = None) -> list[dict]:
    """States ranked on one indicator, best first. States with no published value are left out."""
    ranked = sorted(((v, s) for s in among or states() if (v := value(s, indicator)) is not None), reverse=True)
    result = assess(data())
    return [{"rank": i, "state": s, "value": v, "verdict": result[s]["verdict"]} for i, (v, s) in enumerate(ranked, 1)]


def change(state: str, indicator: str) -> dict:
    """One state's change between the two years. A better percentage from a smaller target is flagged."""
    before, after = value(state, indicator, YEAR_BEFORE), value(state, indicator)
    whole, part = ("notif_target", "notified") if indicator == "notification" else ("outcome_cohort", "treated_successfully")
    old, new = data(YEAR_BEFORE)[state], data()[state]
    out = {"state": state, "before": before, "after": after, "change": round(after - before, 1), "patients_before": int(old[part]), "patients_after": int(new[part])}
    if indicator == "notification":
        out |= {"target_before": int(old[whole]), "target_after": int(new[whole])}
        if new[whole] < old[whole] and after > before and new[part] <= old[part]:
            out["caution"] = "The percentage rose only because the target was cut. No more patients were found."
    return out


def change_against_peers(state: str, indicator: str) -> dict:
    """Did it make a difference? The state's change, less the change its peers saw anyway."""
    mine = change(state, indicator)
    theirs = median(change(p, indicator)["change"] for p in peers(state))
    extra = round(mine["change"] - theirs, 1)
    reading = "moved about as much as peers" if abs(extra) < 1 else "improved more than peers" if extra > 0 else "moved less than peers"
    return {
        "indicator": indicator, "from_year": YEAR_BEFORE, "to_year": YEAR, **mine, "peer_median_change": round(theirs, 1), "change_beyond_peers": extra,
        "reading": f"{state} {reading}.", "note": "A change beyond peers fits with a decision having worked. It does not prove it.", "source": SOURCE,
    }


def states_to_learn_from(state: str, indicator: str, count: int = 3) -> dict:
    """Peers that lead now, and peers that started near this state and then improved. The second group is often easier to copy."""
    mine, results = value(state, indicator), assess(data())

    def card(s):
        gap = where_the_gap_is(s)
        return {"state": s, "value": value(s, indicator), "verdict": results[s]["verdict"], "context": {p["part"]: p["value"] for p in gap["parts"]}}

    group = [r["state"] for r in compare_states(indicator, peers(state)) if mine is None or r["value"] > mine]
    out = {"state": state, "indicator": indicator, "value": mine, "peer_group": peer_group(state), "leaders": [card(s) for s in group[:count]]}
    if indicator in TRACKED:
        start = value(state, indicator, YEAR_BEFORE)
        moved = [c for p in peers(state) if abs(value(p, indicator, YEAR_BEFORE) - start) <= 4 and "caution" not in (c := change(p, indicator)) and c["change"] > change(state, indicator)["change"]]
        out["started_near_and_improved"] = sorted(moved, key=lambda c: -c["change"])[:count]
    out["practices_to_borrow"] = [{k: p[k] for k in ("gap", "place", "what", "finding", "limit", "result", "id")} | {"check_first": [c["ask"] for c in p["check_first"]]} for g in gaps_in_patients(state) if g["indicator"] == indicator for p in practices() if p["gap"] == g["gap"]]
    if not group:
        out["note"] = f"{state} already leads its peer group on this indicator."
    return out


def challenge(state: str, indicator: str, expected_value: float, review_date: date, today: date) -> list[str]:
    """Reasons to think again before a decision is logged. The programme head may still go ahead."""
    now, peer, out = value(state, indicator), peer_median(state, indicator), []
    if now is not None and 0 < expected_value - now < 1:
        out.append(f"Small goal: {expected_value:g}% is only {expected_value - now:.1f} points above today's {now:g}%. A change that small can happen by chance.")
    if peer is not None and expected_value < peer:
        out.append(f"Low goal: at {expected_value:g}% the state would still be below similar states, which are at {peer:g}% today.")
    gaps = {k: value(state, k) - peer_median(state, k) for k in LABELS if value(state, k) is not None and peer_median(state, k) is not None}
    worst = min(gaps, key=gaps.get) if gaps else None
    if worst and worst != indicator and gaps[worst] < min(0, gaps.get(indicator, 0)) - 1:
        out.append(f"Larger gap elsewhere: {SHORT[worst].lower()} is {value(state, worst):g}%, against {peer_median(state, worst):g}% in similar states.")
    if indicator == "treatment_success" and review_date < today + timedelta(days=365):
        out.append("Too early for the cure rate: treatment takes six months or more, and the published rate covers patients found a year earlier. Agree on an early sign that districts can report sooner.")
    return out
