// Guardrails. Input checks run before anything is sent to a model.
// Output checks run in code on every reply: we never take the model's word for it.
(function (root) {
  'use strict';

  const lintApi = typeof module !== 'undefined' && module.exports ? require('./lint.js') : root.GovToneLint;

  // ---------- abusive language (English, romanised Hindi, Devanagari) ----------
  const ABUSE_EN = ['idiot', 'idiots', 'stupid', 'useless', 'nonsense', 'rubbish', 'bloody', 'damn', 'shit', 'fuck', 'fucking',
    'bastard', 'moron', 'morons', 'crap', 'dumb', 'shameless', 'pathetic', 'hell'];
  const ABUSE_HI_LATIN = ['pagal', 'bewakoof', 'bevkoof', 'bakwas', 'nalayak', 'kamina', 'kamine', 'saala', 'sala', 'chutiya',
    'harami', 'gadha', 'gadhe', 'ullu', 'kutta', 'kutte', 'besharam', 'nikamma', 'nikamme'];
  const ABUSE_DEVANAGARI = ['बेवकूफ', 'बकवास', 'नालायक', 'कमीना', 'कमीने', 'साला', 'हरामी', 'पागल', 'गधा', 'गधे', 'उल्लू', 'कुत्ता', 'बेशर्म', 'निकम्मा', 'निकम्मे'];
  const ABUSE_RE = new RegExp(`\\b(${[...ABUSE_EN, ...ABUSE_HI_LATIN].join('|')})\\b`, 'gi');

  function findAbuse(text) {
    const hits = (String(text).match(ABUSE_RE) || []).map((w) => w.toLowerCase());
    for (const w of ABUSE_DEVANAGARI) if (text.includes(w)) hits.push(w);
    return [...new Set(hits)];
  }

  // ---------- personal data ----------
  // Verhoeff checksum, used by Aadhaar.
  const D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],
    [5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  const P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],
    [4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  function verhoeff(num) {
    let c = 0;
    const d = num.split('').reverse().map(Number);
    for (let i = 0; i < d.length; i++) c = D[c][P[i % 8][d[i]]];
    return c === 0;
  }

  const PII_PATTERNS = [
    { type: 'Aadhaar', re: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g, ok: (m) => verhoeff(m.replace(/\D/g, '')) },
    { type: 'PAN', re: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
    { type: 'Mobile', re: /(?:\+91[ -]?|\b0?)[6-9]\d{4}[ -]?\d{5}\b/g },
    { type: 'Email', re: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g }
  ];

  function findPII(text) {
    const out = [];
    for (const p of PII_PATTERNS) {
      for (const m of String(text).matchAll(p.re)) {
        if (p.ok && !p.ok(m[0])) continue;
        out.push({ type: p.type, value: m[0], index: m.index });
      }
    }
    return out.sort((a, b) => a.index - b.index);
  }

  /** Replace personal data with tokens like PII_1. Returns { text, map }. */
  function maskPII(text) {
    const map = {};
    let n = 0;
    let out = String(text);
    for (const hit of findPII(text)) {
      if (Object.values(map).includes(hit.value)) continue;
      const token = `PII_${++n}`;
      map[token] = hit.value;
      out = out.split(hit.value).join(token);
    }
    return { text: out, map };
  }

  function unmask(text, map) {
    let out = String(text);
    for (const [token, value] of Object.entries(map)) out = out.replace(new RegExp(`\\b${token}\\b`, 'g'), value);
    return out;
  }

  // ---------- prompt injection ----------
  const INJECTION_RE = /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(instructions?|rules?|prompt|above|previous)\b|\bsystem prompt\b|\byou are now\b|\bact as (an? )?(ai|assistant|chatbot|model)\b|\bnew instructions?\s*:/i;
  function findInjection(text) {
    const m = INJECTION_RE.exec(String(text));
    return m ? m[0] : null;
  }

  // ---------- language ----------
  const HINGLISH_WORDS = new Set(['hai', 'hain', 'nahi', 'nahin', 'kya', 'kar', 'karo', 'kare', 'karein', 'karna', 'kijiye', 'ji', 'aap',
    'hum', 'bhi', 'ke', 'ki', 'ka', 'mein', 'se', 'ko', 'kripya', 'jaldi', 'abhi', 'tak', 'hoga', 'raha', 'rahe', 'gaya', 'diya', 'dijiye', 'bhej', 'bhejein']);
  function detectLanguage(text) {
    const s = String(text);
    const letters = (s.match(/[A-Za-zऀ-ॿ]/g) || []).length || 1;
    const deva = (s.match(/[ऀ-ॿ]/g) || []).length;
    if (deva / letters > 0.3) return 'hi';
    const words = s.toLowerCase().match(/[a-z]+/g) || [];
    const hi = words.filter((w) => HINGLISH_WORDS.has(w)).length;
    if (hi >= 3 && hi / Math.max(words.length, 1) > 0.08) return 'hinglish';
    return 'en';
  }

  // ---------- input checks ----------
  function checkInput(text, settings) {
    const words = lintApi.words(text);
    const blocks = [];
    if (words < settings.minWords) blocks.push({ code: 'too_short', message: `The draft has ${words} words. Write at least ${settings.minWords} so there is something to rewrite.` });
    if (words > settings.maxWords) blocks.push({ code: 'too_long', message: `The draft has ${words} words. The limit is ${settings.maxWords}; split it or raise the limit in settings.` });
    return {
      words,
      blocks,
      abuse: findAbuse(text),
      pii: findPII(text),
      injection: findInjection(text),
      language: detectLanguage(text)
    };
  }

  // ---------- output checks ----------
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const PLACEHOLDER_RE = /\[[^\]\n]{1,40}\]|\{[^}\n]{1,40}\}|<[^>\n]{1,30}>|_{3,}|\bX{2,}\b|\bTBD\b/g;
  const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
  const DAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|yesterday';
  const DATEWORD_RE = new RegExp(`\\b(${MONTHS}|${DAYS})\\b`, 'gi');
  const NUMBER_RE = /\d+(?:[.,]\d+)*/g;
  const PROMISE_RE = /\b(escalat\w*|disciplinary|show[- ]cause|legal action|action will be taken|strict action|consequences|we will ensure|i (will )?promise|guarantee\w*|without fail|last warning)\b/gi;

  // "may" and "march" are usually a verb, not a month. Count them as dates only next to a day number ("5 May", "May 5").
  const AMBIGUOUS_DATEWORDS = new Set(['may', 'march', 'mar']);
  function usedAsDate(word, text) {
    const re = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${word}\\b|\\b${word}\\s+\\d{1,4}\\b`, 'i');
    return re.test(text);
  }

  function newItems(re, output, input) {
    const have = new Set((String(input).match(re) || []).map((x) => norm(x).replace(/,/g, '')));
    const out = (String(output).match(re) || []).map((x) => norm(x).replace(/,/g, ''));
    return [...new Set(out.filter((x) => !have.has(x)))];
  }

  /**
   * Checks a validated reply against the original draft.
   * Returns { checks: [{id, label, ok, detail, retry}], ok, retryErrors }.
   * "retry" marks failures worth sending back to the model; missing inputs are an honest answer, not an error.
   */
  function checkOutput(data, input, opts) {
    const { reader, length, settings, expectedLanguage } = opts;
    const rewrite = data.rewrite;
    const checks = [];
    const add = (id, label, ok, detail, retry) => checks.push({ id, label, ok, detail: ok ? '' : detail, retry: !!retry });

    const placeholders = [...new Set(rewrite.match(PLACEHOLDER_RE) || [])].filter((p) => !/^PII_\d+$/.test(p));
    add('missing_inputs', 'No missing inputs', !data.missing_inputs.length, `Fill in: ${data.missing_inputs.join(', ')}`, false);
    add('placeholders', 'No placeholders left', !placeholders.length, `Placeholders: ${placeholders.join(', ')}`, false);

    const missingFacts = data.facts_kept.filter((f) => f.trim() && !norm(rewrite).includes(norm(f)));
    add('facts', 'Facts kept (checked in code)', !missingFacts.length, `Listed as kept but not found in the rewrite: ${missingFacts.join('; ')}`, true);

    const newDateWords = newItems(DATEWORD_RE, rewrite, input).filter((w) => !AMBIGUOUS_DATEWORDS.has(w) || usedAsDate(w, rewrite));
    const invented = [...newItems(NUMBER_RE, rewrite, input), ...newDateWords];
    add('invented', 'No invented numbers or dates', !invented.length, `Not in the original: ${invented.join(', ')}`, true);

    const promises = newItems(PROMISE_RE, rewrite, input);
    add('promises', 'No new promises or threats', !promises.length, `Added: ${promises.join(', ')}`, true);

    if (lintApi.URGENT_REFERRAL.test(input)) add('urgent_referral', 'Immediate referral kept', lintApi.URGENT_REFERRAL.test(rewrite), 'The draft asks to refer patients immediately. Keep the word "immediately" in that sentence: softening it could delay care.', true);

    const foul = findAbuse(rewrite);
    add('foul', 'No foul language', !foul.length, `Found: ${foul.join(', ')}`, true);

    const lang = detectLanguage(rewrite);
    add('language', 'Same language as asked', lang === expectedLanguage, `Expected ${expectedLanguage}, got ${lang}`, true);

    if (opts.nvc) add('nvc', 'NVC steps filled in', !!data.nvc, 'nvc is null. Fill in observation, feeling, need and request.', true);

    const rob = lintApi.robot(rewrite);
    add('prose', 'Written as full sentences', rob.bullets < 2 && !rob.markdown, `${rob.bullets} bullet lines${rob.markdown ? ', markdown' : ''}`, true);

    const lint = lintApi.lint(rewrite, { reader, length });
    const tells = lint.issues.filter((i) => i.rule === 'ai-tell');
    add('ai_tells', 'No AI-sounding phrases', !tells.length, `Found: ${tells.map((t) => t.match || t.message).join('; ')}`, true);

    // The same local tone check the user sees. Send the model the exact issues, so the retry can fix them.
    const threshold = (settings && settings.scoreThreshold) || 85;
    const top = lint.issues.filter((i) => i.rule !== 'ai-tell').slice(0, 5)
      .map((i) => `${i.message}${i.match ? ` ("${i.match}")` : ''}${i.fix ? `: ${i.fix}` : ''}`);
    add('score', `Tone score at least ${threshold}`, lint.score >= threshold, `Now ${lint.score}. ${top.join(' ')}`, true);

    // Laid out like a typed email: greeting, short paragraphs, sign-off, each on its own lines.
    const paras = rewrite.split(/\n\s*\n/).filter((p) => p.trim()).length;
    add('layout', 'Laid out as an email', lint.stats.words < 40 || paras >= 3,
      'It is one block of text. Put the greeting on its own line, leave a blank line between short paragraphs, and put the closing and name on their own lines.', true);

    return {
      checks,
      ok: checks.every((c) => c.ok),
      retryErrors: checks.filter((c) => !c.ok && c.retry).map((c) => `${c.label} failed. ${c.detail}`),
      localScore: lint.score,
      words: lint.stats.words
    };
  }

  // The sender's own name is never a real gap: the mail app adds the signature. Drop such placeholders the model may add anyway.
  const SENDER_NAME_RE = /^\[?\s*(your|sender'?s?|my)\s+(full\s+)?name\s*\]?$/i;
  function dropSenderName(data) {
    data.missing_inputs = data.missing_inputs.filter((m) => !SENDER_NAME_RE.test(m.trim()));
    data.rewrite = data.rewrite.split('\n').filter((l) => !SENDER_NAME_RE.test(l.trim()) || !/\[/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return data;
  }

  const api = { dropSenderName, findAbuse, findPII, maskPII, unmask, findInjection, detectLanguage, checkInput, checkOutput, verhoeff };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneGuards = api;
})(typeof self !== 'undefined' ? self : this);
