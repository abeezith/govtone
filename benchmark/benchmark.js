/* global GovToneSettings, GovToneEngine, GovToneBench */
'use strict';
const $ = (id) => document.getElementById(id);
let rows = [];
let controller = null;
let meta = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isGemini = (m) => /^gemini/.test(m);

function cell(tr, text, cls) { const td = document.createElement('td'); td.textContent = text; if (cls) td.className = cls; tr.append(td); }

function addRow(r) {
  const tr = document.createElement('tr');
  cell(tr, r.case); cell(tr, r.model); cell(tr, String(r.run));
  cell(tr, r.success ? 'Pass' : 'Fail', r.success ? 'ok' : 'bad');
  cell(tr, r.latencyMs ? `${(r.latencyMs / 1000).toFixed(1)} s` : '-');
  cell(tr, r.localScore == null ? '-' : `${r.localScore} / ${r.modelScore}`);
  cell(tr, r.reasons || '');
  $('rows').tBodies[0].append(tr);
}

function prices() {
  const n = (id) => ($(id).value === '' ? null : Number($(id).value));
  return { [$('modelA').value.trim()]: { input: n('aIn'), output: n('aOut') }, [$('modelB').value.trim()]: { input: n('bIn'), output: n('bOut') } };
}

function renderSummary() {
  const s = GovToneBench.summarise(rows, prices());
  const md = GovToneBench.toMarkdown(s, rows, meta);
  const pre = document.createElement('pre');
  pre.textContent = md;
  $('summary').replaceChildren(pre);
  return md;
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
}

$('run').addEventListener('click', async () => {
  const base = await GovToneSettings.load();
  const models = [$('modelA').value.trim(), $('modelB').value.trim()].filter(Boolean);
  const runs = Math.max(1, Number($('runs').value) || 3);
  const cases = await (await fetch(chrome.runtime.getURL('benchmark/cases.json'))).json();
  rows = [];
  $('rows').tBodies[0].replaceChildren();
  meta = { date: new Date().toISOString().slice(0, 16).replace('T', ' '), cases: cases.length, runs, version: chrome.runtime.getManifest().version };
  controller = new AbortController();
  $('run').disabled = true; $('stop').disabled = false;
  const total = models.length * runs * cases.length;
  let done = 0;
  try {
    // Alternate the models on each email (Haiku, Gemini, Haiku, ...) so the free Gemini tier gets a rest
    // between its calls and both models see the same conditions at the same time.
    for (let n = 1; n <= runs; n++) {
      for (const c of cases) {
        for (const model of models) {
          if (controller.signal.aborted) throw new Error('Stopped.');
          $('status').textContent = `${model} · run ${n} · ${c.id}`;
          const settings = { ...base, primaryModel: isGemini(model) ? 'gemini' : model, geminiModel: isGemini(model) ? model : base.geminiModel, fallback: false, piiMode: 'mask', outputLanguage: 'same' };
          let result;
          try {
            result = await GovToneEngine.rewrite({ text: c.text, reader: c.reader, length: c.length, settings, fallback: false, signal: controller.signal });
          } catch (e) {
            result = { mode: 'local', attempts: [], error: e.message };
          }
          const r = GovToneBench.evaluate(c, result, settings, { model, n });
          rows.push(r);
          addRow(r);
          $('progress').value = ++done / total;
          if (isGemini(model) && r.calls) await sleep(Number($('pause').value) || 0);
        }
      }
    }
    $('status').textContent = `Done: ${rows.length} runs.`;
  } catch (e) {
    $('status').textContent = e.message;
  } finally {
    $('run').disabled = false; $('stop').disabled = true;
    if (rows.length) {
      const md = renderSummary();
      $('md').disabled = false; $('csv').disabled = false;
      await chrome.storage.local.set({ lastBenchmark: { meta, rows, md } });
    }
  }
});

$('stop').addEventListener('click', () => controller && controller.abort());
$('md').addEventListener('click', () => download('RESULTS.md', renderSummary(), 'text/markdown'));
$('csv').addEventListener('click', () => download('benchmark-runs.csv', GovToneBench.toCSV(rows), 'text/csv'));

(async () => {
  const s = await GovToneSettings.load();
  $('modelB').value = s.geminiModel;
  const { lastBenchmark } = await chrome.storage.local.get('lastBenchmark');
  if (lastBenchmark) { rows = lastBenchmark.rows; meta = lastBenchmark.meta; rows.forEach(addRow); renderSummary(); $('md').disabled = false; $('csv').disabled = false; }
})();
