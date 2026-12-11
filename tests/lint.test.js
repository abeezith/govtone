'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { lint } = require('../src/lint.js');
const { buildRequest } = require('../src/prompt.js');
const golden = require('./golden.json');

const LONG = Array(30).fill('The programme reached more mothers this quarter than last year in every block.').join(' ');

for (const c of golden) {
  test(`golden: ${c.id}`, () => {
    const text = c.text.replace('__LONG__', LONG);
    const { issues } = lint(text, { reader: c.reader, length: c.length });
    const rules = new Set(issues.map((i) => i.rule));
    for (const r of c.expect) assert.ok(rules.has(r), `expected rule "${r}"; got ${[...rules].join(', ') || 'none'}`);
    for (const r of c.expectNot) assert.ok(!rules.has(r), `did not expect "${r}": ${JSON.stringify(issues.filter((i) => i.rule === r))}`);
  });
}

test('empty text gives no issues and full score', () => {
  const r = lint('', {});
  assert.strictEqual(r.issues.length, 0);
  assert.strictEqual(r.score, 100);
});

test('unknown reader and length fall back to defaults', () => {
  const r = lint('hello', { reader: 'x', length: 'y' });
  assert.strictEqual(r.stats.reader, 'official');
  assert.strictEqual(r.stats.length, 'short');
});

test('buildRequest keeps the draft and sets the word limit', () => {
  const body = buildRequest({ text: 'Dear Sir, test.', reader: 'donor', length: 'medium', issues: [], model: 'claude-opus-5-5' });
  assert.strictEqual(body.model, 'claude-opus-5-5');
  assert.match(body.messages[0].content, /<draft>\nDear Sir, test\.\n<\/draft>/);
  assert.match(body.messages[0].content, /under 200 words/);
  assert.ok(!('temperature' in body));
});

test('manifest is valid JSON and lists existing files', () => {
  const fs = require('node:fs');
  const root = path.join(__dirname, '..');
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  const files = [m.background.service_worker, m.side_panel.default_path, m.options_page,
    ...Object.values(m.icons), ...m.content_scripts.flatMap((c) => c.js)];
  for (const f of files) assert.ok(fs.existsSync(path.join(root, f)), `missing ${f}`);
});
