// Pretty-prints JSON for the developer view, even while it is still streaming (incomplete).
// Returns tokens [{t: text, c: class}] so the page can colour them without using innerHTML.
(function (root) {
  'use strict';

  function tokens(raw) {
    const out = [];
    const push = (t, c) => out.push({ t, c });
    let depth = 0;
    const nl = () => push('\n' + '  '.repeat(depth), '');
    // Is the string that starts at i a key (followed by a colon)?
    const isKey = (i) => { const m = /^\s*:/.exec(raw.slice(i)); return !!m; };
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch === '"') {
        let j = i + 1;
        while (j < raw.length && raw[j] !== '"') j += raw[j] === '\\' ? 2 : 1;
        const s = raw.slice(i, Math.min(j + 1, raw.length));
        push(s, j < raw.length && isKey(j + 1) ? 'k' : 's');
        i = j;
      } else if (ch === '{' || ch === '[') {
        // Keep empty [] and {} on one line.
        const close = ch === '{' ? '}' : ']';
        if (raw[i + 1] === close) { push(ch + close, 'p'); i++; continue; }
        push(ch, 'p'); depth++; nl();
      } else if (ch === '}' || ch === ']') {
        depth = Math.max(0, depth - 1); nl(); push(ch, 'p');
      } else if (ch === ',') {
        push(',', 'p'); nl();
      } else if (ch === ':') {
        push(': ', 'p');
      } else if (/\s/.test(ch)) {
        continue;
      } else {
        let j = i;
        while (j < raw.length && /[^\s,:{}[\]"]/.test(raw[j])) j++;
        const w = raw.slice(i, j);
        push(w, w === 'null' ? 'n' : w === 'true' || w === 'false' ? 'b' : 'num');
        i = j - 1;
      }
    }
    return out;
  }

  /** Renders into a <pre>. Streaming text is long and escaped; show real line breaks inside strings for readability. */
  function render(pre, raw) {
    const frag = document.createDocumentFragment();
    let indent = '';
    for (const { t, c } of tokens(raw)) {
      if (!c) { indent = t.slice(1) + '    '; frag.append(document.createTextNode(t)); continue; }
      const span = document.createElement('span');
      span.className = 'j-' + c;
      // Break long text at its \n escapes and indent the continuation, so the email reads like an email.
      span.textContent = c === 's' ? t.replace(/\\n/g, '\\n\n' + indent) : t;
      frag.append(span);
    }
    pre.replaceChildren(frag);
  }

  const api = { tokens, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneJsonView = api;
})(typeof self !== 'undefined' ? self : this);
