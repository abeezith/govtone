'use strict';
const $ = (id) => document.getElementById(id);

chrome.storage.local.get(['apiKey', 'model']).then((s) => {
  if (s.apiKey) $('apiKey').placeholder = 'Saved (hidden). Paste a new key to replace it.';
  if (s.model) $('model').value = s.model;
});

$('save').addEventListener('click', async () => {
  const key = $('apiKey').value.trim();
  const patch = { model: $('model').value };
  if (key) {
    if (!key.startsWith('sk-ant-')) { $('status').textContent = 'That does not look like a Claude API key.'; return; }
    patch.apiKey = key;
  }
  await chrome.storage.local.set(patch);
  $('apiKey').value = '';
  $('status').textContent = 'Saved.';
});

$('clear').addEventListener('click', async () => {
  await chrome.storage.local.remove('apiKey');
  $('apiKey').placeholder = 'sk-ant-...';
  $('status').textContent = 'Key removed.';
});
