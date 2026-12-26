// GovTone linter: runs entirely on the device. No network.
// Works as a classic script (self.GovToneLint) and as a CommonJS module (tests).
(function (root) {
  'use strict';

  const READERS = {
    official: { label: 'Senior official (IAS, Mission CEO, Secretary)', senior: true, formal: true },
    partner: { label: 'Partner organisation', senior: false, formal: true },
    donor: { label: 'Donor or funder', senior: true, formal: true },
    team: { label: 'My team', senior: false, formal: false }
  };

  const LENGTHS = {
    short: { label: 'Short (up to 120 words)', max: 120 },
    medium: { label: 'Medium (up to 200 words)', max: 200 },
    long: { label: 'Long (up to 350 words)', max: 350 }
  };

  // Phrases that make an email read as AI-written. [regex, suggestion]
  const AI_TELLS = [
    [/\bI hope (this|my) (e-?mail|message|note) finds you well\b/i, 'Drop it, or say one specific line about the reader.'],
    [/\bI trust (this|you are) (finds you|doing) well\b/i, 'Drop the opener and start with the point.'],
    [/\bI am writing to (you )?(inform|reach out|follow up)\b/i, 'Start with the point itself.'],
    [/\bI wanted to (reach out|touch base|circle back)\b/i, 'Say what you need directly.'],
    [/\b(delve|delving) into\b/i, 'Use "look at" or "examine".'],
    [/\bin today'?s (fast-paced|rapidly evolving|ever-changing|dynamic)\b/i, 'Cut this opener.'],
    [/\b(rich )?tapestry\b/i, 'Cut this word.'],
    [/\b(navigate|navigating) the (complexities|landscape|intricacies)\b/i, 'Name the actual problem.'],
    [/\bseamless(ly)?\b/i, 'Say what actually happens.'],
    [/\brobust\b/i, 'Say what makes it strong, or cut.'],
    [/\b(leverage|leveraging)\b/i, 'Use "use".'],
    [/\b(holistic|synergy|synergies|paradigm)\b/i, 'Use a plain word.'],
    [/\bpivotal\b/i, 'Use "key" or "important", or cut.'],
    [/\b(it is|it's) (worth|important to) not(e|ing)\b/i, 'Just state the point.'],
    [/\b(Furthermore|Moreover|Additionally),/, 'Use "Also" or start a new sentence.'],
    [/\bRest assured\b/i, 'Say what you will do and by when.'],
    [/\b(Certainly|Absolutely|Great question)!/i, 'Cut this.'],
    [/\bplease (do not|don't) hesitate to (contact|reach out)\b/i, 'Use "Please let me know if anything is needed."'],
    [/\bI look forward to hearing from you at your earliest convenience\b/i, 'Pick one: a date, or "I look forward to hearing from you."'],
    [/\b(game[- ]changer|cutting[- ]edge|state[- ]of[- ]the[- ]art)\b/i, 'Use a concrete fact instead.'],
    [/\b(foster|fostering|empower|empowering)\b/i, 'Say what changes for whom.'],
    [/\bunlock(ing)? (the )?(full )?potential\b/i, 'Say the result you expect.'],
    [/\bnot only\b[^.]{0,80}\bbut also\b/i, 'Split into two plain sentences.']
  ];

  // Words that read as directive or impatient to a senior reader. [regex, suggestion]
  const DIRECTIVE = [
    [/\byou (must|should|need to|have to)\b/i, 'Use "it would help if you could" or "may I request".'],
    [/\b(ASAP|immediately|at the earliest)\b/i, 'Give a date and the reason it matters.'],
    [/\bplease ensure\b/i, 'Use "may I request that".'],
    [/\bI expect\b/i, 'Use "I would be grateful if".'],
    [/\b(as I (said|mentioned)|as already (stated|informed))\b/i, 'Use "as shared in my email of <date>".'],
    [/\bwhy (haven't|hasn't|has not|have not|didn't|did not)\b/i, 'Ask for status: "may I request an update on".'],
    [/\b(reminder|reminding you)\b/i, 'Use "a gentle follow-up on".'],
    [/\b(urgent|urgently)\b/i, 'Explain the deadline instead.'],
    [/\b(failed to|neglected to)\b/i, 'Describe the gap without blame.'],
    [/\bdo the needful\b/i, 'Say exactly what you are asking for.']
  ];

  const CASUAL = [
    [/^\s*(hi|hey|hello)\b/im, 'Use "Respected Sir/Ma\'am" or "Dear <title> <surname>".'],
    [/\bthanks!|\b(thx|cheers|btw|fyi)\b/i, 'Use full, formal wording.'],
    [/\b(gonna|wanna|gotta|kinda)\b/i, 'Use formal wording.']
  ];

  const SALUTATION = /^\s*(respected|dear|honou?rable|esteemed)\b|^\s*(sir|ma'?am|madam)\s*[,:]/im;
  const CLOSING = /\b(regards|yours (sincerely|faithfully|truly)|with (warm |kind |best )?regards|thank you|sincerely)\b/i;

  function words(text) {
    return (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  }

  function sentences(text) {
    return text
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // Referring a patient immediately is medical urgency, not impatience. Softening it could delay care.
  const URGENT_REFERRAL = /\b(refer(red|ral|rals|s)?\b[^.!?\n]*\bimmediately|immediately\b[^.!?\n]*\brefer(red|ral|rals|s)?)\b/i;
  function isUrgentReferral(text, hit) {
    if (!/^immediately$/i.test(hit.match)) return false;
    const from = Math.max(...['.', '!', '?', '\n'].map((c) => text.lastIndexOf(c, hit.index))) + 1;
    const end = text.slice(hit.index).search(/[.!?\n]/);
    return URGENT_REFERRAL.test(text.slice(from, end < 0 ? undefined : hit.index + end));
  }

  function findAll(text, re) {
    const flags = re.flags.includes('g') ? re.flags : re.flags + 'g';
    const g = new RegExp(re.source, flags);
    const out = [];
    let m;
    while ((m = g.exec(text)) !== null) {
      out.push({ index: m.index, match: m[0] });
      if (m[0].length === 0) g.lastIndex++;
    }
    return out;
  }

  /**
   * Lint an email or message.
   * @param {string} text
   * @param {{reader?: keyof READERS, length?: keyof LENGTHS}} opts
   * @returns {{issues: Array, stats: object, score: number}}
   */
  const BULLET_RE = /^\s*(?:[-*•▪◦·]|\d{1,2}[.)]|[a-z][.)])\s+/;
  function robot(text) {
    const lines = String(text).split(/\n/);
    let bullets = 0, fragments = 0, firstBullet = null, firstFragment = null, markdown = null, pos = 0;
    for (const line of lines) {
      const t = line.trim();
      if (BULLET_RE.test(line)) { bullets++; if (!firstBullet) firstBullet = { index: pos, match: t.slice(0, 50) }; }
      // A fragment: a short line that ends with a colon, or a 2-6 word line with no full stop that isn't a greeting or sign-off.
      else if (/:$/.test(t) && t.split(/\s+/).length <= 6) { fragments++; if (!firstFragment) firstFragment = { index: pos, match: t }; }
      if (!markdown) { const m = /\*\*[^*\n]+\*\*|^#{1,4}\s+\S/m.exec(line); if (m) markdown = { index: pos + m.index, match: m[0].slice(0, 40) }; }
      pos += line.length + 1;
    }
    return { bullets, fragments, firstBullet, firstFragment, markdown };
  }

  function lint(text, opts = {}) {
    const reader = READERS[opts.reader] ? opts.reader : 'official';
    const length = LENGTHS[opts.length] ? opts.length : 'short';
    const r = READERS[reader];
    const issues = [];
    const add = (rule, severity, message, hit, fix) =>
      issues.push({ rule, severity, message, match: hit ? hit.match : null, index: hit ? hit.index : -1, fix });

    const body = String(text || '');
    const wc = words(body);
    const sents = sentences(body);

    for (const [re, fix] of AI_TELLS) {
      for (const hit of findAll(body, re)) add('ai-tell', 'medium', 'Sounds AI-written', hit, fix);
    }

    // Em dashes are a common AI tell when used heavily.
    const dashes = findAll(body, /—/);
    if (dashes.length >= 2) add('ai-tell', 'low', `${dashes.length} em dashes`, dashes[0], 'Use commas or full stops.');

    if (r.senior) {
      for (const [re, fix] of DIRECTIVE) {
        for (const hit of findAll(body, re)) if (!isUrgentReferral(body, hit)) add('directive', 'high', 'May read as directive to a senior reader', hit, fix);
      }
    }

    if (r.formal) {
      for (const [re, fix] of CASUAL) {
        for (const hit of findAll(body, re)) add('casual', 'medium', 'Too casual for this reader', hit, fix);
      }
      const bangs = findAll(body, /!/);
      if (bangs.length) add('casual', 'low', 'Exclamation mark in a formal email', bangs[0], 'Use a full stop.');
      if (wc > 15 && !SALUTATION.test(body)) {
        add('register', 'medium', 'No formal salutation', null,
          r.senior ? 'Start with "Respected Sir/Ma\'am," or "Dear <title> <surname>,".' : 'Start with "Dear <name>,".');
      }
      if (wc > 15 && !CLOSING.test(body)) add('register', 'low', 'No closing line', null, 'End with "Regards," or "With warm regards,".');
    }

    // Bullets, headings and markdown read as machine-made in a personal email.
    const robotic = robot(body);
    if (robotic.bullets >= 2) add('structure', 'medium', `${robotic.bullets} bullet or numbered lines`, robotic.firstBullet, 'Write these as full sentences in a short paragraph.');
    if (robotic.markdown) add('structure', 'medium', 'Markdown formatting (** or #)', robotic.markdown, 'Remove the symbols; plain text reads as written by hand.');
    if (robotic.fragments >= 2) add('structure', 'low', `${robotic.fragments} lines are fragments, not sentences`, robotic.firstFragment, 'Turn each into a complete sentence.');

    const kindly = findAll(body, /\bkindly\b/i);
    if (kindly.length > 2) add('register', 'low', `"Kindly" used ${kindly.length} times`, kindly[2], 'Keep one; use "may I request" or "please" elsewhere.');

    const sirs = findAll(body, /\b(sir|ma'?am)\b/i);
    if (sirs.length > 3) add('register', 'low', `"Sir/Ma'am" used ${sirs.length} times`, sirs[3], 'Use it in the salutation and once at most in the body.');

    const max = LENGTHS[length].max;
    if (wc > max) add('length', wc > max * 1.5 ? 'high' : 'medium', `${wc} words; target is ${max}`, null, `Cut about ${wc - max} words.`);

    for (const s of sents) {
      const n = words(s);
      if (n > 35) add('length', 'low', `Long sentence (${n} words)`, { index: body.indexOf(s.slice(0, 20)), match: s.slice(0, 60) + '…' }, 'Split it in two.');
    }

    const weight = { high: 5, medium: 2, low: 1 };
    const penalty = issues.reduce((a, i) => a + weight[i.severity], 0);
    const score = Math.max(0, 100 - penalty * 4);

    issues.sort((a, b) => weight[b.severity] - weight[a.severity] || a.index - b.index);
    return { issues, stats: { words: wc, sentences: sents.length, target: max, reader, length }, score };
  }

  const api = { lint, READERS, LENGTHS, words, robot, URGENT_REFERRAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneLint = api;
})(typeof self !== 'undefined' ? self : this);
