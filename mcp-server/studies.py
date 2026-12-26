"""Live search for published studies in Europe PMC (free, no key). Read only."""
import asyncio
import re

import httpx2

URL = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"
TRIES = 3


class StudySearchError(RuntimeError):
    """The search failed. The message says what to do next."""


def _query(topic: str, place: str, every_word: bool = True) -> str:
    words = re.findall(r"[A-Za-z]{3,}", topic)
    if not words:
        raise StudySearchError('topic has no searchable words. Send two to four plain English words, such as "private sector notification".')
    about = (" AND " if every_word else " OR ").join(f'(TITLE:"{w}" OR ABSTRACT:"{w}")' for w in words[:5])
    where = " ".join(re.findall(r"[A-Za-z]+", place)) or "India"
    return f'TITLE:"tuberculosis" AND ({about}) AND (TITLE:"{where}" OR ABSTRACT:"{where}")'


def _clean(text: str) -> str:
    return " ".join(re.sub(r"<[^>]+>", " ", text or "").split())


async def search(topic: str, place: str = "India", limit: int = 5, client: httpx2.AsyncClient | None = None, wait: float = 1.0) -> list[dict]:
    """Studies with every word first. If those are few, the ones that share the most words follow, marked as a loose match."""
    own = client is None
    client = client or httpx2.AsyncClient(timeout=15)
    try:
        close = await _fetch(client, _query(topic, place), limit, wait)
        if len(close) >= min(3, limit):
            return close
        known, words = {s["id"] for s in close}, {w.lower() for w in re.findall(r"[A-Za-z]{3,}", topic)[:5]}
        fit = lambda s: sum(2 * (w in s["title"].lower()) + (w in s["abstract"].lower()) for w in words)
        pool = await _fetch(client, _query(topic, place, every_word=False), 200, wait)
        loose = sorted((s for s in pool if s["id"] not in known and fit(s) >= 3), key=fit, reverse=True)
        return close + [{**s, "loose_match": True} for s in loose[: limit - len(close)]]
    finally:
        if own:
            await client.aclose()


async def _fetch(client: httpx2.AsyncClient, query: str, limit: int, wait: float) -> list[dict]:
    params = {"query": query, "format": "json", "resultType": "core", "pageSize": limit}
    for attempt in range(1, TRIES + 1):
        try:
            reply = await client.get(URL, params=params)
            if reply.status_code == 200:
                break
            problem, again = f"it answered with status {reply.status_code}", reply.status_code == 429 or reply.status_code >= 500
        except httpx2.TransportError as e:
            problem, again = f"it could not be reached ({type(e).__name__})", True
        # Reading twice is harmless, so a failed search is tried again. Writes are never repeated like this.
        if not again or attempt == TRIES:
            raise StudySearchError(f"Europe PMC search failed after {attempt} tr{'y' if attempt == 1 else 'ies'}: {problem}. Carry on without studies and tell the user the search failed. Do not cite studies from memory.")
        await asyncio.sleep(wait * attempt)
    found = reply.json().get("resultList", {}).get("result", [])
    return [
        {
            "id": f"{r['source']}:{r['id']}", "title": _clean(r.get("title")), "year": r.get("pubYear"),
            "journal": _clean((r.get("journalInfo") or {}).get("journal", {}).get("title") or ""),
            "abstract": _clean(r.get("abstractText"))[:700], "url": f"https://europepmc.org/article/{r['source']}/{r['id']}",
        }
        for r in found if r.get("id") and r.get("source")
    ]
