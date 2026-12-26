// Carries a decision from the TB review log to GovTone's other two jobs: an email to draft and items to follow up.
// Every word and figure comes from the log. No model, no network.
(function (root) {
  'use strict';

  const A = typeof module !== 'undefined' && module.exports ? require('./actions.js') : root.GovToneActions;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const OFFICERS = 'District TB Officers';

  const shortDay = (iso) => { const d = A.fromISO(iso); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const fullDay = (iso) => `${shortDay(iso)} ${iso.slice(0, 4)}`;
  const sentence = (s) => { const t = s.trim(); return /[.!?]$/.test(t) ? t : `${t}.`; };
  const quoted = (s) => `"${s.trim().replace(/\.$/, '')}"`;
  const label = (d) => `${d.state} decision ${d.id}, ${shortDay(d.date)}`;
  // One item is one line, and " · " and ":" have a meaning in it.
  const line = (d, owner, task, due, done) => `[${done ? 'x' : ' '}] ${owner.replace(/:/g, '')}: ${task.replace(/\s+/g, ' ').replace(/ · /g, ', ')}${due ? ` (due ${fullDay(due)})` : ''} · ${label(d)}`;

  /** Open decisions as action items, in Meeting Ledger's format, so the Follow-up agent can read them. */
  function followUps(decisions) {
    return decisions.filter((d) => d.status === 'open').flatMap((d) => {
      const m = d.memo, out = [];
      if (m) {
        const r = m.replies;
        if (m.next && m.next.action !== 'wait' && m.next.action !== 'review') out.push(line(d, 'You', m.next.say));
        if (m.status === 'sent') out.push(line(d, OFFICERS, `Report ${quoted(m.early_sign)}${r ? `, ${r.replied} of ${r.asked} have replied` : ''}`, m.report_by, !!r && r.replied === r.asked));
      }
      out.push(line(d, d.owner_role, `Review the result of ${quoted(d.decision)}`, d.review_date));
      return out;
    });
  }

  /** Adds the log's items to a pasted list. Older lines about the same decisions are replaced, the rest is kept. */
  function mergeItems(text, decisions) {
    const labels = decisions.map((d) => ` · ${label(d)}`);
    const kept = text.split(/\r?\n/).filter((l) => l.trim() && !labels.some((x) => l.trim().endsWith(x)));
    return [...kept, ...followUps(decisions)].join('\n');
  }

  /** Which email this decision needs now: 'cover' to send the memo, 'reminder' for silent districts, or null. */
  function emailKind(d) {
    const next = d.status === 'open' && d.memo && d.memo.next && d.memo.next.action;
    return next === 'approve' || next === 'send' ? 'cover' : next === 'remind' ? 'reminder' : null;
  }

  /** A plain first draft with the facts in place. GovTone's NVC rewrite then works on how it sounds. */
  function emailDraft(d) {
    const m = d.memo;
    const ask = `Please send your figure for ${quoted(m.early_sign)} to the ${d.owner_role}`;
    const body = emailKind(d) === 'reminder' ? [
      `We sent you a memo${m.sent ? ` on ${fullDay(m.sent)}` : ''} about this decision: ${sentence(d.decision)} Your reply was due on ${fullDay(m.report_by)}, and we have not received it yet.`,
      `${sentence(d.concern)} We need your reply to know whether this step is helping patients.`,
      `${ask}, and say whether you have started. A short reply is enough. If something stands in the way, please tell us what it is.`
    ] : [
      `${sentence(d.concern)} We think this may be the reason: ${sentence(d.likely_reason)} Your reports will help us test it.`,
      `${m.instructions.map(sentence).join(' ')} The memo is attached.`,
      `${ask} by ${fullDay(m.report_by)}. If your district cannot do this, please tell us what stands in the way.`
    ];
    return [`Dear ${OFFICERS},`, ...body, 'With warm regards,\nState Programme Head'].join('\n\n');
  }

  const api = { followUps, mergeItems, emailKind, emailDraft };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneHandoff = api;
})(typeof self !== 'undefined' ? self : this);
