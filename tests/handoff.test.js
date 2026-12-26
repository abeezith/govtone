'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Handoff = require('../src/handoff.js');
const Actions = require('../src/actions.js');
const Lint = require('../src/lint.js');
const Engine = require('../src/engine.js');
const { DEFAULTS } = require('../src/settings.js');

const NOW = new Date(2027, 2, 2, 10);
const decision = (memo = {}, over = {}) => ({
  id: 'D1', state: 'Karnataka', date: '2026-12-27', status: 'open', concern: 'Deaths are 6.7%, against 3.8% in similar states.',
  likely_reason: 'High-risk patients are spotted late.', decision: 'Check every new patient for warning signs on the day of diagnosis.',
  owner_role: 'State TB Officer', review_date: '2027-06-30',
  memo: memo && { status: 'draft', instructions: ['Please check every new patient for warning signs on the day of diagnosis.'], early_sign: 'Share of referred patients whose arrival was confirmed', report_by: '2027-02-28', next: { action: 'approve', say: 'Edit and approve the memo.' }, ...memo },
  ...over
});
const SILENT = { status: 'sent', sent: '2027-01-02', replies: { asked: 31, replied: 10, confirmed: 8 }, next: { action: 'remind', say: 'Remind the 21 districts that have not replied.' } };

test('a decision becomes items the Follow-up agent can read, with owners and dates', () => {
  const { items, unread } = Actions.parse(Handoff.followUps([decision(SILENT)]).join('\n'), NOW);
  assert.deepStrictEqual(unread, []);
  assert.deepStrictEqual(items.map((i) => [i.owner, i.due_date, i.done]), [['You', null, false], ['District TB Officers', '2027-02-28', false], ['State TB Officer', '2027-06-30', false]]);
  assert.match(items[1].task, /10 of 31 have replied/);
  assert.strictEqual(items[0].meeting, 'Karnataka decision D1, 27 Dec');
});

test('a report nobody was asked for yet is not listed, and a complete one is done', () => {
  assert.ok(!Handoff.followUps([decision()]).some((l) => l.includes('District TB Officers')));
  const all = decision({ ...SILENT, replies: { asked: 31, replied: 31, confirmed: 31 }, next: { action: 'review', say: 'Check the result.' } });
  assert.match(Handoff.followUps([all])[0], /^\[x\] District TB Officers: /);
  assert.deepStrictEqual(Handoff.followUps([decision({}, { status: 'worked' })]), []);
});

test('adding from the log again replaces its own lines and keeps the pasted ones', () => {
  const pasted = '[ ] Ravi: Send the camp list (due Fri 18 Dec) · Camp review, 14 Dec';
  const once = Handoff.mergeItems(pasted, [decision()]);
  const twice = Handoff.mergeItems(once, [decision(SILENT)]);
  assert.ok(twice.startsWith(pasted));
  assert.strictEqual(twice.split('\n').length, 4);
  assert.ok(!twice.includes('Edit and approve'));
});

test('email drafts pass the tone check and use only what the log holds', () => {
  for (const [d, kind] of [[decision(), 'cover'], [decision(SILENT), 'reminder']]) {
    assert.strictEqual(Handoff.emailKind(d), kind);
    const text = Handoff.emailDraft(d);
    const r = Lint.lint(text, { reader: 'official', length: 'medium' });
    assert.ok(r.score >= 85, `${kind}: ${r.score} ${JSON.stringify(r.issues)}`);
    assert.ok(text.includes('28 Feb 2027') && text.includes('6.7%'));
  }
  assert.strictEqual(Handoff.emailKind(decision({ ...SILENT, next: { action: 'wait', say: '' } })), null);
  assert.strictEqual(Handoff.emailKind(decision(null)), null);
});

test('when NVC is asked for, a reply without it is sent back once', async () => {
  const text = Handoff.emailDraft(decision());
  const reply = (nvc) => ({ rewrite: text, changes: [], tone_score: 90, facts_kept: [], missing_inputs: [], nvc, nvc_reason: 'Asked for.' });
  const sent = [], queue = [reply(null), reply({ observation: 'a', feeling: 'b', need: 'c', request: 'd' })];
  const claude = async ({ messages }) => { sent.push(messages.map((m) => m.content).join('\n')); return { text: JSON.stringify(queue.shift()), usage: { input: 1, output: 1 } }; };
  const r = await Engine.rewrite({ text, reader: 'official', length: 'medium', nvc: true, settings: { ...DEFAULTS, primaryModel: 'claude-haiku-5-5', claudeKey: 'k' }, fallback: false, providers: { claude } });
  assert.strictEqual(r.mode, 'model');
  assert.ok(r.data.nvc);
  assert.match(sent[0], /asked for Nonviolent Communication/);
  assert.match(sent[1], /nvc is null/);
});

test('urgent referral of a patient is never softened, but other hurry still is', async () => {
  const lint = (t) => Lint.lint(t, { reader: 'official', length: 'medium' }).issues.filter((i) => i.rule === 'directive').length;
  assert.strictEqual(lint('Please refer anyone who has a warning sign immediately.'), 0);
  assert.strictEqual(lint('Please refer the patient. Send me the file immediately.'), 1);
  const text = Handoff.emailDraft(decision({ instructions: ['Please refer anyone who has a warning sign immediately.'] }));
  const reply = (rewrite) => ({ text: JSON.stringify({ rewrite, changes: [], tone_score: 90, facts_kept: [], missing_inputs: [], nvc: null, nvc_reason: 'n/a' }), usage: { input: 1, output: 1 } });
  const queue = [reply(text.replace(' immediately', ' when convenient')), reply(text)];
  const r = await Engine.rewrite({ text, reader: 'official', length: 'medium', settings: { ...DEFAULTS, primaryModel: 'claude-haiku-5-5', claudeKey: 'k' }, fallback: false, providers: { claude: async () => queue.shift() } });
  assert.strictEqual(r.attempts.length, 2);
  assert.match(r.attempts[0].errors.join(' '), /could delay care/);
  assert.match(r.data.rewrite, /immediately/);
});
