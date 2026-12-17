/* global GovToneSettings, GovToneMetrics */
'use strict';
// Keys and settings are saved separately: changing a setting never touches a saved key.
const $ = (id) => document.getElementById(id);
const FIELDS = ['primaryModel', 'geminiModel', 'outputLanguage', 'piiMode', 'minWords', 'maxWords', 'scoreThreshold', 'lengthTolerance'];
const NUMBERS = new Set(['minWords', 'maxWords', 'scoreThreshold', 'lengthTolerance']);
const mask = (k) => `${k.slice(0, 7)}…${k.slice(-4)}`;

function say(msg) { $('status').textContent = msg; }

function showKey(stateId, inputId, key) {
  const el = $(stateId);
  el.textContent = key ? `✓ Saved: ${mask(key)}` : 'Not set.';
  el.className = 'small ' + (key ? 'saved' : 'muted');
  $(inputId).value = '';
  $(inputId).placeholder = key ? 'Saved. Paste a new key only to replace it.' : (inputId === 'apiKey' ? 'sk-ant-...' : 'AIza...');
}

async function show() {
  const s = await GovToneSettings.load();
  for (const f of FIELDS) $(f).value = s[f];
  $('fallback').checked = !!s.fallback;
  $('devView').checked = s.devView !== false;
  showKey('claudeState', 'apiKey', s.claudeKey);
  showKey('geminiState', 'geminiKey', s.geminiKey);
  const { [GovToneMetrics.KEY]: log = [] } = await chrome.storage.local.get(GovToneMetrics.KEY);
  const m = GovToneMetrics.summarise(log);
  $('metrics').textContent = m
    ? `${m.runs} rewrites · ${m.usable}% usable · ${m.firstTryValidJson}% valid JSON first time · ${m.retried}% needed a retry · ${m.fallback}% switched model · median ${m.medianLatencyS.toFixed(1)} s`
    : 'No rewrites yet.';
}

async function saveSetting(f) {
  const v = f === 'fallback' || f === 'devView' ? $(f).checked : NUMBERS.has(f) ? Number($(f).value) : $(f).value.trim();
  if (f === 'scoreThreshold' && (v < 0 || v > 100)) return say('Tone score must be from 0 to 100.');
  if ((f === 'minWords' || f === 'maxWords') && Number($('minWords').value) >= Number($('maxWords').value)) return say('Minimum words must be less than maximum.');
  if (NUMBERS.has(f) && !Number.isFinite(v)) return say('Enter a number.');
  await chrome.storage.local.set({ [f]: v });
  say('Saved.');
}

for (const f of [...FIELDS, 'fallback', 'devView']) $(f).addEventListener('change', () => saveSetting(f));

async function saveKey(inputId, storeKey, check) {
  const k = $(inputId).value.trim();
  if (!k) return say('Paste a key first.');
  if (check && !check(k)) return say('That does not look like the right kind of key.');
  await chrome.storage.local.set({ [storeKey]: k });
  say('Key saved.');
  show();
}
$('saveClaude').addEventListener('click', () => saveKey('apiKey', 'apiKey', (k) => k.startsWith('sk-ant-')));
$('saveGemini').addEventListener('click', () => saveKey('geminiKey', 'geminiKey', (k) => k.length > 20));
$('apiKey').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('saveClaude').click(); });
$('geminiKey').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('saveGemini').click(); });
$('removeClaude').addEventListener('click', async () => { await chrome.storage.local.remove('apiKey'); say('Claude key removed.'); show(); });
$('removeGemini').addEventListener('click', async () => { await chrome.storage.local.remove('geminiKey'); say('Gemini key removed.'); show(); });

$('clear-metrics').addEventListener('click', async () => { await chrome.storage.local.remove(GovToneMetrics.KEY); show(); });

show();
