/* global GovTonePrompt */
importScripts('prompt.js');

const API_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_MODEL = 'claude-opus-5-5';

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  chrome.contextMenus.create({ id: 'govtone-check', title: 'Check tone with GovTone', contexts: ['editable', 'selection'] });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'govtone-check' || !tab) return;
  chrome.sidePanel.open({ tabId: tab.id }).catch(() => {});
  if (info.selectionText) chrome.storage.session.set({ pendingText: info.selectionText });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'rewrite') {
    rewrite(msg).then(sendResponse, (err) => sendResponse({ error: String(err.message || err) }));
    return true;
  }
  return false;
});

async function rewrite({ text, reader, length, issues }) {
  const { apiKey, model } = await chrome.storage.local.get(['apiKey', 'model']);
  if (!apiKey) throw new Error('Add your Claude API key in GovTone settings to use rewrite.');

  const body = GovTonePrompt.buildRequest({ text, reader, length, issues, model: model || DEFAULT_MODEL });
  // Server-side fallback if the model declines; routes by refusal category.
  body.fallbacks = 'default';

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify(body)
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (data.error && data.error.message) || res.statusText;
    if (res.status === 401) throw new Error('The API key was rejected. Check it in settings.');
    if (res.status === 429) throw new Error('Rate limited by the API. Try again in a minute.');
    throw new Error(`API error ${res.status}: ${m}`);
  }
  if (data.stop_reason === 'refusal') throw new Error('The model declined to rewrite this draft.');

  const out = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (!out) throw new Error('Empty response from the API.');
  return { text: out, truncated: data.stop_reason === 'max_tokens', model: data.model, usage: data.usage };
}
