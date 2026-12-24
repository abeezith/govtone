'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/actions.js');
const Tools = require('../src/agent-tools.js');
const Agent = require('../src/agent.js');
const Providers = require('../src/providers.js');
const Samples = require('../src/samples.js');
const { DEFAULTS } = require('../src/settings.js');

const NOW = new Date(2026, 11, 28, 9, 30); // Monday 28 December 2026, 09:30
const HOL = { '2026-12-25': 'Christmas' };
const LIST = [
  '[ ] Ravi: Send the volunteer list (due Fri 18 Dec) · Camp review, 14 Dec',
  '[ ] Meena: Book the van (due next week) · Camp review, 14 Dec',
  '[x] Ravi: Share the budget (due 16 Dec) · Camp review, 14 Dec',
  '[ ] Farah: Print forms (due 4 Jan) · Camp review, 14 Dec',
  '[ ] You: Check the generator · Camp review, 14 Dec'
].join('\n');
const ctx = (over = {}) => {
  const saved = [];
  return { items: A.parse(LIST, NOW).items, holidays: HOL, now: NOW, minScore: 85, saved, confirmReminder: async (r) => { saved.push(r); return true; }, ...over };
};
const NUDGE = 'Hello Ravi,\n\nCould you please share the volunteer list for the camp by Wednesday? It helps us confirm the rooms.\n\nThank you,';

// ---------- reading the list ----------
test('reads the Action items tab format, with relative dates counted from the meeting', () => {
  const { items, unread } = A.parse(LIST, NOW);
  assert.deepEqual(items.map((i) => [i.id, i.owner, i.due_date, i.done]), [
    ['A1', 'Ravi', '2026-12-18', false], ['A2', 'Meena', '2026-12-21', false], ['A3', 'Ravi', '2026-12-16', true],
    ['A4', 'Farah', '2027-01-04', false], ['A5', 'You', null, false]]);
  assert.equal(items[0].task, 'Send the volunteer list');
  assert.equal(items[0].meeting, 'Camp review, 14 Dec');
  assert.deepEqual(unread, []);
});

test('reads the one-meeting format; brackets that are not a date stay in the task', () => {
  const { items } = A.parse('Data meeting (Tue 15 Dec, 11:00)\n[ ] Arjun: Fix the sheet (Friday)\n[ ] Arjun: Send the dictionary (HMIS)', NOW);
  assert.equal(items[0].due_date, '2026-12-18');
  assert.equal(items[1].task, 'Send the dictionary (HMIS)');
  assert.equal(items[1].due_date, null);
});

test('uses the meeting date, not a date inside the title, and last year for a December meeting read in January', () => {
  assert.equal(A.iso(A.meetingDate('Review of 10 Nov data, 14 Dec', NOW)), '2026-12-14');
  assert.equal(A.iso(A.meetingDate('Camp review, 30 Dec', A.day(2027, 0, 4))), '2026-12-30');
});

test('shows lines it could not read instead of dropping them', () => {
  assert.deepEqual(A.parse('- Ravi to send list\n[ ] Meena: Book the van\nstray note', NOW).unread, ['stray note']);
  assert.deepEqual(A.parse('one\ntwo', NOW).unread, ['one', 'two']);
});

// ---------- date maths, worked out by hand ----------
test('counts working days late, skipping Sundays and holidays (Monday to Saturday week)', () => {
  const late = (due, today, h = HOL) => A.workingDaysLate(A.fromISO(due), A.fromISO(today), h);
  // 18 Dec (Fri) to 28 Dec (Mon): 19, 21, 22, 23, 24, 26 and 28 count; 25 is Christmas; 20 and 27 are Sundays.
  assert.deepEqual(late('2026-12-18', '2026-12-28'), { working_days_late: 7, calendar_days_late: 10, sundays_skipped: 2, holidays_skipped: ['2026-12-25 Christmas'] });
  assert.equal(late('2026-12-18', '2026-12-21').working_days_late, 2);
  assert.equal(late('2026-12-28', '2026-12-28').working_days_late, 0);
  assert.equal(late('2027-01-25', '2027-01-27', {}).working_days_late, 1); // 26 January is Republic Day
});

test('days off can be typed as plain names: Christmas, Saturday, Sunday', () => {
  const { map, errors } = A.parseHolidays('Christmas, Saturday, Sunday');
  assert.deepEqual(errors, []);
  // 18 Dec (Fri) to 28 Dec (Mon): 21, 22, 23, 24 and 28 count; 19 and 26 are Saturdays.
  const r = A.workingDaysLate(A.fromISO('2026-12-18'), A.fromISO('2026-12-28'), map);
  assert.equal(r.working_days_late, 5);
  assert.deepEqual(r.holidays_skipped, ['2026-12-19 Saturday', '2026-12-25 Christmas', '2026-12-26 Saturday']);
  assert.equal(A.iso(A.nextWorkingDay(A.fromISO('2026-12-24'), map)), '2026-12-28');
  assert.equal(A.iso(A.nextWorkingDay(A.fromISO('2026-12-24'), {})), '2026-12-26');
  assert.equal(A.parseHolidays('Monday, Tuesday, Wednesday, Thursday, Friday, Saturday').errors.length, 1);
});

test('rejects dates that do not exist and holiday lines it cannot read', () => {
  assert.equal(A.fromISO('2026-02-30'), null);
  assert.deepEqual(A.parseHolidays('2026-12-25 Christmas\n25 Dec'), { map: { '2026-12-25': 'Christmas' }, errors: ['25 Dec'] });
});

// ---------- tools ----------
test('find_open_actions filters by status and owner', async () => {
  const ids = async (args) => (await Tools.run('find_open_actions', args, ctx())).result.items.map((i) => i.id);
  assert.deepEqual(await ids({ status: 'overdue' }), ['A1', 'A2']);
  assert.deepEqual(await ids({ status: 'open' }), ['A1', 'A2', 'A4', 'A5']);
  assert.deepEqual(await ids({ status: 'all', owner: 'ravi' }), ['A1', 'A3']);
});

test('count_working_days_late works on several items and admits when there is no date', async () => {
  const { ok, result } = await Tools.run('count_working_days_late', { action_ids: ['A1', 'A2', 'A5'] }, ctx());
  assert.ok(ok);
  assert.deepEqual(result.results.map((r) => r.working_days_late), [7, 5, null]);
  assert.match(result.results[2].note, /No due date/);
});

test('check_nudge_tone passes a polite draft and fails a rude one with fixes', async () => {
  const good = await Tools.run('check_nudge_tone', { draft: NUDGE, reader: 'team' }, ctx());
  assert.equal(good.result.pass, true);
  const bad = await Tools.run('check_nudge_tone', { draft: 'Hi, you must send the useless list ASAP. Why haven\'t you done it?', reader: 'official' }, ctx());
  assert.equal(bad.result.pass, false);
  assert.ok(bad.result.problems.some((p) => p.found === 'useless') && bad.result.problems.every((p) => p.fix));
});

test('set_reminder saves a working-day reminder', async () => {
  const c = ctx();
  const r = await Tools.run('set_reminder', { action_id: 'A1', date: '2026-12-29', time: '10:00', note: 'Call Ravi' }, c);
  assert.ok(r.ok);
  assert.equal(c.saved[0].when, new Date(2026, 11, 29, 10, 0).getTime());
});

test('every tool error says how to fix the call', async () => {
  const err = async (name, args) => { const r = await Tools.run(name, args, ctx()); assert.equal(r.ok, false); return r.result.error; };
  assert.match(await err('find_open_actions', { status: 'late' }), /one of open, overdue, done, all/);
  assert.match(await err('find_open_actions', { status: 'open', owner: 'Rahul' }), /Owners in this list: Ravi, Meena, Farah, You/);
  assert.match(await err('count_working_days_late', { action_ids: ['A9'] }), /Valid ids are A1, A2/);
  assert.match(await err('count_working_days_late', {}), /action_ids is missing/);
  assert.match(await err('check_nudge_tone', { draft: 'Send it', reader: 'team' }), /full message/);
  const rem = (o) => err('set_reminder', { action_id: 'A1', date: '2026-12-29', time: '10:00', note: 'x', ...o });
  assert.match(await rem({ date: '2027-01-03' }), /Sunday.*next working day is 2027-01-04/);
  assert.match(await rem({ date: '2026-12-28', time: '09:00' }), /already passed.*2026-12-29/);
  assert.match(await rem({ date: 'tomorrow' }), /YYYY-MM-DD/);
  assert.match(await rem({ time: '10am' }), /24-hour/);
  assert.match(await rem({ action_id: 'A3' }), /already done/);
  assert.match(await rem({ date: '2027-01-26' }), /Republic Day/);
  assert.match(await err('check_nudge_tone', { draft: 'Sunita ji, kripya attendance sheet jaldi bhej dijiye, kaam ruka hai.', reader: 'team' }), /not in English/);
  assert.match(await err('send_email', {}), /Available tools: find_open_actions/);
});

test('a reminder the user declines is not set, and the model is told', async () => {
  const r = await Tools.run('set_reminder', { action_id: 'A1', date: '2026-12-29', time: '10:00', note: 'Call Ravi' }, ctx({ confirmReminder: async () => false }));
  assert.equal(r.result.set, false);
  assert.match(r.result.reason, /declined/);
});

// ---------- the loop ----------
// A fake model that replies in order and keeps a copy of the history it was sent.
function fakeModel(replies, from = Providers.claudeTools) {
  const sent = [];
  const ask = async (req) => {
    sent.push(structuredClone(req.history));
    const r = replies.shift();
    if (r instanceof Error) throw r;
    const calls = (r.calls || []).map((c, i) => ({ id: `t${sent.length}${i}`, ...c }));
    return { turn: { role: 'assistant', content: [{ type: 'mark', n: sent.length }] }, text: r.text || '', thinking: '', calls, usage: { input: 10, output: 5 }, model: req.model, latencyMs: 1 };
  };
  ask.userTurn = from.userTurn;
  ask.resultsTurn = from.resultsTurn;
  return { ask, sent };
}
const run = (m, over = {}) => Agent.run({ question: "What's overdue?", actionsText: LIST, holidaysText: '2026-12-25 Christmas', settings: { ...DEFAULTS, claudeKey: 'k', geminiKey: 'g' }, now: NOW, confirmReminder: async () => true, providers: { claudeTools: m.ask, geminiTools: m.ask }, ...over });

test('each query carries all past turns, and a tool error goes back to the model', async () => {
  const m = fakeModel([
    { text: 'I will look for overdue items.', calls: [{ name: 'find_open_actions', args: { status: 'late' } }] },
    { calls: [{ name: 'find_open_actions', args: { status: 'overdue' } }] },
    { calls: [{ name: 'count_working_days_late', args: { action_ids: ['A1', 'A2'] } }] },
    { text: 'Nudge Ravi first: 7 working days late.' }
  ]);
  const r = await run(m);
  assert.deepEqual(m.sent.map((h) => h.length), [1, 3, 5, 7]);
  for (let i = 1; i < m.sent.length; i++) assert.deepEqual(m.sent[i].slice(0, m.sent[i - 1].length), m.sent[i - 1]); // append-only
  assert.equal(m.sent[1][2].content[0].is_error, true);
  assert.equal(m.sent[1][2].content[0].tool_use_id, 't10');
  assert.match(r.answer, /7 working days/);
  const log = Agent.toLog(r, NOW);
  assert.match(log, /Tools used: find_open_actions ×2, count_working_days_late ×1/);
  assert.match(log, /Tool result \(error\)/);
  assert.match(log, /## Query 4/);
});

test('phone numbers and emails never reach the model or the log', async () => {
  const m = fakeModel([
    { calls: [{ name: 'find_open_actions', args: { status: 'open' } }] },
    { calls: [{ name: 'set_reminder', args: { action_id: 'A1', date: '2026-12-29', time: '10:00', note: 'Call PII_1' } }] },
    { text: 'Call PII_1.' }]);
  const saved = [];
  const r = await run(m, { actionsText: '[ ] Ravi: Call 98765 43210 or ravi@example.org (due 18 Dec) · Review, 14 Dec', confirmReminder: async (x) => { saved.push(x); return true; } });
  assert.doesNotMatch(JSON.stringify(m.sent) + Agent.toLog(r, NOW), /43210|example\.org/);
  assert.equal(r.answer, 'Call 98765 43210.');
  assert.equal(saved[0].note, 'Call 98765 43210');
});

test('stops after 8 queries, and refuses an empty list or local-only mode', async () => {
  const loop = fakeModel(Array.from({ length: 20 }, () => ({ calls: [{ name: 'find_open_actions', args: { status: 'open' } }] })));
  await assert.rejects(run(loop), /Stopped after 8 queries/);
  assert.equal(loop.sent.length, 8);
  await assert.rejects(run(fakeModel([]), { actionsText: 'nothing here' }), /No action items found/);
  await assert.rejects(run(fakeModel([]), { settings: { ...DEFAULTS, primaryModel: 'local' } }), /needs a model/);
});

// ---------- wire format ----------
async function withFetch(reply, fn) {
  const real = globalThis.fetch;
  let body;
  globalThis.fetch = async (url, o) => { body = JSON.parse(o.body); return new Response(JSON.stringify(reply)); };
  try { return { out: await fn(), body }; } finally { globalThis.fetch = real; }
}

test('Claude: sends the tools and history, reads tool calls, keeps the reply unchanged', async () => {
  const content = [{ type: 'thinking', thinking: 'Look first.', signature: 's' }, { type: 'tool_use', id: 'x', name: 'find_open_actions', input: { status: 'open' } }];
  const { out, body } = await withFetch({ content, stop_reason: 'tool_use', model: 'm', usage: { input_tokens: 1, output_tokens: 2 } },
    () => Providers.claudeTools({ key: 'k', model: 'claude-haiku-5-5', system: 's', tools: Tools.TOOLS, history: [Providers.claudeTools.userTurn('q')] }));
  assert.equal(body.tools.length, 4);
  assert.equal(body.fallbacks, undefined);
  assert.deepEqual(out.turn, { role: 'assistant', content });
  assert.deepEqual(out.calls, [{ id: 'x', name: 'find_open_actions', args: { status: 'open' } }]);
  assert.equal(out.thinking, 'Look first.');
});

test('Gemini: keeps thought signatures, matches results by id, sends enum and description', async () => {
  const parts = [{ functionCall: { id: 'g1', name: 'find_open_actions', args: { status: 'open' } }, thoughtSignature: 'sig' }];
  const { out, body } = await withFetch({ candidates: [{ content: { parts }, finishReason: 'STOP' }], usageMetadata: {} },
    () => Providers.geminiTools({ key: 'k', model: 'gemini-flash-latest', system: 's', tools: Tools.TOOLS, history: [Providers.geminiTools.userTurn('q')] }));
  const p = body.tools[0].functionDeclarations[0].parameters;
  assert.deepEqual(p.properties.status.enum, ['open', 'overdue', 'done', 'all']);
  assert.ok(p.properties.status.description);
  assert.deepEqual(out.turn.parts, parts);
  assert.deepEqual(Providers.geminiTools.resultsTurn([{ id: 'g1', name: 'n', ok: true, result: { a: 1 } }]).parts[0], { functionResponse: { id: 'g1', name: 'n', response: { result: { a: 1 } } } });
});

test('Gemini: a per-minute limit is worth waiting for, a used-up daily limit is not', async () => {
  const hit = async (quotaId) => {
    const real = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'quota', details: [{ violations: [{ quotaId }] }, { retryDelay: '7s' }] } }), { status: 429 });
    try { await Providers.geminiTools({ key: 'k', model: 'm', system: '', tools: [], history: [] }); } catch (e) { return e; } finally { globalThis.fetch = real; }
  };
  const minute = await hit('GenerateRequestsPerMinutePerProjectPerModel-FreeTier');
  assert.equal(minute.transient, true);
  assert.equal(minute.retryAfterMs, 8000);
  const daily = await hit('GenerateRequestsPerDayPerProjectPerModel-FreeTier');
  assert.equal(daily.transient, false);
  assert.match(daily.message, /daily limit/);
});

test('a rate limit mid-run is waited out and the run finishes with nothing lost', async () => {
  const limit = new Providers.ProviderError('Gemini rate limit reached.', { status: 429 });
  limit.retryAfterMs = 5;
  const m = fakeModel([{ calls: [{ name: 'find_open_actions', args: { status: 'overdue' } }] }, limit, { text: 'Done.' }], Providers.geminiTools);
  const r = await run(m, { settings: { ...DEFAULTS, primaryModel: 'gemini', geminiKey: 'g' } });
  assert.equal(r.answer, 'Done.');
  assert.deepEqual(m.sent[1], m.sent[2]); // the same query, sent again
});

test('the made-up samples give the answers worked out by hand', async () => {
  // Today is Monday 28 December, no extra holidays; Sundays 20 and 27 and Christmas skipped.
  const want = {
    camp: { A1: 6, A2: 3, A4: 1 }, // due Sat 19, Wed 23, Sat 26
    official: { A1: 8, A2: 3 }, // meeting Wed 16: "tomorrow" = Thu 17, "next week" = Wed 23
    hinglish: { A1: 5, A2: 2, A3: 2 } // due Mon 21, Fri 25, Thu 24
  };
  for (const s of Samples.SAMPLES) {
    const { items, unread } = A.parse(Samples.text(s, NOW), NOW);
    assert.deepEqual(unread, [], s.id);
    const c = ctx({ items, holidays: {} });
    const late = (await Tools.run('find_open_actions', { status: 'overdue' }, c)).result.items.map((i) => i.id);
    const { results } = (await Tools.run('count_working_days_late', { action_ids: late }, c)).result;
    assert.deepEqual(Object.fromEntries(results.map((r) => [r.id, r.working_days_late])), want[s.id], s.id);
  }
});
