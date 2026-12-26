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
async function withServer(answers, fn) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, o) => {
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

test('the approval card points out numbers and dates the user never gave', () => {
  const { notFromUser } = require('../src/agent-tools.js');
  const q = 'We expect 87% cured, and we review it on 30 June 2027.';
  assert.deepEqual(notFromUser({ expected_value: 87, review_date: '2027-06-30', state: 'Kerala' }, q), []);
  assert.deepEqual(notFromUser({ expected_value: 88.5, review_date: '2027-07-31' }, q), ['expected_value', 'review_date']);
});

test('the tone check flags harsh instructions to officials and passes polite ones', () => {
  const { toneNotes } = require('../src/agent-tools.js');
  assert.match(toneNotes(['You must do this immediately.']).join(' '), /You must/);
  assert.match(toneNotes(['Ensure immediate referral of high-risk patients.']).join(' '), /read as orders/);
  assert.deepEqual(toneNotes(['Please refer anyone with a warning sign immediately.']), []);
  assert.deepEqual(toneNotes(['Please check every new patient for high risk on the first day.']), []);
});
