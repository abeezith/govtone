/* global GovToneLint */
'use strict';
const $ = (id) => document.getElementById(id);
const { lint, READERS, LENGTHS } = GovToneLint;

for (const [k, v] of Object.entries(READERS)) $('reader').add(new Option(v.label, k));
for (const [k, v] of Object.entries(LENGTHS)) $('length').add(new Option(v.label, k));

let lastIssues = [];

function scoreClass(s) { return s >= 80 ? 'good' : s >= 55 ? 'ok' : 'bad'; }

function render() {
  const text = $('draft').value;
  const res = lint(text, { reader: $('reader').value, length: $('length').value });
  lastIssues = res.issues;
  const pill = $('score');
  pill.textContent = text.trim() ? `${res.score}/100` : '';
  pill.className = 'pill ' + (text.trim() ? scoreClass(res.score) : '');
  $('stats').textContent = text.trim() ? `${res.stats.words} words, target ${res.stats.target}` : '';
  const ul = $('issues');
  ul.replaceChildren();
  if (text.trim() && !res.issues.length) {
    const li = document.createElement('li');
    li.textContent = 'No issues found.';
    ul.append(li);
  }
  for (const i of res.issues) {
    const li = document.createElement('li');
    li.className = i.severity;
    const head = document.createElement('div');
    head.textContent = i.message;
    if (i.match) {
      const m = document.createElement('span');
      m.className = 'match';
      m.textContent = `: "${i.match}"`;
      head.append(m);
    }
    const fix = document.createElement('div');
    fix.className = 'fix';
    fix.textContent = i.fix || '';
    li.append(head, fix);
    ul.append(li);
  }
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToTab(msg) {
  const tab = await activeTab();
  if (!tab) throw new Error('No active tab.');
  try {
    return await chrome.tabs.sendMessage(tab.id, msg);
  } catch {
    // Not a Gmail/Outlook page: inject on demand (needs the activeTab grant from clicking the toolbar icon).
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['src/content.js'] });
    return await chrome.tabs.sendMessage(tab.id, msg);
  }
}

$('grab').addEventListener('click', async () => {
  $('grab-status').textContent = '';
  try {
    const r = await sendToTab({ type: 'govtone-read' });
    if (!r || !r.found || !r.text.trim()) {
      $('grab-status').textContent = 'Click inside the compose box first, then try again.';
      return;
    }
    $('draft').value = r.text.trim();
    render();
  } catch {
    $('grab-status').textContent = 'Cannot read this page. Paste the draft instead.';
  }
});

$('rewrite').addEventListener('click', async () => {
  const text = $('draft').value.trim();
  if (!text) return;
  $('rewrite').disabled = true;
  $('rw-status').textContent = 'Rewriting…';
  try {
    const r = await chrome.runtime.sendMessage({
      type: 'rewrite', text, reader: $('reader').value, length: $('length').value, issues: lastIssues
    });
    if (r.error) throw new Error(r.error);
    $('result').value = r.text;
    $('result').hidden = false;
    $('result-actions').hidden = false;
    $('rw-status').textContent = r.truncated ? 'The rewrite was cut short.' : '';
    scoreResult();
  } catch (e) {
    $('rw-status').textContent = e.message;
  } finally {
    $('rewrite').disabled = false;
  }
});

function scoreResult() {
  const res = lint($('result').value, { reader: $('reader').value, length: $('length').value });
  $('result-score').textContent = `Check: ${res.score}/100, ${res.stats.words} words`;
  $('result-score').className = 'pill ' + scoreClass(res.score);
}

$('insert').addEventListener('click', async () => {
  try {
    const r = await sendToTab({ type: 'govtone-write', text: $('result').value });
    $('rw-status').textContent = r && r.ok ? 'Replaced. Use Ctrl+Z in the page to undo.' : 'Click in the compose box, then try again.';
  } catch {
    $('rw-status').textContent = 'Cannot write to this page. Use Copy.';
  }
});

$('copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText($('result').value);
  $('rw-status').textContent = 'Copied.';
});

$('open-settings').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });

let t;
$('draft').addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 200); });
$('result').addEventListener('input', scoreResult);
for (const id of ['reader', 'length']) {
  $(id).addEventListener('change', () => {
    chrome.storage.local.set({ reader: $('reader').value, length: $('length').value });
    render();
  });
}

(async () => {
  const s = await chrome.storage.local.get(['reader', 'length', 'apiKey']);
  if (s.reader) $('reader').value = s.reader;
  if (s.length) $('length').value = s.length;
  $('key-note').hidden = false;
  if (!s.apiKey) $('rewrite').title = 'Add your Claude API key in Settings first.';
  const { pendingText } = await chrome.storage.session.get('pendingText');
  if (pendingText) {
    $('draft').value = pendingText;
    chrome.storage.session.remove('pendingText');
  }
  render();
})();
