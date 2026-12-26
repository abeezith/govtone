"""The decision log: one JSON file with create, read, update and delete.

The server fills in the numbers. The programme head fills in the thinking.
"""
import json
import os
import re
import threading
from datetime import date, timedelta
from pathlib import Path

import insights
from scoring import CutOffs, assess

STATUSES = ("open", "worked", "partly worked", "did not work", "stopped")
CLOSED = STATUSES[1:]
PERSONAL = re.compile(r"\S+@\S+|(?:\d[\s-]?){10,}")


class DecisionError(ValueError):
    """A request the log can't accept. The message says what to do next."""


def _text(name: str, value: str, most: int = 400) -> str:
    value = " ".join(value.split())
    if len(value) < 3:
        raise DecisionError(f"{name} is empty. Ask the programme head for it; do not make it up.")
    if len(value) > most:
        raise DecisionError(f"{name} is {len(value)} characters long. Shorten it to {most} or fewer.")
    if PERSONAL.search(value):
        raise DecisionError(f"{name} seems to hold an email address or a phone number. Leave personal details out and use a role, such as 'State TB Officer'.")
    return value


class DecisionLog:
    def __init__(self, path: Path):
        self.path = path
        self.lock = threading.Lock()

    def _load(self) -> dict:
        if not self.path.exists():
            return {"next_id": 1, "decisions": []}
        try:
            return json.loads(self.path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            raise DecisionError(f"The decision file {self.path.name} is damaged (line {e.lineno}). Nothing was changed. Ask the user to fix or rename the file.") from e

    def _save(self, book: dict) -> None:
        # Write a full copy first, then swap it in: a crash can't leave half a file.
        temporary = self.path.with_suffix(".tmp")
        temporary.write_text(json.dumps(book, indent=2, ensure_ascii=False), encoding="utf-8")
        os.replace(temporary, self.path)

    def _find(self, book: dict, decision_id: str) -> dict:
        for d in book["decisions"]:
            if d["id"] == decision_id.strip().upper():
                return d
        known = ", ".join(d["id"] for d in book["decisions"]) or "none yet"
        raise DecisionError(f'There is no decision "{decision_id}". Ids in the log: {known}. Call list_decisions to see them.')

    def list(self, state: str | None = None, status: str | None = None) -> list[dict]:
        return [d for d in self._load()["decisions"] if (not state or d["state"] == state) and (not status or d["status"] == status)]

    def create(self, *, state: str, indicator: str, concern: str, likely_reason: str, decision: str, learn_from: str, owner_role: str,
               expected_value: float, review_date: str, today: date | None = None) -> dict:
        today = today or date.today()
        state = insights.find_state(state)
        learn_from = insights.find_state(learn_from)
        insights.find_indicator(indicator)
        now = insights.value(state, indicator)
        if learn_from == state:
            raise DecisionError(f"learn_from is {state} itself. Pick another state; states_to_learn_from lists good ones.")
        if now is not None and expected_value <= now:
            raise DecisionError(f"expected_value is {expected_value}, but {state} is already at {now}. Nothing was saved. Only the programme head can set this number: do not choose one yourself and do not log the decision now. Tell them, and ask what they expect.")
        if not 0 < expected_value <= 150:
            raise DecisionError(f"expected_value is {expected_value}. Send a percentage between 0 and 150.")
        try:
            due = date.fromisoformat(review_date)
        except ValueError:
            raise DecisionError(f'review_date "{review_date}" is not a date. Use YYYY-MM-DD, for example "{today + timedelta(days=90)}".') from None
        if due <= today:
            raise DecisionError(f"review_date {review_date} is not in the future. Today is {today}. Pick a later date.")
        cutoff = {"notification": CutOffs.notification, "treatment_success": CutOffs.treatment_success}.get(indicator)
        record = {
            "state": state, "indicator": indicator, "date": str(today), "value_then": now, "cut_off": cutoff,
            "peer_median_then": insights.peer_median(state, indicator), "verdict_then": assess(insights.data())[state]["verdict"],
            "concern": _text("concern", concern), "likely_reason": _text("likely_reason", likely_reason), "decision": _text("decision", decision),
            "learn_from": learn_from, "owner_role": _text("owner_role", owner_role, 80), "expected_value": expected_value, "review_date": review_date,
            "status": "open", "review": None,
        }
        with self.lock:
            book = self._load()
            for d in book["decisions"]:
                if d["status"] == "open" and (d["state"], d["indicator"], d["decision"].lower()) == (state, indicator, record["decision"].lower()):
                    raise DecisionError(f"This decision is already in the log as {d['id']}. It was not added twice. Use review_decision to record its result.")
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

    def delete(self, decision_id: str) -> dict:
        with self.lock:
            book = self._load()
            d = self._find(book, decision_id)
            book["decisions"].remove(d)
            self._save(book)
        return d
