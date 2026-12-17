// GovTone settings: defaults and loading. Shared by side panel, options and benchmark pages.
(function (root) {
  'use strict';

  const DEFAULTS = {
    primaryModel: 'claude-haiku-5-5', // or 'gemini'
    geminiModel: 'gemini-flash-latest',
    fallback: true, // try the other provider when the first fails twice
    outputLanguage: 'same', // same | en | hi | hinglish
    piiMode: 'warn', // warn | mask | off
    minWords: 5,
    maxWords: 1500,
    scoreThreshold: 85,
    lengthTolerance: 20, // percent, used for success scoring
    lengthCheckMinWords: 40,
    devView: true // show the streamed JSON next to the rewrite (for demos and debugging) // short drafts naturally grow when made polite, so skip the length check below this
  };

  const CLAUDE_MODELS = {
    'claude-haiku-5-5': 'Claude Haiku 5.5 (fastest, cheapest)',
    'claude-sonnet-5-5': 'Claude Sonnet 5.5',
    'claude-opus-5-5': 'Claude Opus 5.5 (best writing)'
  };

  function isGemini(model) { return model === 'gemini' || /^gemini/.test(model); }

  async function load() {
    const s = await chrome.storage.local.get(null);
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS)) if (s[k] !== undefined && s[k] !== '') out[k] = s[k];
    // v0.1 stored the Claude model under "model".
    if (!s.primaryModel && s.model && CLAUDE_MODELS[s.model]) out.primaryModel = s.model;
    out.claudeKey = s.apiKey || '';
    out.geminiKey = s.geminiKey || '';
    return out;
  }

  const api = { DEFAULTS, CLAUDE_MODELS, isGemini, load };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneSettings = api;
})(typeof self !== 'undefined' ? self : this);
