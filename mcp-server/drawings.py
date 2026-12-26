"""Two small drawings the chart library has no form for: the verdict map and the before-and-after slope."""
from html import escape

from insights import YEAR, YEAR_BEFORE

BLUE, ORANGE, INK, MUTED, GRID = "#257de0", "#f47230", "#191919", "#666666", "#d9d9d9"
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


def verdict_map(points: list[dict], state: str, finding: float, curing: float) -> str:
    """points: state, finding, curing, same_group. Top right of the two lines = effective."""
    w, h, left, right, top, bottom = 540, 430, 52, 14, 14, 44
    x0, x1, y0, y1 = 65, 120, 70, 100

    def px(v):
        return left + (min(max(v, x0), x1) - x0) / (x1 - x0) * (w - left - right)

    def py(v):
        return h - bottom - (min(max(v, y0), y1) - y0) / (y1 - y0) * (h - top - bottom)

    out = [f'<svg viewBox="0 0 {w} {h}" width="100%" role="img" aria-label="States by finding and curing" font-family="system-ui, sans-serif">']
    out.append(f'<rect x="{px(finding):.1f}" y="{top}" width="{w - right - px(finding):.1f}" height="{py(curing) - top:.1f}" fill="#e3f4e6"/>')
    for v in range(70, 121, 10):
        out.append(f'<line x1="{px(v):.1f}" x2="{px(v):.1f}" y1="{top}" y2="{h - bottom}" stroke="{GRID}" stroke-width="0.5"/>' + _text(px(v), h - bottom + 16, f"{v}%", 11, anchor="middle"))
    for v in range(70, 101, 5):
        out.append(f'<line x1="{left}" x2="{w - right}" y1="{py(v):.1f}" y2="{py(v):.1f}" stroke="{GRID}" stroke-width="0.5"/>' + _text(left - 6, py(v) + 4, f"{v}%", 11, anchor="end"))
    out.append(f'<line x1="{px(finding):.1f}" x2="{px(finding):.1f}" y1="{top}" y2="{h - bottom}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4"/>')
    out.append(f'<line x1="{left}" x2="{w - right}" y1="{py(curing):.1f}" y2="{py(curing):.1f}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="5 4"/>')
    out.append(_text(w - right - 6, top + 16, "Finds and cures", 12, "#006c10", "end", 600))
    out.append(_text(left + 6, h - bottom - 8, "Misses both", 12, MUTED, "start", 600))
    out.append(_text(left + 6, top + 16, "Cures, but finds too few", 12, MUTED, "start", 600))
    out.append(_text(w - right - 6, h - bottom - 8, "Finds, but loses too many", 12, MUTED, "end", 600))
    for p in sorted(points, key=lambda p: (p["state"] == state, p["same_group"])):
        mine = p["state"] == state
        x, y = px(p["finding"]), py(p["curing"])
        fill = BLUE if mine else "#8a8a8a" if p["same_group"] else "#ffffff"
        edge = "#ffffff" if mine or p["same_group"] else "#a8a8a8"
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{9 if mine else 5}" fill="{fill}" stroke="{edge}" stroke-width="1.5"><title>{escape(p["state"])}: finding {p["finding"]}%, curing {p["curing"]}%</title></circle>')
        if mine:
            out.append(_text(x + 13, y + 5, state, 14, INK, "start", 700))
        elif p["same_group"]:
            out.append(_text(x + 7, y - 4, CODES[p["state"]], 10.5, MUTED))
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
