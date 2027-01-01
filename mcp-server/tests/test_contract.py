"""The promises the server makes to any agent, checked over real HTTP messages. No LLM is involved."""
import asyncio
import json
import sys
from datetime import date
from pathlib import Path

import httpx2
import pytest
from starlette.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parent.parent))
import dashboard
import insights
import studies
from decisions import DecisionError, DecisionLog
from scoring import CutOffs
from server import HTTP, create_server

LEAD, VIEWER = "test-lead-key", "test-viewer-key"
READERS = {"assess_state", "rank_states", "states_to_learn_from", "check_change", "search_studies", "list_decisions", "challenge_decision", "show_dashboard"}
WRITERS = {"log_decision", "review_decision", "delete_decision", "draft_memo"}
DECISION = {
    "state": "Karnataka", "indicator": "treatment_success", "concern": "More patients die than in similar states.", "likely_reason": "Patients at high risk are spotted late.",
    "decision": "Check every new patient for risk on day one.", "learn_from": "Odisha", "owner_role": "State TB Officer", "expected_value": 87, "review_date": "2099-06-30",
}

MEMO = {"instructions": ["Please check every new patient for high risk on the first day.", "Please name one person at each centre for this check."], "early_sign": "Share of new patients checked on the first day, in percent", "report_by": "2099-02-28"}


class Caller:
    def __init__(self, http, key):
        self.http, self.key = http, key

    def send(self, method, params=None, **headers):
        return self.http.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}}, headers={
            "Accept": "application/json, text/event-stream", "Authorization": f"Bearer {self.key}", "MCP-Protocol-Version": "2025-11-25", **headers})

    def call(self, tool, **arguments):
        result = self.send("tools/call", {"name": tool, "arguments": arguments}).json()["result"]
        return result["isError"], result["content"][0]["text"] if result["isError"] else result["structuredContent"], result


@pytest.fixture
def log(tmp_path):
    return DecisionLog(tmp_path / "decisions.json")


@pytest.fixture
def http(log):
    app = create_server(log, LEAD, VIEWER).http_app(**HTTP)
    with TestClient(app, base_url="http://127.0.0.1:8000") as client:
        yield client


@pytest.fixture
def lead(http):
    return Caller(http, LEAD)


@pytest.fixture
def viewer(http):
    return Caller(http, VIEWER)


# ---------- the tool list ----------
def test_tools_are_listed_with_descriptions_and_say_if_they_change_data(lead):
    tools = {t["name"]: t for t in lead.send("tools/list").json()["result"]["tools"]}
    assert set(tools) == READERS | WRITERS
    for name, tool in tools.items():
        assert tool["annotations"]["readOnlyHint"] is (name in READERS), name
        assert len(tool["description"]) > 40
        assert all("description" in p for p in tool["inputSchema"]["properties"].values()), name


# ---------- permission ----------
def test_viewer_can_read_but_not_change(viewer, log):
    assert viewer.call("assess_state", state="Karnataka")[0] is False
    for tool, arguments in (("log_decision", DECISION), ("delete_decision", {"decision_id": "D1"}), ("draft_memo", {"decision_id": "D1", **MEMO}),
                            ("review_decision", {"decision_id": "D1", "new_value": 88, "status": "worked", "learning": "It helped."})):
        refused, message, _ = viewer.call(tool, **arguments)
        assert refused
        assert "read only" in message and "Do not try again" in message and "lead key" in message
    assert not log.path.exists()


def test_no_key_or_wrong_key_is_turned_away(http):
    assert Caller(http, "wrong").send("tools/list").status_code == 401


def test_the_server_says_which_key_is_in_use(http):
    said = {key: http.get("/access", headers={"Authorization": f"Bearer {key}"}) for key in (LEAD, VIEWER, "wrong")}
    assert [r.json().get("access") for r in said.values()] == ["lead", "viewer", None]
    assert said["wrong"].status_code == http.get("/access").status_code == 401
    assert http.get("/access", headers={"Authorization": f"Bearer {LEAD}", "Origin": "https://example.com"}).status_code == 403


def test_other_websites_cannot_reach_the_server(lead):
    assert lead.send("tools/list", Origin="https://example.com").status_code == 403
    assert lead.send("tools/list", Origin="chrome-extension://abcdefghijklmnop").status_code == 200


# ---------- the decision file ----------
def test_a_decision_can_be_created_read_updated_and_deleted(lead, log):
    failed, made, _ = lead.call("log_decision", **DECISION)
    assert not failed
    assert (made["id"], made["value_then"], made["cut_off"], made["status"]) == ("D1", 84.6, 85, "open")  # filled in by the server
    assert lead.call("list_decisions", state="karnataka", status="open")[1]["count"] == 1
    _, done, _ = lead.call("review_decision", decision_id="d1", new_value=87.6, status="worked", learning="Early risk checks were doable.", peer_change=1.8)
    assert (done["review"]["change"], done["review"]["beyond_peers"], done["review"]["met_expectation"]) == (3.0, 1.2, True)
    assert json.loads(log.path.read_text())["decisions"][0]["status"] == "worked"
    assert lead.call("delete_decision", decision_id="D1")[1]["deleted"]["id"] == "D1"
    assert lead.call("list_decisions")[1]["count"] == 0


def test_only_a_person_can_bring_a_deleted_decision_back(lead, viewer, http, log):
    lead.call("log_decision", **DECISION)
    lead.call("delete_decision", decision_id="D1")
    failed, text, _ = lead.call("delete_decision", decision_id="D1")
    assert failed and "Restore button" in text
    assert http.post(f"{open_page(viewer)}/decisions", json={"state": "Karnataka", "restore": "D1"}).status_code == 403
    page = open_page(lead)
    assert http.get(f"{page}/data?state=Karnataka&finding=90&curing=85").json()["deleted"][0]["id"] == "D1"
    back = http.post(f"{page}/decisions", json={"state": "Karnataka", "restore": "D1"}).json()
    assert (back["error"], back["decisions"][0]["id"], back["deleted"]) == ("", "D1", [])
    lead.call("delete_decision", decision_id="D1")
    lead.call("log_decision", **DECISION)
    assert "already in the log as D2" in http.post(f"{page}/decisions", json={"state": "Karnataka", "restore": "D1"}).json()["error"]
    assert [d["id"] for d in log.list()] == ["D2"]


def test_sending_the_same_decision_twice_adds_it_once(lead):
    lead.call("log_decision", **DECISION)
    failed, message, _ = lead.call("log_decision", **DECISION)
    assert failed and "already in the log as D1" in message and "do not say that you logged it" in message
    longer = {**DECISION, "decision": "Check every new patient for risk on day one, because they are spotted late."}
    assert "already in the log as D1" in lead.call("log_decision", **longer)[1]
    assert lead.call("log_decision", **{**longer, "expected_value": 89})[0] is False  # another goal is another decision
    assert lead.call("log_decision", **{**DECISION, "decision": "Train one nurse in each centre."})[0] is False
    assert lead.call("list_decisions")[1]["count"] == 3


# ---------- from decision to action ----------
def test_a_weak_decision_is_challenged_but_not_blocked(lead):
    points = " ".join(lead.call("challenge_decision", state="Maharashtra", indicator="treatment_success", expected_value=87, review_date="2027-06-30")[1]["challenges"])
    assert "Small goal" in points and "Low goal" in points and "nutrition" in points
    assert lead.call("log_decision", **DECISION)[1]["challenges"]


def test_the_agent_can_draft_a_memo_but_only_a_person_can_approve_and_send_it(lead, viewer, http):
    lead.call("log_decision", **DECISION)
    assert lead.call("draft_memo", decision_id="D1", **MEMO)[1]["memo"]["status"] == "draft"
    url = open_page(lead)
    assert "DRAFT. Not approved" in http.get(f"{url}/memo/D1").text
    step = lambda name, **given: http.post(f"{url}/memo", json={"id": "D1", "step": name, **given}).json()
    assert "The order is approve, sent, then replies" in step("sent")["error"]
    edited = {"instructions": "Check every new patient on day one.", "early_sign": MEMO["early_sign"], "report_by": MEMO["report_by"]}
    assert step("approve", **edited)["decisions"][0]["memo"]["status"] == "approved"
    page = http.get(f"{url}/memo/D1").text
    assert "Check every new patient on day one." in page and "84.6%" in page and "DRAFT" not in page
    refused, message, _ = lead.call("draft_memo", decision_id="D1", **MEMO)
    assert refused and "already approved" in message
    step("sent")
    assert "can't be more than" in step("replies", asked=5, replied=5, confirmed=9, sign_value=50)["error"]
    assert step("replies", asked=31, replied=28, confirmed=24, sign_value=62)["decisions"][0]["memo"]["replies"]["confirmed"] == 24
    assert http.post(f"{open_page(viewer)}/memo", json={"id": "D1", "step": "approve", **edited}).status_code == 403


def test_silent_districts_are_reminded_once_and_then_called(log):
    day = lambda d: date(2027, 3, d)
    log.create(**{**DECISION, "review_date": "2027-06-30"}, today=date(2027, 1, 1))
    memo = {**MEMO, "report_by": "2027-02-28"}
    log.draft_memo("D1", **memo, today=date(2027, 1, 1))
    log.memo_step("D1", "approve", **memo, today=date(2027, 1, 2))
    log.memo_step("D1", "sent", today=date(2027, 1, 2))
    step = lambda d: log.list(today=day(d))[0]["memo"]["next"]
    replies = lambda replied, started, d: log.memo_step("D1", "replies", asked=31, replied=replied, confirmed=started, sign_value=50, today=day(d))
    assert log.list(today=date(2027, 2, 1))[0]["memo"]["next"]["action"] == "wait" and step(1)["action"] == "record"
    replies(10, 8, 1)
    assert step(1) == {"action": "remind", "say": "Remind the 21 districts that have not replied."}
    with pytest.raises(DecisionError, match="Not yet. The next step is: Remind"):
        log.memo_step("D1", "called", today=day(1))
    log.memo_step("D1", "reminded", today=day(1))
    assert step(5)["action"] == "wait" and step(8)["action"] == "call"
    log.memo_step("D1", "called", today=day(8))
    replies(31, 29, 9)
    assert step(9)["action"] == "unblock"
    replies(31, 31, 10)
    assert step(10)["action"] == "review"


@pytest.mark.parametrize("change, hint", [
    ({"instructions": ["Please reach 95% cured in your district."]}, "figures that are not in the decision: 95"),
    ({"instructions": []}, "Send one to four"),
    ({"report_by": "2099-12-31"}, "do not choose one yourself"),
    ({"decision_id": "D9"}, "Ids in the log: D1"),
])
def test_a_wrong_memo_is_refused_with_a_way_forward(lead, change, hint):
    lead.call("log_decision", **DECISION)
    failed, message, _ = lead.call("draft_memo", **{"decision_id": "D1", **MEMO, **change})
    assert failed and hint in message


def test_text_in_a_memo_cannot_run_as_code(lead, http):
    lead.call("log_decision", **DECISION)
    lead.call("draft_memo", decision_id="D1", **{**MEMO, "instructions": ["<script>alert()</script>"]})
    assert "<script>alert" not in http.get(f"{open_page(lead)}/memo/D1").text


# ---------- errors say what to do next ----------
@pytest.mark.parametrize("change, hint", [
    ({"state": "Karnatka"}, "Did you mean Karnataka"),
    ({"learn_from": "Karnataka"}, "Pick another state"),
    ({"expected_value": 80}, "already at 84.6. Nothing was saved. Only the programme head can set this number"),
    ({"review_date": "30 June"}, "YYYY-MM-DD"),
    ({"review_date": "2020-01-01"}, "Pick a later date"),
    ({"owner_role": "someone@example.com"}, "use a role"),
    ({"concern": " "}, "do not make it up"),
    ({"likely_reason": DECISION["decision"].upper()}, "do not write one for them"),
])
def test_a_wrong_decision_is_refused_with_a_way_forward(lead, log, change, hint):
    failed, message, _ = lead.call("log_decision", **{**DECISION, **change})
    assert failed and hint in message
    assert not log.path.exists()


def test_a_state_can_be_named_in_hindi(lead):
    for name in ("ओडिशा", "ओड़िशा"):  # with and without the dot below
        assert lead.call("assess_state", state=name)[2]["structuredContent"]["state"] == "Odisha"


def test_unknown_id_and_damaged_file(lead, log):
    assert "Call list_decisions" in lead.call("delete_decision", decision_id="D9")[1]
    log.path.write_text("{broken")
    failed, message, _ = lead.call("log_decision", **DECISION)
    assert failed and "damaged" in message
    assert log.path.read_text() == "{broken"  # never overwritten


# ---------- insight ----------
@pytest.mark.parametrize("content", [b"[]", b"{}", b"null", b"", b'{"next_id": 2, "decisions": [{}]}', b"\xff\xfe\x00"])
def test_a_file_that_is_not_a_decision_log_is_reported_and_never_overwritten(lead, http, log, content):
    _, _, opened = lead.call("show_dashboard", state="Karnataka")
    page = opened["_meta"]["open_url"].split("8000")[1]
    log.path.write_bytes(content)
    for tool, given in (("list_decisions", {}), ("log_decision", DECISION), ("show_dashboard", {"state": "Goa"})):
        failed, text, _ = lead.call(tool, **given)
        assert failed and "damaged" in text and "Ask the user" in text, tool
    assert http.get(page).status_code == 409
    assert log.path.read_bytes() == content


def test_a_locked_file_is_explained_and_nothing_is_lost(lead, log, monkeypatch):
    lead.call("log_decision", **DECISION)
    before = log.path.read_bytes()

    def locked(*_):
        raise PermissionError("in use")
    monkeypatch.setattr("decisions.os.replace", locked)
    failed, text, _ = lead.call("delete_decision", decision_id="D1")
    assert failed and "not saved" in text and "close other programs" in text and log.path.read_bytes() == before


@pytest.mark.parametrize("tool, given, hint", [
    ("assess_state", {}, "state: Missing required argument"),
    ("assess_state", {"state": 5}, "Correct the call and try again"),
    ("rank_states", {"indicator": "cure"}, "'treatment_success'"),
    ("log_decision", {**DECISION, "expected_value": "lots"}, "ask the user; do not make it up"),
    ("drop_all", {}, "Use one of: assess_state"),
])
def test_a_wrong_call_gets_a_plain_answer(lead, tool, given, hint):
    failed, text, _ = lead.call(tool, **given)
    assert failed and hint in text and "Nothing was changed" in text and "pydantic" not in text


def test_forty_callers_at_once_lose_nothing(lead, log):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(10) as pool:
        list(pool.map(lambda i: lead.call("log_decision", **{**DECISION, "decision": f"Try step {i}."}), range(40)))
        same = list(pool.map(lambda _: lead.call("log_decision", **DECISION)[0], range(10)))
    assert len({d["id"] for d in log.list()}) == 41 and same.count(False) == 1


def test_only_plain_dates_are_saved(lead, log):
    for odd in ("20990630", "2099-W26-3", "30/06/2099"):
        failed, text, _ = lead.call("log_decision", **{**DECISION, "review_date": odd})
        assert failed and "YYYY-MM-DD" in text
    assert log.list() == []


def test_old_state_names_work_and_a_city_is_not_matched_to_a_state(lead):
    assert lead.call("assess_state", state="Orissa")[1]["state"] == "Odisha"
    failed, text, _ = lead.call("assess_state", state="Bengaluru")
    assert failed and "Did you mean" not in text


def test_the_page_answers_a_broken_form_without_failing(lead, http):
    page = lead.call("show_dashboard", state="Karnataka")[2]["_meta"]["open_url"].split("8000")[1]
    for body in ("[]", "null", "not json", json.dumps({**DECISION, "expected_value": [1]})):
        for form in ("decisions", "memo"):
            r = http.post(f"{page}/{form}", content=body)
            assert r.status_code == 200 and r.json()["error"], (form, body)
    assert http.get(f"{page}/data?state=Goa&finding=nan&curing=85").status_code == 400
    assert http.post(f"{page}/decisions", json=DECISION, headers={"Origin": "https://evil.example"}).status_code == 403


def test_a_smaller_target_is_not_mistaken_for_progress(lead):
    _, result, _ = lead.call("check_change", state="Madhya Pradesh", indicator="notification")
    assert result["change"] > 10 and result["patients_after"] < result["patients_before"]
    assert "target was cut" in result["caution"]


def test_the_assessment_names_the_largest_curing_gap(lead):
    _, result, _ = lead.call("assess_state", state="Karnataka")
    assert "deaths: 6.7% against 3.8%" in result["where_the_gap_is"]["curing_gap"]


def test_lessons_come_from_peers_that_really_do_better(lead):
    _, result, _ = lead.call("states_to_learn_from", state="Karnataka", indicator="treatment_success")
    assert all(s["value"] > result["value"] for s in result["leaders"])
    assert all(s["change"] > 2.1 for s in result["started_near_and_improved"])


# ---------- the internet tool, with a pretend Europe PMC ----------
def pretend(*replies):
    left = list(replies)
    return httpx2.AsyncClient(transport=httpx2.MockTransport(lambda request: left.pop(0)))


def test_study_search_tries_again_after_a_short_outage():
    paper = {"source": "MED", "id": "1", "title": "<i>TB</i> care", "pubYear": "2025", "abstractText": "Text", "journalInfo": {"journal": {"title": "J"}}}
    client = pretend(httpx2.Response(503), httpx2.Response(200, json={"resultList": {"result": [paper]}}))
    result = asyncio.run(studies.search("private sector", limit=1, client=client, wait=0))
    assert result == [{"id": "MED:1", "title": "TB care", "year": "2025", "journal": "J", "abstract": "Text", "url": "https://europepmc.org/article/MED/1"}]


def test_study_search_widens_itself_when_few_match_every_word():
    paper = lambda i, title="High risk TB patients": {"source": "MED", "id": i, "title": title}
    answers = [httpx2.Response(200, json={"resultList": {"result": found}}) for found in ([paper("1")], [paper("3", "TB history"), paper("1"), paper("2")])]
    result = asyncio.run(studies.search("high risk warning signs", client=pretend(*answers), wait=0))
    assert [(s["id"], s.get("loose_match", False)) for s in result] == [("MED:1", False), ("MED:2", True)]


def test_study_search_that_stays_down_tells_the_agent_not_to_make_up_studies():
    with pytest.raises(studies.StudySearchError, match="after 3 tries.*Do not cite studies from memory"):
        asyncio.run(studies.search("private sector", client=pretend(*[httpx2.Response(503)] * 3), wait=0))


# ---------- the Prefab page ----------
def open_page(caller):
    failed, content, result = caller.call("show_dashboard", state="Karnataka")
    assert not failed and "$prefab" in content
    return result["_meta"]["open_url"].removeprefix("http://127.0.0.1:8000")


def test_the_page_opens_and_follows_the_cut_offs(lead, http):
    url = open_page(lead)
    assert "Is our TB approach working?" in http.get(url).text
    strict, easy = (http.get(f"{url}/data", params={"state": "Karnataka", "finding": f, "curing": 80}).json() for f in (90, 80))
    assert (strict["effective"], easy["effective"]) == (False, True)
    assert http.get("/dashboard/guessed").status_code == 404


def test_the_server_writes_the_top_line_so_the_agent_cannot(lead, http):
    line = lead.call("assess_state", state="Karnataka")[1]["top_line"]
    assert "misses both cut-offs" in line and "19th of 21" in line and "6,370 more patients" in line
    assert line in open_page_data(http, open_page(lead))["top_line"]
    failed, text, _ = lead.call("show_dashboard", state="Karnataka", headline="All is well.")
    assert failed and "headline" in text


def open_page_data(http, page):
    return http.get(f"{page}/data?state=Karnataka&finding=90&curing=85").json()


def test_the_simple_views_work_for_every_state():
    for state in insights.states():
        simple = dashboard.page_data(state, CutOffs(), [], [])["simple"]
        assert simple["gap_line"] and "<svg" in simple["change_map"] and "nan" not in str(simple).lower(), state
    gaps = {g["gap"]: g["patients"] for g in insights.gaps_in_patients("Karnataka")}
    assert list(gaps)[0] == "public_sector_finding" and gaps["died"] == 2224


def test_every_practice_has_a_source_a_limit_and_a_gap_it_answers(lead):
    for p in insights.practices():
        assert p["gap"] in insights.PARTS and p["limit"] and p["url"].startswith("https://europepmc.org/article/MED/") and p["result"] in dashboard.RESULTS
    borrow = lead.call("states_to_learn_from", state="Karnataka", indicator="treatment_success")[1]["practices_to_borrow"]
    assert borrow[0]["place"] == "Tamil Nadu" and any(p["result"] == "no effect" for p in borrow)
    assert lead.call("show_dashboard", state="Karnataka", study_ids=[borrow[0]["id"]])[0] is False


def test_every_practice_that_can_be_copied_asks_about_the_local_situation_first(lead):
    for p in insights.practices():
        assert len(p["check_first"]) == (len(dashboard.FIT) if p["decision"] else 0), p["place"]
        assert all(c["ask"].endswith("?") and c["change"].endswith(".") and c["where"] for c in p["check_first"])
    borrow = lead.call("states_to_learn_from", state="Karnataka", indicator="treatment_success")[1]["practices_to_borrow"]
    assert "Is a hospital bed within reach for very ill patients?" in borrow[0]["check_first"]


def test_the_page_can_do_only_what_its_opener_could(lead, viewer, http, log):
    assert http.post(f"{open_page(viewer)}/decisions", json=DECISION).status_code == 403
    assert not log.path.exists()
    assert len(http.post(f"{open_page(lead)}/decisions", json=DECISION).json()["decisions"]) == 1


def test_the_page_can_cite_only_studies_that_were_found(lead):
    failed, message, _ = lead.call("show_dashboard", state="Karnataka", study_ids=["MED:999"])
    assert failed and "did not come from search_studies" in message
