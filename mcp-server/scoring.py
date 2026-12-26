"""TB programme scoring: fixed rules, no model involved. Sources and reasons are in SCORING.md.

Three separate questions, never mixed into one number:
  1. TB score  - how well is the programme run?     (official TB Index weights)
  2. Effective - does it find AND cure patients?    (two gates that must both pass)
  3. Peers     - is it ahead of similar places?     (the official TB score against the median of similar places)
"""
import csv
from dataclasses import dataclass
from pathlib import Path
from statistics import median

DATA = Path(__file__).parent / "data" / "states_2023.csv"

# Official TB Index weights. They add up to 100.
WEIGHTS = {
    "notification": 20,      # notified / target
    "hiv_status": 10,        # notified patients with known HIV status
    "drug_test": 10,         # rifampicin result known / 70% of notified (the official benchmark)
    "treatment_success": 15, # successfully treated / patients notified a year earlier
    "nutrition_paid": 10,    # paid at least one Ni-kshay Poshan benefit / eligible
    "dr_treated": 15,        # drug-resistant patients started on treatment / diagnosed
    "child_tpt": 5,          # contacts under 5 started on preventive treatment / eligible
    "plhiv_tpt": 5,          # not published by state
    "budget_spent": 10,      # not published by state
}


@dataclass(frozen=True)
class CutOffs:
    """The numbers a programme head can change. Everything else follows from them."""

    notification: float = 90  # % of target. Our choice, no source gives a pass mark: the target itself is 100; India reached 92.4 in 2023
    treatment_success: float = 85  # %. TB Mukt Panchayat criterion; the national plan aimed for 88 in 2023
    min_cohort: int = 100  # PROPOSED: below this many patients, a percentage swings too much to judge


# Indicator targets, for showing gaps. None = no target found in the sources.
TARGETS_2023 = {
    "notification": 100, "hiv_status": 95, "drug_test": 100, "treatment_success": 88,
    "nutrition_paid": 90, "dr_treated": None, "child_tpt": None,
}

# Peer groups used by the programme's own State TB Score review (2019). Ladakh did not exist then; placed with the UTs.
SMALL_STATES = {"Arunachal Pradesh", "Goa", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Sikkim", "Tripura"}
UTS = {"Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Ladakh", "Lakshadweep", "Puducherry"}

VERDICTS = {
    (True, True): ("Working and leading", "Sustain and replicate"),
    (True, False): ("Working, but peers do better", "Learn and improve"),
    (False, True): ("Ahead of peers, but not enough", "Redesign strategy"),
    (False, False): ("Not working and behind", "Urgent intervention"),
}


# Which indicators are fair to score at each level. Leaving one out rescales the rest, so scores stay out of 100.
LEVELS = {
    "state": set(WEIGHTS),
    "district": set(WEIGHTS),
    # PROPOSED: a block has few drug-resistant patients and no budget line of its own
    "block": set(WEIGHTS) - {"dr_treated", "budget_spent"},
}

# TB Mukt Panchayat criteria. Sources differ (see SCORING.md), so confirm against the current guideline. A panchayat passes or fails each one; it is too small for a score.
PANCHAYAT_CRITERIA = {
    "tests_per_1000": (30, "at least"),
    "notified_per_1000": (1, "at most"),
    "treatment_success": (85, "at least"),
    "drug_test_done": (60, "at least"),
    "nutrition_paid": (100, "at least"),
    "nikshay_mitra_support": (100, "at least"),
}


def peer_group(state: str) -> str:
    return "Union territories" if state in UTS else "Small states" if state in SMALL_STATES else "Large states"


def load(path: Path = DATA) -> dict[str, dict]:
    with open(path, encoding="utf-8") as f:
        return {r["state"]: {k: float(v) if v else None for k, v in r.items() if k != "state"} for r in csv.DictReader(f)}


def _pct(part, whole):
    return None if part is None or not whole else 100 * part / whole


def indicators(row: dict) -> dict[str, float | None]:
    """Each indicator as a percentage. None means not published, which is different from zero."""
    benchmark = 0.7 * row["net_notified"] if row["net_notified"] else None
    return {
        "notification": _pct(row["notified"], row["notif_target"]),
        "hiv_status": row["hiv_known_pct"],
        "drug_test": _pct(row["rif_result_known"], benchmark),
        "treatment_success": _pct(row["treated_successfully"], row["outcome_cohort"]),
        "nutrition_paid": _pct(row["npy_paid"], row["npy_eligible"]),
        "dr_treated": _pct(row["rr_treated"], row["rr_diagnosed"]),
        "child_tpt": _pct(row["child_tpt_started"], row["child_tpt_eligible"]),
        "plhiv_tpt": None,
        "budget_spent": None,
    }


def tb_score(values: dict[str, float | None]) -> tuple[float, int]:
    """(score out of 100, weight it rests on). Over-achievement is capped at 100, so it can't hide a weak area."""
    known = {k: min(v, 100) for k, v in values.items() if v is not None}
    weight = sum(WEIGHTS[k] for k in known)
    if not weight:
        raise ValueError("No indicator has a value, so there is nothing to score.")
    return sum(WEIGHTS[k] * v for k, v in known.items()) / weight, weight


def score_place(values: dict[str, float | None], level: str) -> tuple[float, int]:
    """Score a state, district or block from its indicator percentages, using only what is fair at that level."""
    if level not in LEVELS:
        raise ValueError(f"No score for level '{level}'. Use one of: {', '.join(LEVELS)}. For a panchayat use check_panchayat.")
    return tb_score({k: v for k, v in values.items() if k in LEVELS[level]})


def check_panchayat(values: dict[str, float]) -> dict[str, bool]:
    """Pass or fail for each TB Mukt Panchayat criterion. All six must pass."""
    missing = [k for k in PANCHAYAT_CRITERIA if values.get(k) is None]
    if missing:
        raise ValueError(f"Missing values: {', '.join(missing)}. All six criteria are needed.")
    return {k: values[k] >= limit if rule == "at least" else values[k] <= limit for k, (limit, rule) in PANCHAYAT_CRITERIA.items()}


def assess(data: dict[str, dict], cutoffs: CutOffs = CutOffs()) -> dict[str, dict]:
    """The verdict for every state."""
    values = {s: indicators(r) for s, r in data.items() if s != "INDIA"}
    out = {}
    for s, v in values.items():
        row, group = data[s], peer_group(s)
        score, weight = tb_score(v)
        gates = {"finding": v["notification"] >= cutoffs.notification, "curing": v["treatment_success"] >= cutoffs.treatment_success}
        # The programme's own published score decides ahead or behind. Ours leaves out what is not published, which can flatter a state.
        official, others = row["official_tb_score"], [data[p]["official_tb_score"] for p in values if p != s and peer_group(p) == group]
        effective, ahead = all(gates.values()), official >= median(others)
        small = min(row["notified"], row["outcome_cohort"]) < cutoffs.min_cohort
        verdict, action = ("Too few patients to judge", "Review each patient") if small else VERDICTS[effective, ahead]
        out[s] = {
            "state": s, "indicators": v, "score": round(score, 1), "score_rests_on": weight, "official_score": official,
            "official_rank": 1 + sum(o > official for o in others), "group_size": len(others) + 1, "official_peer_median": round(median(others), 1),
            "peer_group": group, "gates": gates, "effective": effective, "ahead_of_peers": ahead,
            "verdict": verdict, "action": action,
        }
    return out
