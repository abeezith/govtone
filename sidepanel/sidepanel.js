/* global GovToneJsonView, GovToneLint, GovToneSettings, GovToneEngine, GovToneGuards, GovToneMetrics */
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
  // Abusive words are a guardrail, not a style issue, but the writer should see them here too.
  const abuse = GovToneGuards.findAbuse(text);
  if (abuse.length) {
    res.issues.unshift({ rule: 'abuse', severity: 'high', message: 'Abusive or insulting words', match: abuse.join(', '), fix: 'Rewrite will keep your concern and drop these. NVC helps: say what happened, how it affects you, what you need, and one clear request.' });
    res.score = Math.max(0, res.score - 20 * abuse.length);
  }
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

const MAIL_TABS = ['https://mail.google.com/*', 'https://outlook.office.com/*', 'https://outlook.office365.com/*', 'https://outlook.live.com/*'];
async function activeTab() {
  // In the wide view this page is its own tab, so use the mail tab you used most recently.
  if (document.body.classList.contains('demo')) {
    const mail = await chrome.tabs.query({ url: MAIL_TABS });
    if (mail.length) return mail.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
  }
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function sendToTab(msg) {
  const tab = await activeTab();
  if (!tab) throw new Error('No active tab.');
  try {
    const r = await chrome.tabs.sendMessage(tab.id, msg);
    if (r) return r;
  } catch { /* no working script in the tab yet: inject below */ }
  // The tab was open before GovTone was installed or updated, or it is not Gmail/Outlook. Inject now.
  // Gmail/Outlook are allowed in the manifest; other sites need the GovTone icon clicked on that tab first.
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['src/content.js'] });
  return await chrome.tabs.sendMessage(tab.id, msg);
}

$('grab').addEventListener('click', async () => {
  $('grab-status').textContent = '';
  try {
    const r = await sendToTab({ type: 'govtone-read' });
    if (!r || !r.found || !r.text.trim()) {
      $('grab-status').textContent = r && r.found ? 'The compose box is empty. Type or paste your draft there first.' : 'No compose box found. Open a draft (Compose or Reply), click inside it, then try again.';
      return;
    }
    $('grab-status').textContent = `Got ${r.text.trim().split(/\s+/).length} words from ${r.host}.`;
    $('draft').value = r.text.trim();
    grow($('draft'));
    render();
  } catch (e) {
    $('grab-status').textContent = `Cannot read this page (${(e && e.message) || 'blocked'}). Click the GovTone icon on this tab once, or paste the draft instead.`;
  }
});

// ---------- rewrite: stream, validate, gate ----------
let current = null; // { result, settings }
let streamT0 = 0, streamKey = '', chunks = 0;
let devView = true;
let lastRaw = '';
// Text boxes grow with their text, so the whole draft and rewrite stay visible (no inner scrollbars in the demo).
// Height 0 first: with 'auto' the rows attribute sets a floor, so the box could grow but never shrink.
function grow(ta) { ta.style.height = '0px'; ta.style.height = `${ta.scrollHeight + 4}px`; }
function showRaw() { if ($('pretty').checked) GovToneJsonView.render($('raw'), lastRaw); else $('raw').textContent = lastRaw; }

// Model choice lives in the panel too, so you can switch between Claude, Gemini and local-only without opening Settings.
function showEngine(st) {
  const m = st.primaryModel;
  const name = m === 'local' ? null : m === 'gemini' ? 'Gemini Flash' : (GovToneSettings.CLAUDE_MODELS[m] || m).split(' (')[0];
  $('rewrite').textContent = name ? `Rewrite with ${name}` : 'Check only (nothing sent)';
  $('fallback-row').hidden = m === 'local';
  $('key-note').textContent = m === 'local'
    ? 'Local only: the check runs on your device and no text is sent anywhere.'
    : 'Rewrite sends the draft to this model only when you press the button.';
  $('rewrite').title = m !== 'local' && !(m === 'gemini' ? st.geminiKey : st.claudeKey) ? 'Add your API key in Settings first.' : '';
}
async function saveEngine() {
  await chrome.storage.local.set({ primaryModel: $('engine').value, fallback: $('fallback').checked });
  showEngine(await GovToneSettings.load());
}

function el(tag, text, cls) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }

function showInputNotes(input) {
  const box = $('input-notes');
  box.replaceChildren();
  if (!input) return;
  if (input.abuse.length) box.append(el('div', `Abusive words found (${input.abuse.join(', ')}). GovTone will keep your concern and say it calmly.`, 'notice'));
  if (input.injection) box.append(el('div', `The draft contains "${input.injection}". It is treated as part of the email, not as an instruction.`, 'notice'));
}

async function runRewrite(piiChoice) {
  const text = $('draft').value.trim();
  if (!text) return;
  const settings = await GovToneSettings.load();
  $('rewrite').disabled = true;
  $('pii-confirm').hidden = true;
  $('details').hidden = true;
  $('result-actions').hidden = true;
  $('run-info').textContent = '';
  $('result').value = '';
  $('result').readOnly = true;
  $('raw').textContent = ''; $('attempt-log').replaceChildren(); $('stream-stats').textContent = ''; streamT0 = 0;
  try {
    const result = await GovToneEngine.rewrite({
      text, reader: $('reader').value, length: $('length').value, settings, piiChoice,
      onStatus: (m) => { $('rw-status').textContent = m; },
      onRewrite: (t) => { $('result').hidden = false; $('result-title').hidden = false; $('result').value = t; grow($('result')); },
      onRaw: (raw, model, tryNo) => {
        if (!streamT0 || streamKey !== model + tryNo) { streamT0 = performance.now(); streamKey = model + tryNo; chunks = 0; }
        chunks++;
        $('raw-box').hidden = !devView;
        lastRaw = raw;
        showRaw();
        $('raw').scrollTop = $('raw').scrollHeight;
        $('stream-stats').textContent = `Streaming from ${model} (attempt ${tryNo}): ${chunks} chunks, ${raw.length} characters received…`;
      },
      onAttempt: (a) => {
        const li = el('li');
        const json = a.validJson ? 'valid JSON, matches schema' : `invalid: ${(a.schemaErrors && a.schemaErrors[0]) || a.errors[0] || 'no reply'}`;
        const guard = a.validJson && !a.ok ? ` · guardrail failed: ${a.errors[0]}` : '';
        li.textContent = `${a.model} try ${a.try}: ${json}${guard} · first token ${((a.ttftMs || 0) / 1000).toFixed(2)} s · total ${((a.latencyMs || 0) / 1000).toFixed(1)} s · ${a.usage ? `${a.usage.input} in / ${a.usage.output} out tokens` : ''}`;
        li.className = a.ok ? 'good' : 'bad';
        $('attempt-log').append(li);
        $('stream-stats').textContent = `Stream finished: ${chunks} chunks.`;
      }
    });
    current = { result, settings };
    showInputNotes(result.input);
    if (result.mode === 'blocked') { $('rw-status').textContent = result.reasons.map((r) => r.message).join(' '); return; }
    if (result.mode === 'confirm_pii') {
      $('pii-text').textContent = `This draft has personal data: ${result.pii.map((p) => p.type).join(', ')}. Mask it before sending to the model?`;
      $('pii-confirm').hidden = false;
      $('rw-status').textContent = '';
      return;
    }
    GovToneMetrics.record(result).catch(() => {});
    if (result.mode === 'local' && result.localOnly) {
      $('result').hidden = true; $('result-title').hidden = true;
      $('rw-status').textContent = 'Local check only: nothing was sent. Fix the flagged phrases above by hand.';
      return;
    }
    if (result.mode === 'local') {
      $('result').hidden = true;
      $('rw-status').textContent = `No usable rewrite (${result.error || 'unknown error'}). The checks above still apply; fix the flagged phrases by hand.`;
      $('run-info').textContent = runInfo(result);
      return;
    }
    $('result').value = result.data.rewrite;
    grow($('result'));
    $('result').readOnly = false;
    $('rw-status').textContent = '';
    showDetails(result);
    $('run-info').textContent = runInfo(result);
  } catch (e) {
    $('rw-status').textContent = e.message;
  } finally {
    $('rewrite').disabled = false;
  }
}

function runInfo(r) {
  const a = r.attempts || [];
  const secs = a.reduce((s, x) => s + (x.latencyMs || 0), 0) / 1000;
  const parts = [`${r.model || (a.length ? a[a.length - 1].model : '')}`, `${secs.toFixed(1)} s`, `${a.length} call${a.length === 1 ? '' : 's'}`];
  if (a.some((x) => x.try === 2)) parts.push('retried with error');
  if (new Set(a.map((x) => x.model)).size > 1) parts.push('switched model');
  if (r.piiAction === 'mask') parts.push('personal data masked');
  return parts.join(' · ');
}

function showDetails(r) {
  const d = r.data;
  $('details').hidden = false;
  $('result-actions').hidden = false;

  const nvc = $('nvc');
  nvc.replaceChildren();
  nvc.hidden = !d.nvc;
  if (d.nvc) {
    for (const [k, label] of [['observation', 'Observation'], ['feeling', 'Feeling'], ['need', 'Need'], ['request', 'Request']]) {
      const c = el('div'); c.append(el('b', label), document.createTextNode(d.nvc[k])); nvc.append(c);
    }
  }

  const missing = $('missing');
  missing.replaceChildren();
  missing.hidden = !d.missing_inputs.length;
  if (d.missing_inputs.length) {
    missing.append(el('div', `Missing: ${d.missing_inputs.join(', ')}. Fill these in the text above, then tick the box.`));
    const lab = el('label'); lab.style.flexDirection = 'row';
    const cb = el('input'); cb.type = 'checkbox'; cb.id = 'missing-done';
    cb.addEventListener('change', updateGate);
    lab.append(cb, document.createTextNode(' I have filled these in'));
    missing.append(lab);
  }

  $('changes').replaceChildren(...d.changes.map((c) => el('li', `${c.what}: ${c.why}`)));
  updateGate();
}

// Re-checks the (possibly edited) rewrite. "Replace in page" stays locked until every check passes.
function updateGate() {
  if (!current || current.result.mode !== 'model') return;
  const { result, settings } = current;
  const data = { ...result.data, rewrite: $('result').value };
  const g = GovToneGuards.checkOutput(data, $('draft').value, {
    reader: $('reader').value, length: $('length').value, settings, expectedLanguage: result.expectedLanguage
  });
  const done = $('missing-done');
  const checks = g.checks.map((c) => (c.id === 'missing_inputs' && done && done.checked ? { ...c, ok: true } : c));
  checks.push({ id: 'score', label: `Tone score at least ${settings.scoreThreshold}`, ok: g.localScore >= settings.scoreThreshold, detail: `Now ${g.localScore}` });
  $('gate').replaceChildren(...checks.map((c) => {
    const li = el('li', c.label, c.ok ? '' : 'fail');
    if (!c.ok && c.detail) li.append(el('span', ` (${c.detail})`, 'd'));
    return li;
  }));
  const ok = checks.every((c) => c.ok);
  $('insert').disabled = !ok;
  $('insert').title = ok ? '' : 'Locked until every check passes. Copy still works.';
  $('result-score').textContent = `Check: ${g.localScore}/100, ${g.words} words · model says ${result.data.tone_score}`;
  $('result-score').className = 'pill ' + scoreClass(g.localScore);
}

$('rewrite').addEventListener('click', () => runRewrite());
$('pii-mask').addEventListener('click', () => runRewrite('mask'));
$('pii-send').addEventListener('click', () => runRewrite('send'));
$('pii-cancel').addEventListener('click', () => { $('pii-confirm').hidden = true; });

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

$('pretty').addEventListener('change', showRaw);
// Wide view: Gmail on the left, GovTone in its own window on the right, side by side. Your draft comes along.
$('open-demo').addEventListener('click', async (e) => {
  e.preventDefault();
  await chrome.storage.session.set({ pendingText: $('draft').value, pendingReader: $('reader').value, pendingLength: $('length').value });
  const mail = await activeTab();
  const W = screen.availWidth, H = screen.availHeight, L = screen.availLeft || 0, T = screen.availTop || 0;
  const left = Math.round(W * 0.45);
  await chrome.runtime.sendMessage({ type: 'govtone-wide', mailWindowId: mail && mail.windowId, mailTabId: mail && mail.id,
    mailBox: { left: L, top: T, width: left, height: H }, panelBox: { left: L + left, top: T, width: W - left, height: H } });
});
$('open-settings').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });

let t;
$('draft').addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 200); });
$('result').addEventListener('input', () => { grow($('result')); updateGate(); });
$('draft').addEventListener('input', () => grow($('draft')));
$('engine').addEventListener('change', saveEngine);
$('fallback').addEventListener('change', saveEngine);
for (const id of ['reader', 'length']) {
  $(id).addEventListener('change', () => {
    chrome.storage.local.set({ reader: $('reader').value, length: $('length').value });
    render();
  });
}

(async () => {
  const s = await chrome.storage.local.get(['reader', 'length']);
  if (s.reader) $('reader').value = s.reader;
  if (s.length) $('length').value = s.length;
  const st = await GovToneSettings.load();
  devView = st.devView !== false;
  if (new URLSearchParams(location.search).has('demo')) document.body.classList.add('demo');
  $('engine').value = st.primaryModel;
  $('fallback').checked = st.fallback !== false;
  showEngine(st);
  const { pendingText } = await chrome.storage.session.get('pendingText');
  const pend = await chrome.storage.session.get(['pendingReader', 'pendingLength']);
  if (pend.pendingReader) $('reader').value = pend.pendingReader;
  if (pend.pendingLength) $('length').value = pend.pendingLength;
  chrome.storage.session.remove(['pendingReader', 'pendingLength']);
  if (pendingText) {
    $('draft').value = pendingText;
    requestAnimationFrame(() => grow($('draft')));
    chrome.storage.session.remove('pendingText');
  }
  render();
})();
