"""The decision log: one JSON file with create, read, update and delete.

The server fills in the numbers. The programme head fills in the thinking.
"""
from __future__ import annotations

import json
import math
import os
import re
import threading
from datetime import date, timedelta
from pathlib import Path

import insights
from scoring import CutOffs, assess

STATUSES = ("open", "worked", "partly worked", "did not work", "stopped")
CLOSED = STATUSES[1:]
CALL_AFTER = timedelta(days=7)  # how long districts get to answer the reminder
PERSONAL = re.compile(r"\S+@\S+|(?:\d[\s-]?){10,}")


class DecisionError(ValueError):
    """A request the log can't accept. The message says what to do next."""


def day(text: str) -> date:
    """Only YYYY-MM-DD. Python also reads 20270630 and 2027-W26-3, which the page and the agent would not."""
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", text.strip(), re.ASCII):
        raise ValueError(f'"{text}" is not a date')
    return date.fromisoformat(text.strip())


# What every saved decision must hold. A file that was edited by hand is checked against this before it is used.
WORDS = ("id", "state", "indicator", "date", "concern", "likely_reason", "decision", "learn_from", "owner_role", "review_date", "status")


def _check(book) -> None:
    """Raises ValueError, KeyError or TypeError when the file is JSON but not a decision log."""
    if not isinstance(book["next_id"], int):
        raise TypeError("next_id is not a whole number")
    for d in [*book["decisions"], *book.get("deleted", [])]:
        if not all(isinstance(d[k], str) for k in WORDS) or d["status"] not in STATUSES or d["state"] not in insights.states() or d["indicator"] not in insights.LABELS:
            raise ValueError(f"{d['id']} has a wrong value")
        day(d["date"]), day(d["review_date"])
        numbers = [d["expected_value"], *(d[k] for k in ("value_then", "peer_median_then", "cut_off") if d[k] is not None)]
        if not all(math.isfinite(n) for n in numbers):
            raise ValueError(f"{d['id']} has a wrong number")
        if m := d.get("memo"):
            if m["status"] not in ("draft", "approved", "sent") or not all(isinstance(i, str) for i in [*m["instructions"], m["early_sign"]]):
                raise ValueError(f"the memo of {d['id']} has a wrong value")
            day(m["report_by"])


def _text(name: str, value: str, most: int = 400) -> str:
    value = " ".join("".join(c if c.isprintable() else " " for c in value).split())
    if len(value) < 3:
        raise DecisionError(f"{name} is empty. Ask the programme head for it; do not make it up.")
    if len(value) > most:
        raise DecisionError(f"{name} is {len(value)} characters long. Shorten it to {most} or fewer.")
    if PERSONAL.search(value):
        raise DecisionError(f"{name} seems to hold an email address or a phone number. Leave personal details out and use a role, such as 'State TB Officer'.")
    return value


def _words(text: str) -> set[str]:
    return set(re.findall(r"\w+", text.lower()))


def next_step(memo: dict, today: date) -> dict:
    """The programme head's own rule for districts that stay silent: remind once, then call."""
    if memo["status"] != "sent":
        return {"action": "approve" if memo["status"] == "draft" else "send", "say": "Edit and approve the memo." if memo["status"] == "draft" else "Send the memo, then mark it as sent."}
    due, r = date.fromisoformat(memo["report_by"]), memo.get("replies")
    if today <= due:
        return {"action": "wait", "say": f"Wait for replies until {due}."}
    if not r:
        return {"action": "record", "say": "The report date has passed. Record the replies to see who is silent."}
    silent = r["asked"] - r["replied"]
    if silent and not memo.get("reminded"):
        return {"action": "remind", "say": f"Remind the {silent} districts that have not replied."}
    if silent and today < (call_on := date.fromisoformat(memo["reminded"]) + CALL_AFTER):
        return {"action": "wait", "say": f"Reminder sent on {memo['reminded']}. If they are still silent on {call_on}, call them."}
    if silent and not memo.get("called"):
        return {"action": "call", "say": f"Call the {silent} districts that are still silent, and ask what stands in the way."}
    if r["replied"] > r["confirmed"]:
        return {"action": "unblock", "say": f"{r['replied'] - r['confirmed']} districts replied but have not started. Read what stands in their way before you repeat the instruction."}
    if silent:
        return {"action": "record", "say": f"You called the districts on {memo['called']}. Record what they said."}
    return {"action": "review", "say": "Every district replied and started. Check the result on the review date."}


class DecisionLog:
    def __init__(self, path: Path):
        self.path = path
        self.lock = threading.Lock()

    def _load(self) -> dict:
        if not self.path.exists():
            return {"next_id": 1, "decisions": [], "deleted": []}
        try:
            book = json.loads(self.path.read_text(encoding="utf-8"))
            _check(book)
        except OSError as e:
            raise DecisionError(f"The decision file {self.path.name} can't be opened ({type(e).__name__}). Nothing was changed. Ask the user to close other programs that use it, then try once more.") from e
        except (ValueError, KeyError, TypeError, AttributeError) as e:
            where = f"line {e.lineno}" if isinstance(e, json.JSONDecodeError) else "it is not a decision log"
            raise DecisionError(f"The decision file {self.path.name} is damaged ({where}). Nothing was changed. Ask the user to fix or rename the file.") from e
        book.setdefault("deleted", [])  # 0.8.0 keeps deleted decisions, so they can come back
        for d in [*book["decisions"], *book["deleted"]]:  # Decisions logged before 0.5.0 have no memo or challenges.
            d.setdefault("memo", None)
            d.setdefault("challenges", [])
            d.setdefault("review", None)
            if d["memo"] and d["memo"].get("replies"):  # 0.5.0 did not count replies apart from starts.
                d["memo"]["replies"].setdefault("replied", d["memo"]["replies"]["confirmed"])
        return book

    def _save(self, book: dict) -> None:
        # Write a full copy first, then swap it in: a crash can't leave half a file.
        temporary = self.path.with_suffix(".tmp")
        try:
            temporary.write_text(json.dumps(book, indent=2, ensure_ascii=False), encoding="utf-8")
            os.replace(temporary, self.path)
        except OSError as e:  # On Windows this happens when another program has the file open.
            raise DecisionError(f"The change was not saved: {self.path.name} can't be written ({type(e).__name__}). Ask the user to close other programs that use it, then try once more.") from e

    def _find(self, book: dict, decision_id: str) -> dict:
        for d in book["decisions"]:
            if d["id"] == decision_id.strip().upper():
                return d
        if any(d["id"] == decision_id.strip().upper() for d in book["deleted"]):
            raise DecisionError(f"{decision_id.strip().upper()} was deleted. You can't bring it back. Tell the user that they can, with the Restore button under Decisions on the review page.")
        known = ", ".join(d["id"] for d in book["decisions"]) or "none yet"
        raise DecisionError(f'There is no decision "{decision_id}". Ids in the log: {known}. Call list_decisions to see them.')

    def list(self, state: str | None = None, status: str | None = None, today: date | None = None) -> list[dict]:
        found = [d for d in self._load()["decisions"] if (not state or d["state"] == state) and (not status or d["status"] == status)]
        for d in found:
            if d["memo"]:
                d["memo"]["next"] = next_step(d["memo"], today or date.today())
        return found

    @staticmethod
    def _refuse_twin(book: dict, record: dict) -> None:
        """Refuses the same open decision, also when it is worded a little longer but has the same goal and review date."""
        words = lambda d: _words(d["decision"])
        mine = words(record)

        def same(d: dict) -> bool:
            if (d["status"], d["state"], d["indicator"]) != ("open", record["state"], record["indicator"]):
                return False
            theirs, plan = words(d), lambda x: (x["expected_value"], x["review_date"])
            return mine == theirs or (plan(d) == plan(record) and min(len(mine), len(theirs)) >= 5 and (mine <= theirs or theirs <= mine))

        if record["status"] == "open" and (twin := next((d for d in book["decisions"] if same(d)), None)):
            raise DecisionError(f"This decision is already in the log as {twin['id']}. Nothing was saved. If the user wants a memo for it, use {twin['id']}. In your answer, say that it was already in the log; do not say that you logged it.")

    def create(self, *, state: str, indicator: str, concern: str, likely_reason: str, decision: str, learn_from: str, owner_role: str,
               expected_value: float, review_date: str, today: date | None = None) -> dict:
        today = today or date.today()
        state = insights.find_state(state)
        learn_from = insights.find_state(learn_from)
        insights.find_indicator(indicator)
        now = insights.value(state, indicator)
        if learn_from == state:
            raise DecisionError(f"The state to learn from (learn_from) is {state} itself. Pick another state.")
        if now is not None and expected_value <= now:
            raise DecisionError(f"expected_value is {expected_value}, but {state} is already at {now}. Nothing was saved. Only the programme head can set this number: do not choose one yourself and do not log the decision now. Tell them, and ask what they expect.")
        if not 0 < expected_value <= 150:
            raise DecisionError(f"expected_value is {expected_value}. Send a percentage between 0 and 150.")
        try:
            due = day(review_date)
        except ValueError:
            raise DecisionError(f'review_date "{review_date}" is not a date. Use YYYY-MM-DD, for example "{today + timedelta(days=90)}".') from None
        if due <= today:
            raise DecisionError(f"review_date {review_date} is not in the future. Today is {today}. Pick a later date.")
        if _words(likely_reason) == _words(decision):
            raise DecisionError("The likely reason (likely_reason) only repeats the decision. Nothing was saved. The reason is the programme head's own guess at the cause: do not write one for them. Ask what they think causes the problem.")
        cutoff = {"notification": CutOffs.notification, "treatment_success": CutOffs.treatment_success}.get(indicator)
        record = {
            "state": state, "indicator": indicator, "date": str(today), "value_then": now, "cut_off": cutoff,
            "peer_median_then": insights.peer_median(state, indicator), "verdict_then": assess(insights.data())[state]["verdict"],
            "concern": _text("concern", concern), "likely_reason": _text("likely_reason", likely_reason), "decision": _text("decision", decision),
            "learn_from": learn_from, "owner_role": _text("owner_role", owner_role, 80), "expected_value": expected_value, "review_date": str(due),
            "challenges": insights.challenge(state, indicator, expected_value, due, today), "status": "open", "review": None, "memo": None,
        }
        with self.lock:
            book = self._load()
            self._refuse_twin(book, record)
            record = {"id": f"D{book['next_id']}", **record}
            book["next_id"] += 1
            book["decisions"].append(record)
            self._save(book)
        return record

    def review(self, decision_id: str, *, new_value: float, status: str, learning: str, peer_change: float | None = None, today: date | None = None) -> dict:
        if status not in CLOSED:
            raise DecisionError(f'status "{status}" is not a result. Use one of: {", ".join(CLOSED)}.')
        if not 0 <= new_value <= 150:
            raise DecisionError(f"new_value is {new_value}. Send a percentage between 0 and 150.")
        learning = _text("learning", learning)
        with self.lock:
            book = self._load()
            d = self._find(book, decision_id)
            moved = None if d["value_then"] is None else round(new_value - d["value_then"], 1)
            d["status"] = status
            d["review"] = {
                "date": str(today or date.today()), "new_value": new_value, "change": moved, "peer_change": peer_change,
                "beyond_peers": None if moved is None or peer_change is None else round(moved - peer_change, 1),
                "met_expectation": new_value >= d["expected_value"], "learning": learning,
            }
            self._save(book)
        return d

    # ---------- the memo: the agent may draft it, only a person can approve, send and count replies ----------
    @staticmethod
    def _memo_text(d: dict, instructions: list[str], early_sign: str, report_by: str, today: date) -> dict:
        steps = [_text("An instruction", i, 220) for i in instructions if i.strip()]
        if not 1 <= len(steps) <= 4:
            raise DecisionError(f"The memo has {len(steps)} instructions. Send one to four, each a single action.")
        try:
            due = day(report_by)
        except ValueError:
            raise DecisionError(f'report_by "{report_by}" is not a date. Use YYYY-MM-DD.') from None
        if not today < due <= date.fromisoformat(d["review_date"]):
            raise DecisionError(f"report_by {report_by} must be after today ({today}) and not after the review on {d['review_date']}. Ask the programme head for a date; do not choose one yourself.")
        return {"instructions": steps, "early_sign": _text("early_sign", early_sign, 160), "report_by": str(due)}

    def draft_memo(self, decision_id: str, *, instructions: list[str], early_sign: str, report_by: str, today: date | None = None) -> dict:
        today = today or date.today()
        with self.lock:
            book = self._load()
            d = self._find(book, decision_id)
            if d["status"] != "open":
                raise DecisionError(f"{d['id']} is closed ({d['status']}), so it needs no memo. Log a new decision first.")
            if d.get("memo") and d["memo"]["status"] != "draft":
                raise DecisionError(f"The memo for {d['id']} is already {d['memo']['status']}. It can't be changed. Tell the user.")
            invented = [n for n in re.findall(r"\d+(?:\.\d+)?", " ".join([*instructions, early_sign])) if n not in re.findall(r"\d+(?:\.\d+)?", d["decision"])]
            if invented:
                raise DecisionError(f"The memo has figures that are not in the decision: {', '.join(invented)}. Nothing was saved. Take them out; the server adds the figures, and the programme head can add others on the page.")
            d["memo"] = {"status": "draft", **self._memo_text(d, instructions, early_sign, report_by, today), "drafted": str(today)}
            self._save(book)
        return d

    def memo_step(self, decision_id: str, step: str, *, today: date | None = None, **given) -> dict:
        """One step a person takes on the page: approve (with their edits), sent, replies, reminded or called."""
        today = today or date.today()
        with self.lock:
            book = self._load()
            d = self._find(book, decision_id)
            memo = d.get("memo")
            allowed = {"approve": ("draft",), "sent": ("approved",), "replies": ("sent",), "reminded": ("sent",), "called": ("sent",)}
            if step not in allowed or not memo or memo["status"] not in allowed[step]:
                raise DecisionError(f"This step does not fit: the memo is {memo['status'] if memo else 'not drafted'}. The order is approve, sent, then replies.")
            if step == "approve":
                memo.update(self._memo_text(d, given["instructions"], given["early_sign"], given["report_by"], today), status="approved", approved=str(today))
            elif step == "sent":
                memo.update(status="sent", sent=str(today))
            elif step in ("reminded", "called"):
                now = next_step(memo, today)
                if now["action"] != {"reminded": "remind", "called": "call"}[step]:
                    raise DecisionError(f"Not yet. The next step is: {now['say']}")
                memo[step] = str(today)
            else:
                asked, replied, confirmed, sign = int(given["asked"]), int(given["replied"]), int(given["confirmed"]), float(given["sign_value"])
                if not (asked > 0 and 0 <= confirmed <= replied <= asked and 0 <= sign <= 100):
                    raise DecisionError("Check the numbers: districts that started can't be more than those that replied, or those that replied more than those asked, and the early sign is a percentage from 0 to 100.")
                memo["replies"] = {"date": str(today), "asked": asked, "replied": replied, "confirmed": confirmed, "sign_value": sign}
            self._save(book)
        return d

    def delete(self, decision_id: str) -> dict:
        with self.lock:
            book = self._load()
            d = self._find(book, decision_id)
            book["decisions"].remove(d)
            book["deleted"].append({**d, "deleted_on": str(date.today())})
            self._save(book)
        return d

    def deleted(self, state: str) -> list[dict]:
        return [d for d in self._load()["deleted"] if d["state"] == state]

    def restore(self, decision_id: str) -> dict:
        """Only the page calls this, so only a person can bring a decision back."""
        with self.lock:
            book = self._load()
            d = next((d for d in book["deleted"] if d["id"] == decision_id), None)
            if not d:
                raise DecisionError(f'There is no deleted decision "{decision_id}".')
            self._refuse_twin(book, d)
            book["deleted"].remove(d)
            d.pop("deleted_on", None)
            book["decisions"] = sorted([*book["decisions"], d], key=lambda d: int(d["id"].lstrip("D")) if d["id"].lstrip("D").isdigit() else 0)
            self._save(book)
        return d
