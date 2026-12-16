// Reads the "rewrite" string out of JSON that is still arriving, so it can be shown while streaming.
(function (root) {
  'use strict';

  /** Returns the decoded rewrite text seen so far, or '' if it hasn't started. */
  function partialRewrite(buf) {
    const m = /"rewrite"\s*:\s*"/.exec(buf);
    if (!m) return '';
    let out = '';
    for (let i = m.index + m[0].length; i < buf.length; i++) {
      const c = buf[i];
      if (c === '"') return out; // string closed
      if (c !== '\\') { out += c; continue; }
      const n = buf[i + 1];
      if (n === undefined) return out; // escape cut in half; wait for more
      const simple = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', '"': '"', '\\': '\\', '/': '/' };
      if (simple[n] !== undefined) { out += simple[n]; i++; continue; }
      if (n === 'u') {
        const hex = buf.slice(i + 2, i + 6);
        if (hex.length < 4) return out;
        out += String.fromCharCode(parseInt(hex, 16));
        i += 5;
        continue;
      }
      i++;
    }
    return out;
  }

  const api = { partialRewrite };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovTonePartial = api;
})(typeof self !== 'undefined' ? self : this);
