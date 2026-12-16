// Small local log of everyday use: numbers only, never the email text. Kept in this browser.
(function (root) {
  'use strict';
  const KEY = 'metricsLog';
  const MAX = 500;

  function entry(result) {
    const a = result.attempts || [];
    return {
      t: Date.now(),
      mode: result.mode,
      model: result.model || (a[0] && a[0].model) || null,
      calls: a.length,
      retries: a.filter((x) => x.try === 2).length,
      fallbackUsed: new Set(a.map((x) => x.model)).size > 1 || result.mode === 'local',
      firstTryValidJson: !!(a[0] && a[0].validJson),
      latencyMs: a.reduce((s, x) => s + (x.latencyMs || 0), 0) || null
    };
  }

  async function record(result) {
    if (result.mode !== 'model' && result.mode !== 'local') return;
    const { [KEY]: log = [] } = await chrome.storage.local.get(KEY);
    log.push(entry(result));
    await chrome.storage.local.set({ [KEY]: log.slice(-MAX) });
  }

  function median(xs) { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  function summarise(log, days = 30) {
    const since = Date.now() - days * 864e5;
    const r = log.filter((x) => x.t >= since);
    if (!r.length) return null;
    const pct = (f) => Math.round((100 * r.filter(f).length) / r.length);
    return {
      runs: r.length,
      usable: pct((x) => x.mode === 'model'),
      firstTryValidJson: pct((x) => x.firstTryValidJson),
      retried: pct((x) => x.retries > 0),
      fallback: pct((x) => x.fallbackUsed),
      medianLatencyS: median(r.map((x) => x.latencyMs).filter(Boolean)) / 1000
    };
  }

  const api = { record, summarise, entry, median, KEY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneMetrics = api;
})(typeof self !== 'undefined' ? self : this);
