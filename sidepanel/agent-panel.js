/* global $, el, grow, GovToneGuards, GovToneActions, GovToneAgent, GovToneReminders, GovToneSamples, GovToneSettings, GovToneMcp, GovToneHandoff, render, runRewrite */
// The Agentic Flow tab: one agent, two sections. Decision Making works with the TB review server, Follow-up with a pasted list. Uses $, el, grow, render and runRewrite from sidepanel.js.
'use strict';

function showTab(name) {
  for (const t of ['tone', 'agent']) {
    $(`tab-${t}`).setAttribute('aria-selected', t === name);
    $(`view-${t}`).hidden = t !== name;
  }
  if (name === 'agent') { grow($('ag-items')); grow($('ag-question')); }
  chrome.storage.local.set({ panelTab: name });
}
for (const t of ['tone', 'agent']) $(`tab-${t}`).addEventListener('click', () => showTab(t));

// ---------- the two sections ----------
// Each section keeps its own question, run and answer, and gives the agent only its own tools.
const FLOWS = {
  decide: {
    about: 'Is our approach working, what can we borrow, and what do we decide?', ask: 'Is our TB approach working in Karnataka, and what should we try next?',
    sent: 'Your question and what the TB review tools return are sent to the model above. Phone numbers, emails, Aadhaar and PAN in your question are masked first.'
  },
  follow: {
    about: 'What is overdue from our meetings, and who needs a polite nudge?', ask: "What's overdue, and who should I nudge first?",
    sent: 'Your question and the items the agent looks up are sent to the model above. Phone numbers, emails, Aadhaar and PAN are masked first.'
  }
};
const RUN_BOXES = ['ag-chain-box', 'ag-changes-box', 'ag-answer-box', 'ag-next-box', 'ag-log-box'];
const RUN_TEXTS = ['ag-chain', 'ag-changes', 'ag-answer', 'ag-numbers', 'ag-info', 'ag-status'];
const kept = {}; // what each section last showed
let flow = 'decide';
let last = null; // { question, events, error }
function showFlow(name) {
  if (name !== flow) {
    kept[flow] = {
      last, question: $('ag-question').value, hidden: RUN_BOXES.map((id) => $(id).hidden),
      nodes: RUN_TEXTS.map((id) => [...$(id).childNodes])
    };
    const k = kept[name] || { last: null, question: '', hidden: RUN_BOXES.map(() => true), nodes: RUN_TEXTS.map(() => []) };
    last = k.last;
    $('ag-question').value = k.question;
    RUN_BOXES.forEach((id, i) => { $(id).hidden = k.hidden[i]; });
    RUN_TEXTS.forEach((id, i) => $(id).replaceChildren(...k.nodes[i]));
    flow = name;
  }
  for (const f of Object.keys(FLOWS)) {
    $(`flow-${f}`).setAttribute('aria-pressed', f === flow);
    $(`ag-${f}`).hidden = f !== flow;
  }
  $('flow-about').textContent = FLOWS[flow].about;
  $('ag-question').placeholder = FLOWS[flow].ask;
  $('ag-sent').textContent = FLOWS[flow].sent;
  grow($('ag-items')); grow($('ag-question'));
  showReminders();
}
for (const f of Object.keys(FLOWS)) {
  $(`flow-${f}`).addEventListener('click', () => { showFlow(f); chrome.storage.local.set({ agentFlow: f }); });
}

// ---------- the pasted list ----------
function showParsed() {
  const text = $('ag-items').value;
  const { items, unread } = GovToneActions.parse(text);
  const open = items.filter((i) => !i.done);
  const parts = [];
  if (text.trim()) parts.push(`Read ${items.length} item${items.length === 1 ? '' : 's'}: ${open.length} open, ${open.filter((i) => i.due_date).length} of them with a due date.`);
  if (unread.length) parts.push(`Not read: ${unread.map((l) => `"${l.slice(0, 60)}"`).join(', ')}. Each item needs to start with [ ] or [x].`);
  $('ag-parsed').textContent = parts.join(' ');
}
for (const s of GovToneSamples.SAMPLES) $('ag-sample').add(new Option(s.label, s.id));
$('ag-sample').addEventListener('change', () => {
  const s = GovToneSamples.SAMPLES.find((x) => x.id === $('ag-sample').value);
  if (!s) return;
  $('ag-items').value = GovToneSamples.text(s);
  $('ag-question').value = s.question;
  grow($('ag-items')); grow($('ag-question'));
  showParsed();
});
$('ag-items').addEventListener('input', () => { grow($('ag-items')); showParsed(); });
$('ag-question').addEventListener('input', () => grow($('ag-question')));
$('ag-holidays').addEventListener('change', () => chrome.storage.local.set({ agentHolidays: $('ag-holidays').value }));

// ---------- the TB review server (MCP) ----------
let server = null;
const CONNECT_FIRST = 'Connect the TB review tools first, then run again.';
const SERVER_QUESTION = 'Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.';
const ACCESS = {
  lead: ['✎ LEAD KEY', 'Can change the decision log, after you approve.'],
  viewer: ['👁 VIEWER KEY', 'Read only. The server refuses every change.'],
  unknown: ['? KEY TYPE UNKNOWN', 'The server is an older version. Restart it from the newest folder.']
};
/** Stays in view during a run, so it is always clear which key is in use. */
function showAccess() {
  const kind = server ? server.access || 'unknown' : '';
  $('ag-access').hidden = !kind;
  $('ag-access').className = kind;
  $('ag-access').replaceChildren(...(kind ? [el('b', ACCESS[kind][0]), ACCESS[kind][1]] : []));
}
async function connectServer(key) {
  $('ag-srv-connect').disabled = true;
  $('ag-srv-status').textContent = 'Connecting…';
  try {
    server = await GovToneMcp.connect({ key });
    await chrome.storage.local.set({ tbServerKey: key });
    $('ag-srv-status').textContent = `Connected: ${server.tools.length} tools`;
    if ($('ag-status').textContent === CONNECT_FIRST) $('ag-status').textContent = '';
    $('ag-srv-tools').replaceChildren(...server.tools.map((t) => {
      const li = el('li');
      li.append(el('code', t.name), ` ${t.readOnly ? 'reads' : 'changes data, asks you first'}`);
      return li;
    }));
  } catch (e) {
    server = null;
    $('ag-srv-status').textContent = e.message;
  }
  $('ag-srv-connect').disabled = false;
  showAccess();
  for (const id of ['ag-srv-box', 'ag-srv-off', 'ag-srv-sample']) $(id).hidden = !server;
}
$('ag-srv-connect').addEventListener('click', () => connectServer($('ag-srv-key').value.trim()));
$('ag-srv-off').addEventListener('click', async () => {
  server = null;
  showAccess();
  await chrome.storage.local.remove('tbServerKey');
  $('ag-srv-key').value = '';
  $('ag-srv-status').textContent = 'Not connected';
  for (const id of ['ag-srv-box', 'ag-srv-off', 'ag-srv-sample']) $(id).hidden = true;
});
$('ag-srv-sample').addEventListener('click', () => {
  $('ag-question').value = SERVER_QUESTION;
  grow($('ag-question'));
});

// ---------- from a decision to an email and follow-up items ----------
async function openDecisions() {
  if (!server) throw new Error('Connect the TB review tools in Decision Making first.');
  const r = await server.call('list_decisions', { status: 'open' });
  if (!r.ok) throw new Error(r.result.error);
  return r.result.decisions;
}
// The email opens in Tone check, where GovTone's NVC rewrite and its checks run. Nothing is sent to anyone.
async function openEmail(shown) {
  // The memo may have been edited on the review page since this button was drawn, so read the log again.
  const d = (await openDecisions().catch(() => [])).find((x) => x.id === shown.id) || shown;
  showTab('tone');
  $('draft').value = GovToneHandoff.emailDraft(d);
  $('reader').value = 'official';
  $('length').value = 'medium';
  $('nvc-on').checked = true;
  grow($('draft'));
  render();
  runRewrite();
}
function showEmails(box, decisions) {
  const words = { cover: 'Draft the email to districts', reminder: 'Draft the reminder email' };
  box.replaceChildren(...decisions.filter(GovToneHandoff.emailKind).map((d) => {
    const b = el('button', `${words[GovToneHandoff.emailKind(d)]} (${d.id})`);
    b.type = 'button';
    b.title = 'Opens in Tone check and rewrites it with NVC, using the model above.';
    b.addEventListener('click', () => openEmail(d));
    return b;
  }));
}
function addFollowUps(decisions) {
  $('ag-items').value = GovToneHandoff.mergeItems($('ag-items').value, decisions);
  showEmails($('ag-log-emails'), decisions);
  grow($('ag-items'));
  showParsed();
}
$('ag-from-log').addEventListener('click', async () => {
  const say = (t) => { $('ag-from-log-status').textContent = t; };
  try {
    const decisions = await openDecisions();
    addFollowUps(decisions);
    say(decisions.length ? `Added ${decisions.map((d) => d.id).join(', ')}.` : 'The log has no open decisions.');
  } catch (e) { say(e.message); }
});
$('ag-next-follow').addEventListener('click', () => $('flow-follow').click());
/** After a run that saved a decision or memo: put its items in Follow-up and offer the email. */
async function carryOut(events) {
  const ids = new Set(events.filter((e) => e.type === 'tool' && e.ok && ['log_decision', 'draft_memo'].includes(e.name)).map((e) => e.result.decision_id || e.result.id));
  if (!ids.size) return;
  try {
    const decisions = (await openDecisions()).filter((d) => ids.has(d.id));
    if (!decisions.length) return;
    addFollowUps(decisions);
    const n = GovToneHandoff.followUps(decisions).length;
    $('ag-next-text').textContent = `${n} item${n === 1 ? ' is' : 's are'} now in Follow-up.${decisions.some((d) => d.memo) ? ' Approve the memo on the review page before you send the email.' : ''}`;
    showEmails($('ag-next-emails'), decisions);
  } catch (e) {
    $('ag-next-emails').replaceChildren();
    $('ag-next-text').textContent = `The decision is saved, but its follow-up items could not be read. ${e.message}`;
  }
  $('ag-next-box').hidden = false;
}

// ---------- the reasoning chain ----------
const pretty = (v) => JSON.stringify(v, null, 2);
function toolLine(e) {
  const li = el('li', undefined, e.ok ? 'tool' : 'tool error');
  const head = el('div', 'Tool call: ');
  head.append(el('code', e.name));
  const out = el('details');
  out.open = true;
  out.append(el('summary', e.ok ? 'Result' : 'Error sent back to the model'), el('pre', pretty(e.result)));
  li.append(head, el('pre', pretty(e.args)), out);
  return li;
}
function showEvent(e) {
  const chain = $('ag-chain');
  if (e.type === 'query') chain.append(el('li', e.n === 1 ? 'Query 1: your question' : `Query ${e.n}: sends all ${e.turns} earlier turns`, 'query'));
  if (e.type === 'reply' && e.retries) chain.append(el('li', `The model could not be reached. Sent again, ${e.retries === 1 ? 'once' : `${e.retries} times`}.`, 'query'));
  if (e.type === 'reply' && (e.thinking || (e.text && e.calls.length))) {
    const li = el('li');
    if (e.thinking) li.append(el('div', e.thinking, 'think'));
    if (e.text && e.calls.length) li.append(el('div', e.text, 'say'));
    chain.append(li);
  }
  if (e.type === 'approval') chain.append(el('li', `You ${e.approved ? 'approved' : 'declined'} ${e.name}.`, 'query'));
  if (e.type === 'tool') chain.append(toolLine(e));
  if (e.type === 'final') chain.append(el('li', 'No more tool calls: this is the final answer.', 'query'));
}

// The agent asks; nothing happens until the user clicks. The run waits here meanwhile.
function askUser({ text, details, yesLabel, noLabel, status }, signal) {
  return new Promise((resolve) => {
    const li = el('li', undefined, 'ask');
    const row = el('div', undefined, 'row');
    const yes = el('button', yesLabel, 'primary'), no = el('button', noLabel);
    yes.type = no.type = 'button';
    const done = (ok) => { signal.removeEventListener('abort', stop); li.remove(); resolve(ok); };
    const stop = () => done(false);
    yes.addEventListener('click', () => done(true), { once: true });
    no.addEventListener('click', () => done(false), { once: true });
    signal.addEventListener('abort', stop, { once: true });
    row.append(yes, no);
    li.append(el('div', text), ...(details ? [details] : []), row);
    $('ag-chain').append(li);
    $('ag-status').textContent = status;
    li.scrollIntoView({ block: 'nearest' });
  });
}
async function confirmReminder(r, signal) {
  const ok = await askUser({ text: `The agent suggests a reminder for ${whenText(r.when)}: ${r.note}`, yesLabel: 'Set reminder', noLabel: 'Not now', status: 'Waiting for your choice on the reminder.' }, signal);
  if (ok) await GovToneReminders.add(r);
  return ok;
}
function tr(tag, ...cells) {
  const row = el('tr');
  row.append(...cells.map((c) => el(tag, c)));
  return row;
}
/** The text as nodes, with each of these words or figures highlighted. */
function marked(text, words) {
  if (!words.length) return [document.createTextNode(text)];
  const any = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|');
  const parts = text.split(new RegExp(`(?<![\\p{L}\\d.,])(${any})(?![\\p{L}\\d]|[.,]\\d)`, 'u'));
  return parts.map((p, i) => (i % 2 ? el('mark', p) : document.createTextNode(p)));
}
function confirmChange(tool, args, { rows, about, cautions = [], challenge }, signal) {
  const details = el('div');
  if (about) details.append(el('div', about, 'about'));
  details.append(...cautions.map((c) => el('div', `⚠ ${c}`, 'warn')));
  const table = el('table', undefined, 'compare');
  table.append(tr('th', '', 'You said', 'Agent will save'));
  const shown = rows.filter((r) => !(about && r.key === 'decision_id')); // the decision itself stands above the table
  for (const r of shown) {
    const saved = el('td');
    saved.append(...marked(Array.isArray(r.value) ? r.value.join('\n') : String(r.value), r.added));
    if (r.note) saved.append(el('div', r.note, 'none'));
    if (r.warn) saved.append(el('div', `⚠ ${r.warn}`, 'warn'));
    const line = el('tr');
    line.append(el('th', r.key.replace(/_/g, ' ')), el('td', r.said || (r.chosen ? "Picked from the tool's list" : 'Nothing about this'), r.said ? '' : 'none'), saved);
    table.append(line);
  }
  if (shown.length) details.append(table, el('div', 'Highlighted: not in your request, and for figures not in the tool results either.', 'none'));
  if (challenge) details.append(el('div', 'Think again about this', 'about'), ...challenge.map((c) => el('div', c, 'point')));
  // Instructions go to officials, so GovTone's own rules check how they sound.
  if (Array.isArray(args.instructions)) {
    const notes = GovToneAgentTools.toneNotes(args.instructions);
    details.append(el('div', 'Tone check', 'about'), el('div', notes.length ? notes.join('\n') : 'Polite and plain.', notes.length ? 'warn' : ''));
  }
  return askUser({ text: `The agent wants to change your decision log: ${tool.title}`, details, yesLabel: 'Approve', noLabel: 'Decline', status: 'Waiting for your approval.' }, signal);
}

// ---------- run ----------
let stopper = null;
$('ag-run').addEventListener('click', async () => {
  const deciding = flow === 'decide';
  if (deciding && !server) { $('ag-status').textContent = CONNECT_FIRST; return; }
  const events = [], access = deciding ? server.access : '';
  $('ag-chain').replaceChildren();
  for (const id of RUN_BOXES) $(id).hidden = true;
  // A run belongs to its section, so the switch waits until it ends.
  for (const id of ['ag-run', 'flow-decide', 'flow-follow']) $(id).disabled = true;
  $('ag-stop').hidden = false;
  stopper = new AbortController();
  const question = $('ag-question').value.trim();
  try {
    const r = await GovToneAgent.run({
      question, actionsText: deciding ? '' : $('ag-items').value, holidaysText: $('ag-holidays').value,
      settings: await GovToneSettings.load(), signal: stopper.signal,
      confirmReminder: (r) => confirmReminder(r, stopper.signal),
      server: deciding ? server : null, confirmChange: (tool, args, checks) => confirmChange(tool, args, checks, stopper.signal),
      openPage: (url) => chrome.tabs.create({ url }),
      onStatus: (m) => { $('ag-status').textContent = m; },
      onEvent: (e) => { events.push(e); $('ag-chain-box').hidden = false; showEvent(e); }
    });
    last = { question: r.question, events, access };
    $('ag-answer').replaceChildren(...marked(r.answer, [...r.numbers.missing, ...r.titles]));
    $('ag-numbers').replaceChildren(el('div', GovToneAgent.numberLine(r.numbers), r.numbers.missing.length ? 'warn' : ''), ...(r.titles.length ? [el('div', GovToneAgent.titleLine(r.titles), 'warn')] : []), ...r.unsourced.map((u) => el('div', `⚠ ${u}`, 'warn')));
    $('ag-answer-box').hidden = false;
    $('ag-status').textContent = '';
    $('ag-info').textContent = `${r.model} · ${events.filter((e) => e.type === 'reply').length} queries · tools: ${GovToneAgent.toolsUsed(events)}`;
  } catch (e) {
    const msg = stopper.signal.aborted ? 'Stopped.' : e.message;
    $('ag-status').textContent = msg;
    // Personal data stays out of the log here too. A failed run can still be worth keeping.
    last = { question: GovToneGuards.maskPII(question).text, events, access, error: msg };
  } finally {
    // Read from the tool results, so it is right even when the answer is wrong or never came.
    const changed = GovToneAgentTools.changes(events);
    $('ag-changes').replaceChildren(...(changed.length ? changed.map((c) => el('li', c.text, c.ok ? '' : 'no')) : [el('li', 'Nothing.')]));
    $('ag-changes-box').hidden = !changed.length && !deciding;
    if (deciding) await carryOut(events);
    $('ag-log-box').hidden = !events.length;
    for (const id of ['ag-run', 'flow-decide', 'flow-follow']) $(id).disabled = false;
    $('ag-stop').hidden = true;
  }
});
$('ag-stop').addEventListener('click', () => stopper && stopper.abort());

async function copy(button, text) {
  const label = button.textContent;
  await navigator.clipboard.writeText(text);
  button.textContent = 'Copied';
  setTimeout(() => { button.textContent = label; }, 1500);
}
$('ag-copy').addEventListener('click', () => copy($('ag-copy'), $('ag-answer').textContent));
$('ag-copylog').addEventListener('click', () => copy($('ag-copylog'), GovToneAgent.toLog(last)));
$('ag-savelog').addEventListener('click', () => {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([GovToneAgent.toLog(last)], { type: 'text/markdown' }));
  a.download = `govtone-agent-log-${GovToneActions.iso(new Date())}-${Date.now() % 100000}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ---------- reminders ----------
function whenText(ms) {
  return new Date(ms).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
async function showReminders() {
  const all = (await GovToneReminders.list()).sort((a, b) => a.when - b.when);
  $('ag-rem-box').hidden = !all.length || flow !== 'follow';
  $('ag-reminders').replaceChildren(...all.map((r) => {
    const li = el('li');
    const b = el('button', 'Delete');
    b.type = 'button';
    b.addEventListener('click', async () => { await GovToneReminders.remove(r.id); showReminders(); });
    li.append(el('span', `${whenText(r.when)}: ${r.note}`), b);
    return li;
  }));
}
chrome.storage.onChanged.addListener((c) => { if (c[GovToneReminders.KEY]) showReminders(); });

(async () => {
  const s = await chrome.storage.local.get(['panelTab', 'agentFlow', 'agentHolidays', 'tbServerKey']);
  $('ag-holidays').value = s.agentHolidays || '';
  showFlow(FLOWS[s.agentFlow] ? s.agentFlow : 'decide');
  if (s.panelTab === 'agent') showTab('agent');
  if (s.tbServerKey) { $('ag-srv-key').value = s.tbServerKey; connectServer(s.tbServerKey); }
})();
