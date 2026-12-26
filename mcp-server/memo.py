"""The memo as a page to print or copy. Every figure comes from the logged decision, none from the model."""
from datetime import date
from html import escape

import insights


def _day(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{d.day} {d:%B %Y}"


def paragraphs(d: dict) -> dict:
    name = insights.LABELS[d["indicator"]].split(": ")[-1].removesuffix(", %").capitalize()
    goal = f" Our cut-off is {d['cut_off']}%." if d["cut_off"] else ""
    return {
        "subject": d["decision"].rstrip("."),
        "why": f"{name}: {d['state']} is at {d['value_then']}%. Similar states are at {d['peer_median_then']}%.{goal} ({insights.YEAR} figures, India TB Report.) {d['concern']}",
        "reason": f"Our working guess is: {d['likely_reason'].rstrip('.')}. Your reports will help us test it.",
        "goal": f"We aim for {d['expected_value']:g}% and will review progress on {_day(d['review_date'])}.",
    }


def page(d: dict) -> str:
    m, p, e = d["memo"], paragraphs(d), escape
    steps = "".join(f"<li>{e(i)}</li>" for i in m["instructions"])
    draft = '<p class="draft">DRAFT. Not approved. Do not send.</p>' if m["status"] == "draft" else ""
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Memo {e(d['id'])}</title><style>
body {{ font: 16px/1.55 Georgia, serif; max-width: 42rem; margin: 2rem auto; padding: 0 1rem; color: #191919; }}
h1 {{ font-size: 1.15rem; }} dl {{ display: grid; grid-template-columns: 6rem 1fr; gap: .2rem; }} dd {{ margin: 0; }}
table {{ width: 100%; border-collapse: collapse; }} td {{ border: 1px solid #999; padding: .5rem; height: 1.6rem; width: 50%; }}
.draft {{ border: 2px solid #b42318; color: #b42318; padding: .5rem; font-weight: bold; }} @media print {{ button {{ display: none; }} }}
</style></head><body>{draft}<button onclick="print()">Print or save as PDF</button>
<h1>Memo</h1><dl><dt>To</dt><dd>All District TB Officers, {e(d['state'])}</dd><dt>From</dt><dd>State Programme Head, {e(d['state'])}</dd>
<dt>File no.</dt><dd>____________</dd><dt>Date</dt><dd>____________</dd><dt>Subject</dt><dd><strong>{e(p['subject'])}</strong></dd></dl>
<h1>Why</h1><p>{e(p['why'])}</p><p>{e(p['reason'])}</p>
<h1>What to do</h1><ol>{steps}</ol>
<h1>What to report</h1><p>{e(m['early_sign'])}. Please send it to the {e(d['owner_role'])} by {_day(m['report_by'])}. If your district can't do this, please say what stands in the way.</p>
<p>{e(p['goal'])}</p><p>Signature: ____________________</p>
<h1>Reply form</h1><table><tr><td>District</td><td></td></tr><tr><td>Started (yes or no, and from which date)</td><td></td></tr><tr><td>{e(m['early_sign'])}</td><td></td></tr><tr><td>What stands in the way</td><td></td></tr></table>
</body></html>"""


def reminder(d: dict) -> str:
    m, e = d["memo"], escape
    sent = f" of {_day(m['sent'])}" if m.get("sent") else ""
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Reminder {e(d['id'])}</title><style>body {{ font: 16px/1.55 Georgia, serif; max-width: 42rem; margin: 2rem auto; padding: 0 1rem; color: #191919; }}</style></head><body>
<p>To the District TB Officers who have not yet replied, {e(d['state'])}</p><p><strong>Reminder: {e(paragraphs(d)['subject'])}</strong></p>
<p>We have not yet received your reply to the memo{sent}. It was due on {_day(m['report_by'])}.</p>
<p>Please send us three things: whether you have started, your figure for "{e(m['early_sign'])}", and what stands in the way. A short reply is enough, also if you have not started.</p>
<p>State Programme Head, {e(d['state'])}</p></body></html>"""
