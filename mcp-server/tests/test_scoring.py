import sys
from pathlib import Path
from statistics import correlation, mean

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
from scoring import LEVELS, WEIGHTS, CutOffs, assess, check_panchayat, indicators, load, score_place, tb_score

DATA = load()
RESULT = assess(DATA)


def test_official_weights_add_up_to_100():
    assert sum(WEIGHTS.values()) == 100


def test_state_rows_add_up_to_the_reports_india_row():
    for column in ("notif_target", "notified", "outcome_cohort", "treated_successfully", "died", "rr_diagnosed", "npy_paid"):
        assert sum(r[column] or 0 for s, r in DATA.items() if s != "INDIA") == DATA["INDIA"][column], column


def test_national_figures_match_the_reports_text():
    india = indicators(DATA["INDIA"])
    assert round(india["notification"], 1) == 92.4
    assert round(india["treatment_success"], 1) == 87.6
    assert round(india["drug_test"]) == 58


def test_our_score_tracks_the_published_tb_score():
    ours, theirs = [r["score"] for r in RESULT.values()], [r["official_score"] for r in RESULT.values()]
    assert correlation(ours, theirs) > 0.9
    assert mean(abs(a - b) for a, b in zip(ours, theirs)) < 2.5


def test_the_official_score_decides_ahead_or_behind():
    k = RESULT["Karnataka"]  # our own score is 85.1, because its nutrition figure is not printed
    assert (k["official_score"], k["official_rank"], k["group_size"], k["verdict"]) == (76.25, 19, 21, "Not working and behind")
    assert all(r["ahead_of_peers"] == (r["official_score"] >= r["official_peer_median"]) for r in RESULT.values() if abs(r["official_score"] - r["official_peer_median"]) > 0.05)


def test_a_large_difference_between_the_scores_is_explained():
    import insights
    why = insights.state_report("Karnataka")["official_score"]["why_ours_differs"]
    assert "8.8 points higher" in why and "75.1" in why
    assert insights.state_report("Kerala")["official_score"]["why_ours_differs"] is None


def test_over_achievement_cannot_hide_a_weak_area():
    assert tb_score({"notification": 130, "treatment_success": 60}) == tb_score({"notification": 100, "treatment_success": 60})


def test_missing_is_not_zero():
    assert RESULT["Karnataka"]["indicators"]["nutrition_paid"] is None
    assert RESULT["Karnataka"]["score_rests_on"] == 75


def test_finding_patients_without_curing_them_is_not_effective():
    kerala = RESULT["Kerala"]  # 99% of target found, 81.8% treated successfully
    assert kerala["gates"] == {"finding": True, "curing": False}
    assert not kerala["effective"]


def test_tiny_cohort_gets_no_verdict():
    assert RESULT["Lakshadweep"]["verdict"] == "Too few patients to judge"


def test_cutoffs_can_be_changed():
    assert RESULT["Himachal Pradesh"]["effective"]
    assert not assess(DATA, CutOffs(treatment_success=88))["Himachal Pradesh"]["effective"]


def test_block_score_leaves_out_unfair_indicators():
    values = {"notification": 90, "treatment_success": 90, "dr_treated": 0}
    assert score_place(values, "block")[0] == pytest.approx(90)
    assert "dr_treated" in LEVELS["district"]


def test_wrong_level_says_what_to_do():
    with pytest.raises(ValueError, match="check_panchayat"):
        score_place({"notification": 90}, "panchayat")


def test_panchayat_criteria():
    good = {"tests_per_1000": 32, "notified_per_1000": 0.8, "treatment_success": 90, "drug_test_done": 65, "nutrition_paid": 100, "nikshay_mitra_support": 100}
    assert all(check_panchayat(good).values())
    assert not check_panchayat({**good, "tests_per_1000": 12})["tests_per_1000"]
