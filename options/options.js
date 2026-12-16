/* global GovToneSettings, GovToneMetrics */
'use strict';
const $ = (id) => document.getElementById(id);
const FIELDS = ['primaryModel', 'geminiModel', 'outputLanguage', 'piiMode', 'minWords', 'maxWords', 'scoreThreshold', 'lengthTolerance'];
const NUMBERS = new Set(['minWords', 'maxWords', 'scoreThreshold', 'lengthTolerance']);

async function show() {
  const s = await GovToneSettings.load();
  for (const f of FIELDS) $(f).value = s[f];
  $('fallback').checked = !!s.fallback;
  if (s.claudeKey) $('apiKey').placeholder = 'Saved (hidden). Paste a new key to replace it.';
  if (s.geminiKey) $('geminiKey').placeholder = 'Saved (hidden). Paste a new key to replace it.';
  const { [GovToneMetrics.KEY]: log = [] } = await chrome.storage.local.get(GovToneMetrics.KEY);
  const m = GovToneMetrics.summarise(log);
  $('metrics').textContent = m
    ? `${m.runs} rewrites · ${m.usable}% usable · ${m.firstTryValidJson}% valid JSON first time · ${m.retried}% needed a retry · ${m.fallback}% switched model · median ${m.medianLatencyS.toFixed(1)} s`
    : 'No rewrites yet.';
}

$('save').addEventListener('click', async () => {
  const patch = { fallback: $('fallback').checked };
  for (const f of FIELDS) patch[f] = NUMBERS.has(f) ? Number($(f).value) : $(f).value.trim();
  if (patch.scoreThreshold < 0 || patch.scoreThreshold > 100) { $('status').textContent = 'Tone score must be from 0 to 100.'; return; }
  if (patch.minWords >= patch.maxWords) { $('status').textContent = 'Minimum words must be less than maximum.'; return; }
  const ck = $('apiKey').value.trim();
  const gk = $('geminiKey').value.trim();
  if (ck) { if (!ck.startsWith('sk-ant-')) { $('status').textContent = 'That does not look like a Claude API key.'; return; } patch.apiKey = ck; }
  if (gk) patch.geminiKey = gk;
  await chrome.storage.local.set(patch);
  $('apiKey').value = ''; $('geminiKey').value = '';
  $('status').textContent = 'Saved.';
  show();
});

$('clear').addEventListener('click', async () => {
  await chrome.storage.local.remove(['apiKey', 'geminiKey']);
  $('apiKey').placeholder = 'sk-ant-...'; $('geminiKey').placeholder = 'AIza...';
  $('status').textContent = 'Keys removed.';
});

$('clear-metrics').addEventListener('click', async () => { await chrome.storage.local.remove(GovToneMetrics.KEY); show(); });

show();
