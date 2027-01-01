'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Mcp = require('../src/mcp-client.js');
const Agent = require('../src/agent.js');
const Schema = require('../src/schema.js');
const { DEFAULTS } = require('../src/settings.js');

const TOOLS = [
  { name: 'assess', title: 'Assess', description: 'Reads', inputSchema: { type: 'object', properties: { state: { type: 'string' }, note: { anyOf: [{ type: 'string' }, { type: 'null' }] } }, required: ['state'], additionalProperties: false }, annotations: { readOnlyHint: true } },
  { name: 'log', title: 'Log', description: 'Writes', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: false } },
  { name: 'unmarked', description: 'Says nothing about itself', inputSchema: { type: 'object' } },
  { name: 'page', description: 'Opens a page', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } }
];

/** A pretend MCP server. answers[tool] is a list of results or errors, used in order. */
async function withServer(answers, fn, access) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, o) => {
    if (String(url).endsWith('/access')) return access ? Response.json({ access }) : new Response('Not Found', { status: 404 });
    const m = JSON.parse(o.body);
    if (m.method === 'initialize') return Response.json({ jsonrpc: '2.0', id: m.id, result: { serverInfo: { name: 'tb-review' }, instructions: 'Assess first.' } });
    if (m.method === 'tools/list') return Response.json({ jsonrpc: '2.0', id: m.id, result: { tools: TOOLS } });
    calls.push(m.params);
    const a = answers[m.params.name].shift();
    if (a instanceof Error) throw a;
    return Response.json({ jsonrpc: '2.0', id: m.id, result: a });
  };
  try { return await fn(await Mcp.connect({ key: 'k', wait: 0 }), calls); } finally { globalThis.fetch = real; }
}
const data = (d) => ({ content: [{ type: 'text', text: 'x' }], structuredContent: d });
const down = () => new TypeError('Failed to fetch');

test('only tools the server marks as read only skip approval', () => withServer({}, (s) => {
  assert.deepEqual(s.tools.map((t) => t.readOnly), [true, false, false, true]);
}));

test('the key type comes from the server and is written in the log; an older server leaves it out', async () => {
  for (const kind of ['lead', 'viewer']) await withServer({}, (s) => assert.equal(s.access, kind), kind);
  for (const kind of [undefined, 'admin']) await withServer({}, (s) => assert.equal(s.access, ''), kind);
  assert.match(Agent.toLog({ question: 'Q', events: [], access: 'viewer' }), /- Access key: viewer \(read only\)/);
  assert.doesNotMatch(Agent.toLog({ question: 'Q', events: [], access: '' }), /Access key/);
});

test('a failed read is tried again; a failed write is not', () => withServer({ assess: [down(), down(), data({ ok: 1 })], log: [down()] }, async (s, calls) => {
  assert.deepEqual(await s.call('assess', { state: 'Kerala' }), { ok: true, result: { ok: 1 } });
  assert.equal(calls.length, 3);
  const w = await s.call('log', {});
  assert.equal(calls.length, 4);
  assert.match(w.result.error, /not known whether the change was saved.*check before you try again/);
}));

test('the model gets the short text about a page, never its layout, and only our own pages open', () => withServer({
  page: ['http://127.0.0.1:8000/dashboard/abc', 'https://example.com/dashboard/abc'].map((u) => ({ content: [{ type: 'text', text: 'Page is open.' }], structuredContent: { $prefab: { version: '0.3' }, view: {} }, _meta: { open_url: u } }))
}, async (s) => {
  assert.deepEqual(await s.call('page', {}), { ok: true, result: { message: 'Page is open.' }, openUrl: 'http://127.0.0.1:8000/dashboard/abc' });
  assert.equal((await s.call('page', {})).openUrl, undefined);
}));

test('a wrong key and a stopped server say what to do', async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('{}', { status: 401 });
    await assert.rejects(Mcp.connect({ key: 'bad' }), /Copy it again/);
    globalThis.fetch = async () => { throw down(); };
    await assert.rejects(Mcp.connect({ key: 'k' }), /not running/);
  } finally { globalThis.fetch = real; }
});

test('tool schemas from the server work for Gemini', () => {
  const g = Schema.toGemini(TOOLS[0].inputSchema);
  assert.equal(g.properties.note.nullable, true);
  assert.equal('required' in Schema.toGemini({ type: 'object', properties: {}, required: [] }), false);
});

function model(replies) {
  const seen = [];
  const ask = async (req) => {
    seen.push({ ...req, history: structuredClone(req.history) });
    const r = replies.shift();
    return { turn: { role: 'assistant' }, text: r.text || '', thinking: '', calls: (r.calls || []).map((c, i) => ({ id: `c${i}`, args: {}, ...c })), usage: { input: 1, output: 1 }, model: req.model, latencyMs: 1 };
  };
  ask.userTurn = (t) => ({ role: 'user', content: t });
  ask.resultsTurn = (r) => ({ role: 'user', content: r });
  return { ask, seen };
}
const run = (server, m, over) => Agent.run({ question: 'Is it working?', actionsText: '', holidaysText: '', settings: { ...DEFAULTS, claudeKey: 'k' }, server, providers: { claudeTools: m.ask }, ...over });

test('the agent finds the tools by itself, asks before a change, and a declined change never reaches the server', () => withServer({ assess: [data({ verdict: 'Working' })] }, async (s, calls) => {
  const m = model([{ calls: [{ name: 'assess', args: { state: 'Kerala' } }] }, { calls: [{ name: 'log' }] }, { text: 'Not logged, as you declined.' }]);
  const asked = [];
  const r = await run(s, m, { confirmChange: async (t) => { asked.push(t.name); return false; } });
  assert.deepEqual(m.seen[0].tools.map((t) => t.name), ['assess', 'log', 'unmarked', 'page']); // no follow-up tools without action items
  assert.match(m.seen[0].system, /Assess first\./);
  assert.deepEqual(asked, ['log']);
  assert.deepEqual(calls.map((c) => c.name), ['assess']);
  assert.match(Agent.toLog(r), /User approval for `log`:\*\* declined/);
}));

test('an approved change runs once and the page opens', () => withServer({
  log: [data({ id: 'D1' })], page: [{ content: [{ type: 'text', text: 'Open.' }], _meta: { open_url: 'http://127.0.0.1:8000/dashboard/a' } }]
}, async (s, calls) => {
  const opened = [];
  const r = await run(s, model([{ calls: [{ name: 'log' }] }, { calls: [{ name: 'page' }] }, { text: 'Done.' }]), { confirmChange: async () => true, openPage: (u) => opened.push(u) });
  assert.deepEqual(calls.map((c) => c.name), ['log', 'page']);
  assert.deepEqual(opened, ['http://127.0.0.1:8000/dashboard/a']);
  assert.equal(r.answer, 'Done.');
}));

const QUESTION = 'Karnataka is my state. Refer anyone with a warning sign immediately. We expect 87% cured, and we review it on 30 June 2027.';
const said = (args, q = QUESTION) => Object.fromEntries(require('../src/agent-tools.js').compare(args, q).map((r) => [r.key, r]));

test('the approval card shows what the user said beside what the agent will save', () => {
  const r = said({ state: 'Karnataka', expected_value: 87, review_date: '2027-06-30', indicator: 'treatment_success', decision: 'Refer anyone with a warning sign immediately.' });
  assert.deepEqual(Object.values(r).filter((x) => x.warn || x.added.length), []);
  assert.match(r.expected_value.said, /87% cured/);
  assert.equal(r.review_date.said, '30 June 2027');
  for (const d of ['June 30, 2027', '30/06/2027', '30th June 2027', '2027-06-30']) assert.equal(said({ review_date: '2027-06-30' }, `Review on ${d}.`).review_date.warn, '', d);
});

test('the approval card flags a wrong month, a borrowed number, another state and changed words', () => {
  const r = said({ state: 'Kerala', expected_value: 88.5, review_date: '2027-07-30', decision: 'Do not refer anyone with a warning sign.' });
  assert.match(r.state.warn, /did not name/);
  assert.match(r.expected_value.warn, /never gave/);
  assert.match(r.review_date.warn, /not a date you gave/);
  assert.match(r.decision.warn, /You did not/);
  assert.match(said({ expected_value: 30 }).expected_value.warn, /never gave/); // the 30 belongs to 30 June
  const more = said({ decision: 'Refer anyone with a warning sign within 24 hours by ambulance.' }).decision;
  assert.deepEqual(more.added, ['within', 'hours', 'ambulance', '24']);
  const assessed = [{ type: 'tool', ok: true, name: 'assess_state', args: {}, result: { died: 6.7, peers: 3.8 } }];
  const [fact, wrong] = ['Deaths are 6.7%, against 3.8% elsewhere.', 'Deaths are 9%, against 3.8% elsewhere.'].map((concern) => require('../src/agent-tools.js').compare({ concern }, QUESTION, assessed)[0]);
  assert.ok(fact.note && !fact.warn && !wrong.note && wrong.added.includes('9'));
});

test('the approval card shows the decision behind an id, and what the challenge found', () => {
  const { background } = require('../src/agent-tools.js');
  const args = { state: 'Karnataka', indicator: 'treatment_success', expected_value: 87, review_date: '2027-06-30' };
  const events = [
    { type: 'tool', ok: true, name: 'list_decisions', args: {}, result: { decisions: [{ id: 'D1', state: 'Goa', decision: 'Train staff.' }] } },
    { type: 'tool', ok: true, name: 'challenge_decision', args, result: { challenges: ['Too early.'] } }
  ];
  assert.equal(background('delete_decision', { decision_id: 'd1' }, events).about, 'D1: Goa. Train staff.');
  assert.match(background('delete_decision', { decision_id: 'D7' }, events).about, /no such decision/);
  assert.deepEqual(background('log_decision', args, events).challenge, ['Too early.']);
  assert.match(background('log_decision', { ...args, expected_value: 90 }, events).challenge[0], /did not test/);
});

test('before an id is approved, the decision is read from the server even if the agent never did', async () => {
  const { runRemote } = require('../src/agent-tools.js');
  const calls = [];
  const server = {
    tools: [{ name: 'list_decisions', readOnly: true }, { name: 'delete_decision', readOnly: false, input_schema: { type: 'object', properties: { decision_id: { type: 'string' } } } }],
    call: async (name) => { calls.push(name); return { ok: true, result: name === 'list_decisions' ? { decisions: [{ id: 'D1', state: 'Goa', decision: 'Train staff.' }] } : { deleted: { id: 'D1' } } }; }
  };
  let shown;
  await runRemote(server, 'delete_decision', { decision_id: 'D1' }, { question: 'Delete D1', events: [], confirmChange: async (t, a, c) => { shown = c; return false; }, onApproval: () => {} });
  assert.equal(shown.about, 'D1: Goa. Train staff.');
  assert.deepEqual(calls, ['list_decisions']);
});

test('a figure from a study is still marked when the agent puts it in an instruction', () => {
  const { compare } = require('../src/agent-tools.js');
  const events = [{ type: 'tool', ok: true, name: 'search_studies', args: {}, result: { studies: [{ abstract: 'outcomes within the first 7 days' }] } }];
  assert.ok(compare({ early_sign: 'Share of referred patients seen within 7 days' }, QUESTION, events)[0].added.includes('7'));
});

test('a quoted study title with a changed word is caught', () => {
  const { wrongTitles } = require('../src/agent-tools.js');
  const events = [{ type: 'tool', ok: true, name: 'search_studies', args: {}, result: { studies: [{ title: 'Identifying High-Risk Tuberculosis Cases: Implementation of a Programmatic Screening Tool in Bengaluru.' }] } }];
  const say = (t) => wrongTitles(`See "${t}" first.`, QUESTION, events);
  assert.deepEqual(say('Identifying High-Risk Tuberculosis Cases: Implementation of a Programmatic Screening Tool in Bengaluru'), []);
  assert.equal(say('Identifying High-Form Tuberculosis Cases: Implementation of a Programmatic Screening Tool in Bengaluru').length, 1);
});

test('what a run changed is read from the tool results, not from the answer', () => {
  const { changes, background } = require('../src/agent-tools.js');
  const tool = (name, ok, result) => [{ type: 'approval', name, approved: true }, { type: 'tool', name, ok, args: {}, result }];
  const refused = tool('log_decision', false, { error: 'This decision is already in the log as D5. Nothing was saved. More.' });
  const list = { type: 'tool', name: 'list_decisions', ok: true, args: {}, result: { decisions: [{ id: 'D8', state: 'Karnataka', decision: 'Check.', memo: { status: 'draft' } }] } };
  assert.deepEqual(changes([...refused, list, ...tool('draft_memo', true, { decision_id: 'D8' })]).map((c) => c.text),
    ['Not saved: decision. This decision is already in the log as D5.', 'Saved: memo draft D8.']);
  assert.deepEqual(background('draft_memo', { decision_id: 'D8' }, [...refused, list]).cautions,
    ['D8 already has a memo draft. Approving replaces it.', 'Your decision is in the log as D5, but this memo is for D8.']);
  assert.match(changes([{ type: 'approval', name: 'log_decision', approved: true }])[0].text, /^Not known if saved/);
  assert.match(changes(tool('log_decision', false, { error: 'No answer. It is not known whether the change was saved.' }))[0].text, /^Not known/);
});

test('code checks every figure in the answer against the tool results', () => {
  const { checkNumbers } = require('../src/agent-tools.js');
  const events = [
    { type: 'tool', ok: true, name: 'assess', args: {}, result: { cured: 84.62, short: 8138, ranks: [19, 21], change: -2.9, review_date: '2027-06-30' } },
    { type: 'tool', ok: true, name: 'challenge_decision', args: { expected_value: 88.5 }, result: { challenges: ['Low goal: at 88.5%'] } }
  ];
  assert.deepEqual(checkNumbers('1. 84.6% are cured (85% rounded), 8,138 short, 19th of 21, change -2.9. See D1 and 2 steps by 30 June 2027. We expect 87%.', QUESTION, events).missing, []);
  assert.deepEqual(checkNumbers('95% are cured, 1921 more, and 88.5% is the goal.', QUESTION, events).missing, ['95', '1921', '88.5']);
  const approved = [...events, { type: 'approval', name: 'log', approved: true }, { type: 'tool', ok: true, name: 'log', args: { expected_value: 88.5 }, result: { expected_value: 88.5 } }];
  assert.deepEqual(checkNumbers('The goal is 88.5%.', QUESTION, approved).missing, []);
});

test('a figure the tools never returned is marked in the result and the log', () => withServer({ assess: [data({ cured: 84.6 })] }, async (s) => {
  const r = await run(s, model([{ calls: [{ name: 'assess', args: { state: 'Kerala' } }] }, { text: 'Cured: 84.6%, soon 95%.' }]));
  assert.deepEqual(r.numbers, { checked: 2, missing: ['95'] });
  assert.match(Agent.toLog(r), /Number check \(by code, not the model\):\*\* 1 of 2 figures/);
}));

test('the tone check flags harsh instructions to officials and passes polite ones', () => {
  const { toneNotes } = require('../src/agent-tools.js');
  assert.match(toneNotes(['You must do this immediately.']).join(' '), /You must/);
  assert.match(toneNotes(['Ensure immediate referral of high-risk patients.']).join(' '), /read as orders/);
  assert.deepEqual(toneNotes(['Please refer anyone with a warning sign immediately.']), []);
  assert.deepEqual(toneNotes(['Please check every new patient for high risk on the first day.']), []);
});

const HINDI = 'कर्नाटक के लिए दो निर्णय दर्ज करें: पहला, हर नए मरीज़ की पहले दिन जाँच, लक्ष्य 88% इलाज सफल, समीक्षा 30 सितंबर 2027. दूसरा, निजी डॉक्टरों से हर महीने बैठक, लक्ष्य ९०% मरीज़ खोजना, समीक्षा ३१ दिसंबर २०२७. दोनों के लिए ओडिशा से सीखें, ज़िम्मेदार राज्य टीबी अधिकारी.';
test('the approval card reads a request in Hindi, and still marks what the agent made up', () => {
  const r = said({ state: 'Karnataka', learn_from: 'Odisha', review_date: '2027-09-30', expected_value: 88, decision: 'हर नए मरीज़ की पहले दिन जाँच', owner_role: 'State TB Officer', likely_reason: 'जांच में देरी और फालो-अप की कमी' }, HINDI);
  for (const k of ['state', 'learn_from', 'review_date', 'expected_value', 'decision', 'owner_role']) assert.equal(r[k].warn, '', k);
  assert.equal(r.review_date.said, '30 सितंबर 2027');
  assert.match(r.owner_role.note, /cannot be compared/);
  assert.match(r.likely_reason.warn, /agent's words/);
  const second = said({ state: 'Kerala', review_date: '2027-12-31', expected_value: 90, learn_from: 'ओडिशा' }, HINDI);
  assert.match(second.state.warn, /did not name/);
  for (const k of ['review_date', 'expected_value', 'learn_from']) assert.equal(second[k].warn, '', k);
  assert.match(said({ review_date: '2027-10-30', expected_value: 95 }, HINDI).review_date.warn, /not a date you gave/);
});

test('a reason that only repeats the decision is marked', () => {
  assert.match(said({ decision: 'train all staff on early risk checks', likely_reason: 'Train all staff on early risk checks.' }, 'Log this: train all staff on early risk checks.').likely_reason.warn, /You gave no reason/);
});

test('studies and practices that no tool returned are marked', () => {
  const { unsourced } = require('../src/agent-tools.js');
  const used = (...names) => names.map((name) => ({ type: 'tool', ok: true, name, args: {}, result: {} }));
  const answer = 'Practice to test: training staff, tried in Odisha. Studies: Tuberculosis care and prevention in India.';
  assert.equal(unsourced(answer, used('assess_state')).length, 2);
  assert.equal(unsourced(answer, used('search_studies')).length, 1);
  assert.deepEqual(unsourced(answer, used('states_to_learn_from', 'search_studies')), []);
  assert.deepEqual(unsourced('I did not search for studies.', used('assess_state')), []);
  assert.equal(unsourced(answer, [{ type: 'tool', ok: false, name: 'search_studies', args: {}, result: { error: 'Down' } }]).length, 2);
});

test('an invented study is marked in the log, and so is a query that had to be sent again', () => withServer({}, async (s) => {
  const m = model([{ text: 'Studies: Private sector engagement in tuberculosis control.' }]);
  let first = true;
  const ask = Object.assign(async (req) => { if (first) { first = false; throw down(); } return m.ask(req); }, { userTurn: m.ask.userTurn, resultsTurn: m.ask.resultsTurn });
  const log = Agent.toLog(await run(s, { ask }));
  assert.match(log, /Source check:\*\* The answer speaks of studies/);
  assert.match(log, /sent again once/);
}));
