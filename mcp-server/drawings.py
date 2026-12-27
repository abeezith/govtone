"""Two small drawings the chart library has no form for: the verdict map and the before-and-after slope."""
from html import escape

from insights import YEAR, YEAR_BEFORE

BLUE, ORANGE, INK, MUTED, GRID = "#1d5fd1", "#d9480f", "#0f172a", "#475569", "#b8c4d6"
PEER, OTHER, SOFT_ORANGE = "#475569", "#64748b", "#f2a27c"
# Zones on the two maps, each with the ink for its label: good on both, good on one, good on neither.
GOOD, HALF, BAD = ("#cdeed6", "#05611a"), ("#fff0c2", "#734600"), ("#fddcd6", "#98180c")
CODES = {
    "Andaman and Nicobar Islands": "AN", "Andhra Pradesh": "AP", "Arunachal Pradesh": "AR", "Assam": "AS", "Bihar": "BR", "Chandigarh": "CH",
    "Chhattisgarh": "CG", "Dadra and Nagar Haveli and Daman and Diu": "DD", "Delhi": "DL", "Goa": "GA", "Gujarat": "GJ", "Haryana": "HR",
    "Himachal Pradesh": "HP", "Jammu and Kashmir": "JK", "Jharkhand": "JH", "Karnataka": "KA", "Kerala": "KL", "Ladakh": "LA", "Lakshadweep": "LD",
    "Madhya Pradesh": "MP", "Maharashtra": "MH", "Manipur": "MN", "Meghalaya": "ML", "Mizoram": "MZ", "Nagaland": "NL", "Odisha": "OD",
    "Puducherry": "PY", "Punjab": "PB", "Rajasthan": "RJ", "Sikkim": "SK", "Tamil Nadu": "TN", "Telangana": "TS", "Tripura": "TR",
    "Uttar Pradesh": "UP", "Uttarakhand": "UK", "West Bengal": "WB",
}


def _text(x, y, words, size=12, fill=MUTED, anchor="start", weight=400):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}">{escape(str(words))}</text>'


def _zones(x: float, y: float, box: tuple, names: tuple) -> list[str]:
    """The four corners of a map, split at x and y. names: top right, top left, bottom right, bottom left."""
    left, top, right, bottom = box
    corners = ((x, top, right, y, GOOD), (left, top, x, y, HALF), (x, y, right, bottom, HALF), (left, y, x, bottom, BAD))
    return [f'<rect x="{a:.1f}" y="{b:.1f}" width="{c - a:.1f}" height="{d - b:.1f}" fill="{fill}"/>' for a, b, c, d, (fill, _) in corners] + [
        _text(right - 6 if a == x else left + 6, top + 16 if b == top else bottom - 8, name, 12, ink, "end" if a == x else "start", 700) for (a, b, _, _, (_, ink)), name in zip(corners, names)]


def _halo(text: str, colour: str = "#ffffff") -> str:
    return text.replace("<text", f'<text paint-order="stroke" stroke="{colour}" stroke-width="3" stroke-linejoin="round"', 1)


def verdict_map(points: list[dict], state: str, finding: float, curing: float) -> str:
    """points: state, finding, curing, same_group. Top right of the two lines = effective."""
    w, h, left, right, top, bottom = 540, 430, 52, 14, 14, 44
    x0, x1, y0, y1 = 65, 120, 70, 100

    def px(v):
        return left + (min(max(v, x0), x1) - x0) / (x1 - x0) * (w - left - right)

    def py(v):
        return h - bottom - (min(max(v, y0), y1) - y0) / (y1 - y0) * (h - top - bottom)

    out = [f'<svg viewBox="0 0 {w} {h}" width="100%" role="img" aria-label="States by finding and curing" font-family="system-ui, sans-serif">']
    out += _zones(px(finding), py(curing), (left, top, w - right, h - bottom), ("Finds and cures", "Cures, but finds too few", "Finds, but loses too many", "Misses both"))
    for v in range(70, 121, 10):
        out.append(f'<line x1="{px(v):.1f}" x2="{px(v):.1f}" y1="{top}" y2="{h - bottom}" stroke="{GRID}" stroke-width="0.5"/>' + _text(px(v), h - bottom + 16, f"{v}%", 11, anchor="middle"))
    for v in range(70, 101, 5):
        out.append(f'<line x1="{left}" x2="{w - right}" y1="{py(v):.1f}" y2="{py(v):.1f}" stroke="{GRID}" stroke-width="0.5"/>' + _text(left - 6, py(v) + 4, f"{v}%", 11, anchor="end"))
    out.append(f'<line x1="{px(finding):.1f}" x2="{px(finding):.1f}" y1="{top}" y2="{h - bottom}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4"/>')
    out.append(f'<line x1="{left}" x2="{w - right}" y1="{py(curing):.1f}" y2="{py(curing):.1f}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4"/>')
    for p in sorted(points, key=lambda p: (p["state"] == state, p["same_group"])):
        mine = p["state"] == state
        x, y = px(p["finding"]), py(p["curing"])
        fill = BLUE if mine else PEER if p["same_group"] else "#ffffff"
        edge = "#ffffff" if mine or p["same_group"] else OTHER
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{9 if mine else 5}" fill="{fill}" stroke="{edge}" stroke-width="1.5"><title>{escape(p["state"])}: finding {p["finding"]}%, curing {p["curing"]}%</title></circle>')
        if mine:
            out.append(_halo(_text(x + 13, y + 5, state, 14, INK, "start", 700)))
        elif p["same_group"]:
            out.append(_halo(_text(x + 7, y - 4, CODES[p["state"]], 10.5, INK)))
    out.append(_text((left + w - right) / 2, h - 8, "Finding: patients notified, % of target", 12, INK, "middle"))
    out.append(f'<text x="12" y="{(top + h - bottom) / 2}" font-size="12" fill="{INK}" text-anchor="middle" transform="rotate(-90 12 {(top + h - bottom) / 2})">Curing: treated successfully, %</text></svg>')
    return "".join(out)


def slope(state: str, before: float, after: float, like_peers: float, cut_off: float) -> str:
    """Two years. Solid: what happened. Orange: where the state would be if it had moved by the peer median change."""
    w, h, left, right, top, bottom = 460, 230, 60, 190, 20, 30
    values = [before, after, like_peers, cut_off]
    low, high = min(values) - 1.5, max(values) + 1.5
    xa, xb = left, w - right

    def py(v):
        return h - bottom - (v - low) / (high - low) * (h - top - bottom)

    out = [f'<svg viewBox="0 0 {w} {h}" width="100%" role="img" aria-label="{escape(state)}, {YEAR_BEFORE} to {YEAR}" font-family="system-ui, sans-serif">']
    out.append(f'<line x1="{xa}" x2="{xb}" y1="{py(cut_off):.1f}" y2="{py(cut_off):.1f}" stroke="{INK}" stroke-width="1" stroke-dasharray="4 4"/>')
    for x, year in ((xa, YEAR_BEFORE), (xb, YEAR)):
        out.append(f'<line x1="{x}" x2="{x}" y1="{top}" y2="{h - bottom}" stroke="{GRID}"/>' + _text(x, h - 10, year, 12, MUTED, "middle"))
    for end, colour, dash in ((like_peers, ORANGE, ' stroke-dasharray="6 4"'), (after, BLUE, "")):
        out.append(f'<line x1="{xa}" y1="{py(before):.1f}" x2="{xb}" y2="{py(end):.1f}" stroke="{colour}" stroke-width="2.5"{dash}/>')
        out.append(f'<circle cx="{xb}" cy="{py(end):.1f}" r="5" fill="{colour}" stroke="#ffffff" stroke-width="2"/>')
    out.append(f'<circle cx="{xa}" cy="{py(before):.1f}" r="5" fill="{BLUE}" stroke="#ffffff" stroke-width="2"/>' + _text(xa - 10, py(before) + 4, f"{before:g}%", 12, INK, "end"))
    last = -99
    for y, words, weight in sorted([(py(after), f"{after:g}% actual", 700), (py(like_peers), f"{like_peers:g}% if it moved like peers", 400), (py(cut_off), f"{cut_off:g}% cut-off", 400)]):
        last = max(y, last + 15)  # keeps labels off each other
        out.append(_text(xb + 10, last + 4, words, 12, INK if weight == 700 else MUTED, "start", weight))
    return "".join(out) + "</svg>"


# ---------- the simple views: one idea in each picture ----------
def _svg(w: int, h: int, label: str, parts: list[str]) -> str:
    return f'<svg viewBox="0 0 {w} {h}" width="100%" role="img" aria-label="{escape(label)}" font-family="system-ui, sans-serif">' + "".join(parts) + "</svg>"


def gap_bars(gaps: list[dict]) -> str:
    """Every gap as a number of patients, largest first. One unit, so the bars can be compared."""
    w, row, most = 540, 62, max([g["patients"] for g in gaps] + [1])
    out = []
    for i, g in enumerate(gaps):
        y, width = i * row, 400 * g["patients"] / most
        out.append(_text(0, y + 16, g["name"], 14, INK, weight=600) + _text(w, y + 16, f"{g['value']:g}%, similar states {g['peer_median']:g}%", 12, MUTED, "end"))
        if g["patients"]:
            out.append(f'<rect x="0" y="{y + 24}" width="{max(width, 3):.1f}" height="20" rx="4" fill="{ORANGE if i == 0 else SOFT_ORANGE}"/>' + _text(max(width, 3) + 8, y + 39, f"{g['patients']:,} patients", 14, INK, weight=700 if i == 0 else 400))
        else:
            out.append(_text(0, y + 39, "✓ No gap", 13, GOOD[1], weight=600))
    return _svg(w, max(1, len(gaps)) * row, "Gaps to similar states, in patients", out)


def ahead_behind(rows: list[dict]) -> str:
    """Distance from similar states on each indicator. The middle line is the peer median."""
    known = sorted((r for r in rows if r["gap_to_peers"] is not None), key=lambda r: r["gap_to_peers"])
    w, row, top, mid = 540, 34, 26, 320
    scale = 150 / max([abs(r["gap_to_peers"]) for r in known] + [5])
    h = top + row * len(known) + 6
    out = [_text(mid - 8, 14, "◀ Behind", 12, INK, "end", 600), _text(mid + 8, 14, "Ahead ▶", 12, INK, "start", 600)]
    for i, r in enumerate(known):
        y, gap = top + i * row, r["gap_to_peers"]
        width, ahead = abs(gap) * scale, gap > 0
        out.append(_text(0, y + 18, r["name"], 13, INK))
        if width:
            out.append(f'<rect x="{mid if ahead else mid - width:.1f}" y="{y + 5}" width="{width:.1f}" height="18" rx="3" fill="{BLUE if ahead else ORANGE}"/>')
        out.append(_text(mid + width + 6 if ahead else mid - width - 6, y + 18, f"{gap:+g}" if gap else "level", 12, INK, "start" if ahead else "end"))
    out.append(f'<line x1="{mid}" x2="{mid}" y1="20" y2="{h}" stroke="{INK}" stroke-width="1.5"/>')
    return _svg(w, h, "Ahead of or behind similar states", out)


def best_strip(state: str, value: float, median: float, others: list[dict], lower_is_better: bool) -> str:
    """Similar states on one line, for one gap. The best is always on the right."""
    w, h, left, right, y = 540, 96, 20, 20, 52
    values = [o["value"] for o in others] + [value]
    low, high = min(values), max(values)
    span = (high - low) or 1

    def px(v):
        share = (v - low) / span
        return left + (1 - share if lower_is_better else share) * (w - left - right)

    out = [f'<line x1="{left}" x2="{w - right}" y1="{y}" y2="{y}" stroke="{GRID}" stroke-width="3"/>']
    out.append(f'<line x1="{px(median):.1f}" x2="{px(median):.1f}" y1="{y - 12}" y2="{y + 12}" stroke="{INK}" stroke-width="1.5"/>' + _text(px(median), y + 28, f"middle {median:g}%", 11, MUTED, "middle"))
    for o in others:
        out.append(f'<circle cx="{px(o["value"]):.1f}" cy="{y}" r="5" fill="{PEER}" stroke="#ffffff" stroke-width="1.5"><title>{escape(o["state"])}: {o["value"]:g}%</title></circle>')
    best = others[0]
    out.append(f'<circle cx="{px(best["value"]):.1f}" cy="{y}" r="8" fill="{GOOD[1]}" stroke="#ffffff" stroke-width="2"/>' + _text(w - 4, y - 18, f"Best: {best['state']} {best['value']:g}%", 13, GOOD[1], "end", 700))
    x = px(value)
    out.append(f'<circle cx="{x:.1f}" cy="{y}" r="9" fill="{BLUE}" stroke="#ffffff" stroke-width="2"/>')
    out.append(_text(min(max(x, 60), w - 60), y + 42, f"{state} {value:g}%", 13, INK, "middle", 700))
    return _svg(w, h, f"{state} among similar states", out)


def pair_bars(bars: dict | None) -> str:
    """Two bars: before and after, or without and with."""
    if not bars:
        return ""
    w, most, out = 300, max(bars["values"]), [_text(0, 12, bars["label"], 12, MUTED)]
    for i, (name, v) in enumerate(zip(bars["names"], bars["values"])):
        y = 22 + i * 26
        out.append(_text(0, y + 14, name, 12, INK) + f'<rect x="72" y="{y}" width="{170 * v / most:.1f}" height="19" rx="3" fill="{BLUE if i else "#94a3b8"}"/>' + _text(78 + 170 * v / most, y + 14, f"{v:g}%", 12, INK, weight=600))
    return _svg(w, 78, f"{bars['label']}: {bars['names'][0]} {bars['values'][0]}, {bars['names'][1]} {bars['values'][1]}", out)


def change_map(points: list[dict], state: str) -> str:
    """The same reading as the verdict map, for change. The cross in the middle is what similar states did anyway."""
    w, h, left, right, top, bottom = 540, 430, 20, 20, 14, 40
    about = 1  # points each way that read as "about the same"
    wide, tall = (min(12, max(4, max(abs(p[k]) for p in points) * 1.1)) for k in ("finding", "curing"))

    def px(v):
        return left + (min(max(v, -wide), wide) + wide) / (2 * wide) * (w - left - right)

    def py(v):
        return h - bottom - (min(max(v, -tall), tall) + tall) / (2 * tall) * (h - top - bottom)

    out = _zones(px(0), py(0), (left, top, w - right, h - bottom), ("Pulled ahead on both", "Pulled ahead on curing only", "Pulled ahead on finding only", "Slipped on both"))
    names = out[4:]  # the labels go above the grey band
    del out[4:]
    out.append(f'<rect x="{px(-about):.1f}" y="{top}" width="{px(about) - px(-about):.1f}" height="{h - top - bottom}" fill="#e2e8f0"/>')
    out.append(f'<rect x="{left}" y="{py(about):.1f}" width="{w - left - right}" height="{py(-about) - py(about):.1f}" fill="#e2e8f0"/>')
    out.append(f'<line x1="{px(0):.1f}" x2="{px(0):.1f}" y1="{top}" y2="{h - bottom}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4"/><line x1="{left}" x2="{w - right}" y1="{py(0):.1f}" y2="{py(0):.1f}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4"/>')
    out += names
    for p in sorted(points, key=lambda p: p["state"] == state):
        mine, x, y = p["state"] == state, px(p["finding"]), py(p["curing"])
        look = f'fill="{BLUE}" stroke="#ffffff"' if mine else f'fill="#ffffff" stroke="{OTHER}" stroke-dasharray="2 2"' if p["caution"] else f'fill="{PEER}" stroke="#ffffff"'
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{9 if mine else 5}" {look} stroke-width="1.5"><title>{escape(p["state"])}: finding {p["finding"]:+g}, curing {p["curing"]:+g} points beyond similar states. {escape(p["caution"])}</title></circle>')
        edge = x > w - 60 and not mine
        name = _text(x + 13, y + 5, state, 14, INK, "start", 700) if mine else _text(x - 8 if edge else x + 7, y - 4, CODES[p["state"]], 10.5, INK, "end" if edge else "start")
        out.append(_halo(name))
    out.append(_text(w / 2, h - 20, "Finding: slower than similar states  ◀    ▶  faster", 12, INK, "middle") + _text(w / 2, h - 4, "Up: curing improved faster. Grey band: about the same.", 11, MUTED, "middle"))
    return _svg(w, h, f"{state} and similar states: change beyond peers", out)


def decision_track(d: dict) -> str:
    """One decision on one line: where it started, where peers were, the goal and, after the review, where it is."""
    marks = [(d["value_then"], "Start", OTHER, True), (d["expected_value"], "Goal", GOOD[1], True)]
    if d["peer_median_then"] is not None:
        marks.append((d["peer_median_then"], "Similar states", ORANGE, False))
    if d["review"]:
        marks.append((d["review"]["new_value"], "Now", BLUE, True))
    if d["value_then"] is None:
        return ""
    w, y, left, right = 540, 40, 50, 60
    low, high = min(m[0] for m in marks), max(m[0] for m in marks)
    px = lambda v: left + (v - low) / ((high - low) or 1) * (w - left - right)
    out = [f'<line x1="{left}" x2="{w - right}" y1="{y}" y2="{y}" stroke="{GRID}" stroke-width="4"/>']
    if d["review"]:
        out.append(f'<line x1="{px(d["value_then"]):.1f}" x2="{px(d["review"]["new_value"]):.1f}" y1="{y}" y2="{y}" stroke="{BLUE}" stroke-width="4"/>')
    ends = {"above": -99.0, "below": -99.0}
    for v, name, colour, above in sorted(marks):
        side = "above" if above else "below"
        x = max(px(v), ends[side] + 78)  # keeps labels on one side apart
        ends[side] = x
        out.append(f'<circle cx="{px(v):.1f}" cy="{y}" r="7" fill="{colour}" stroke="#ffffff" stroke-width="2"/>' + _text(x, y - 14 if above else y + 24, f"{name} {v:g}%", 12, INK, "middle", 600 if above else 400))
    return _svg(w, 70, "Progress of this decision", out)
