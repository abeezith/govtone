// The agent's four tools. Each has a clear name, a described schema and errors that say how to fix the call.
(function (root) {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const A = isNode ? require('./actions.js') : root.GovToneActions;
  const Lint = isNode ? require('./lint.js') : root.GovToneLint;
  const Guards = isNode ? require('./guards.js') : root.GovToneGuards;
  const Schema = isNode ? require('./schema.js') : root.GovToneSchema;

  /** An error meant for the model: what was wrong, and what to do instead. */
  class ToolError extends Error {}

  const TOOLS = [
    {
      name: 'find_open_actions',
      description: 'Search the user\'s action items from their meetings. Returns each item\'s id, owner, task, due date and meeting. Use it first: the other tools need the ids it returns. An item with no due date is never "overdue"; it is listed with status "open". The owner "You" is the user.',
      input_schema: {
        type: 'object', additionalProperties: false, required: ['status'],
        properties: {
          status: { type: 'string', enum: ['open', 'overdue', 'done', 'all'], description: '"overdue" = not done and due before today. "open" = everything not done, overdue items included.' },
          owner: { type: 'string', description: 'Only this person\'s items, for example "Ravi". Part of a name works. Leave out for everyone.' }
        }
      }
    },
    {
      name: 'count_working_days_late',
      description: 'Count exactly how many working days late action items are as of today, skipping Sundays and holidays. The working week is Monday to Saturday, unless the user marked another weekday as off; every day skipped is listed in the result. Always use this instead of working out dates yourself.',
      input_schema: {
        type: 'object', additionalProperties: false, required: ['action_ids'],
        properties: { action_ids: { type: 'array', items: { type: 'string' }, description: 'Ids from find_open_actions, for example ["A1", "A4"]. Send all the items you need in one call.' } }
      }
    },
    {
      name: 'check_nudge_tone',
      description: 'Check an English follow-up message you have drafted with GovTone\'s tone rules, before showing it to the user. Returns a score out of 100, whether it passes, and each problem with a fix. If it does not pass, fix the problems and check the new draft.',
      input_schema: {
        type: 'object', additionalProperties: false, required: ['draft', 'reader'],
        properties: {
          draft: { type: 'string', description: 'The full message in English, with greeting and closing line.' },
          reader: { type: 'string', enum: Object.keys(Lint.READERS), description: 'Who will read it: "official" = senior government official, "partner" = partner organisation, "donor" = funder, "team" = the user\'s own colleague.' }
        }
      }
    },
    {
      name: 'set_reminder',
      description: 'Suggest a browser reminder for the user to follow up on one action item. The user sees your suggestion and confirms or declines it; it is set only if they confirm. If the date is a day off, the error tells you the next working day.',
      input_schema: {
        type: 'object', additionalProperties: false, required: ['action_id', 'date', 'time', 'note'],
        properties: {
          action_id: { type: 'string', description: 'Id from find_open_actions, for example "A1".' },
          date: { type: 'string', description: 'YYYY-MM-DD.' },
          time: { type: 'string', description: '24-hour local time, HH:MM, for example "10:00".' },
          note: { type: 'string', description: 'Short text for the notification, for example "Call Ravi about the camp list".' }
        }
      }
    }
  ];

  function item(ctx, id) {
    const it = ctx.items.find((x) => x.id === id);
    if (!it) throw new ToolError(`There is no action item "${id}". Valid ids are ${ctx.items.map((x) => x.id).join(', ')}. Call find_open_actions to see which is which.`);
    return it;
  }
  const today = (ctx) => A.day(ctx.now.getFullYear(), ctx.now.getMonth(), ctx.now.getDate());

  const RUN = {
    find_open_actions({ status, owner }, ctx) {
      const t = A.iso(today(ctx));
      const overdue = (x) => !x.done && !!x.due_date && x.due_date < t;
      const byStatus = ctx.items.filter((x) => status === 'all' || (status === 'done' ? x.done : status === 'overdue' ? overdue(x) : !x.done));
      const found = owner ? byStatus.filter((x) => x.owner.toLowerCase().includes(owner.trim().toLowerCase())) : byStatus;
      const owners = [...new Set(ctx.items.map((x) => x.owner))];
      if (owner && !owners.some((o) => o.toLowerCase().includes(owner.trim().toLowerCase()))) {
        throw new ToolError(`Nobody called "${owner}" owns an action item. Owners in this list: ${owners.join(', ')}. Use one of these, or leave owner out.`);
      }
      return { today: t, weekday: A.weekday(today(ctx)), count: found.length, items: found.map((x) => ({ ...x, overdue: overdue(x) })) };
    },

    count_working_days_late({ action_ids: ids }, ctx) {
      if (!ids.length) throw new ToolError('action_ids is empty. Send at least one id from find_open_actions, for example ["A1"].');
      return {
        today: A.iso(today(ctx)),
        results: ids.map((id) => {
          const it = item(ctx, id);
          if (!it.due_date) return { id, owner: it.owner, working_days_late: null, note: it.due_text ? `The due text "${it.due_text}" is not a date, so lateness cannot be counted.` : 'No due date was recorded, so lateness cannot be counted.' };
          return { id, owner: it.owner, due_date: it.due_date, ...A.workingDaysLate(A.fromISO(it.due_date), today(ctx), ctx.holidays) };
        })
      };
    },

    check_nudge_tone({ draft, reader }, ctx) {
      if (Lint.words(draft) < 5) throw new ToolError('The draft is too short to check. Send the full message, with greeting and closing line.');
      if (Guards.detectLanguage(draft) !== 'en') throw new ToolError('The draft is not in English. Follow-up messages are always in English: rewrite it and check it again.');
      const res = Lint.lint(draft, { reader, length: 'short' });
      const abuse = Guards.findAbuse(draft);
      const pass = res.score >= ctx.minScore && !abuse.length;
      return {
        score: res.score, needed: ctx.minScore, pass, words: res.stats.words,
        problems: [
          ...abuse.map((w) => ({ problem: 'Insulting word', found: w, fix: 'Remove it and state the concern calmly.' })),
          ...res.issues.map((i) => ({ problem: i.message, found: i.match, fix: i.fix }))
        ]
      };
    },

    async set_reminder({ action_id: id, date, time, note }, ctx) {
      const it = item(ctx, id);
      if (it.done) throw new ToolError(`${id} is already done, so it needs no reminder. Pick an open item.`);
      const d = A.fromISO(date);
      if (!d) throw new ToolError(`"${date}" is not a valid date. Use YYYY-MM-DD, for example "${A.iso(A.nextWorkingDay(today(ctx), ctx.holidays))}".`);
      const hm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
      if (!hm) throw new ToolError(`"${time}" is not a valid time. Use 24-hour HH:MM, for example "10:00".`);
      const off = A.dayOff(d, ctx.holidays);
      if (off) throw new ToolError(`${date} is not a working day (${off}). The next working day is ${A.iso(A.nextWorkingDay(d, ctx.holidays))}.`);
      const when = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +hm[1], +hm[2]);
      if (when <= ctx.now) throw new ToolError(`${date} ${time} has already passed. Now is ${A.iso(ctx.now)} ${String(ctx.now.getHours()).padStart(2, '0')}:${String(ctx.now.getMinutes()).padStart(2, '0')}. The next working day is ${A.iso(A.nextWorkingDay(today(ctx), ctx.holidays))}.`);
      if (!note.trim()) throw new ToolError('note is empty. Say in a few words what to follow up on.');
      const confirmed = await ctx.confirmReminder({ when: when.getTime(), note: note.trim(), task: it.task, owner: it.owner });
      if (!confirmed) return { set: false, reason: 'The user declined this reminder. Do not suggest it again.' };
      return { set: true, for: `${A.weekday(d)} ${date} ${time}`, action_id: id, note: note.trim() };
    }
  };

  /** How instructions to officials sound: harsh or machine-made wording, from the GovTone linter. "Immediately" is allowed: national TB guidance uses it for urgent referral, and a number of hours could be read as leave to wait. */
  function toneNotes(instructions) {
    const notes = Lint.lint(instructions.join('\n'), { reader: 'official', length: 'long' }).issues
      .filter((i) => (i.rule === 'directive' && !/^immediately$/i.test(i.match)) || i.rule === 'ai-tell').map((i) => `"${i.match}": ${i.fix}`);
    const bare = instructions.filter((i) => !/\b(please|request|kindly|help)\b/i.test(i)).length;
    if (bare) notes.push(`${bare} of ${instructions.length} instructions read as orders. Start with "Please".`);
    return notes;
  }

  // The approval card must read a request written in Hindi: its months, its digits and the names of states.
  const HINDI_MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
  const HINDI_STATES = { 'andhra pradesh': 'आंध्र प्रदेश', 'arunachal pradesh': 'अरुणाचल प्रदेश', 'assam': 'असम', 'bihar': 'बिहार', 'chhattisgarh': 'छत्तीसगढ़', 'delhi': 'दिल्ली', 'goa': 'गोवा', 'gujarat': 'गुजरात', 'haryana': 'हरियाणा', 'himachal pradesh': 'हिमाचल प्रदेश', 'jammu and kashmir': 'जम्मू और कश्मीर', 'jharkhand': 'झारखंड', 'karnataka': 'कर्नाटक', 'kerala': 'केरल', 'ladakh': 'लद्दाख', 'madhya pradesh': 'मध्य प्रदेश', 'maharashtra': 'महाराष्ट्र', 'manipur': 'मणिपुर', 'meghalaya': 'मेघालय', 'mizoram': 'मिज़ोरम', 'nagaland': 'नागालैंड', 'odisha': 'ओडिशा', 'puducherry': 'पुडुचेरी', 'punjab': 'पंजाब', 'rajasthan': 'राजस्थान', 'sikkim': 'सिक्किम', 'tamil nadu': 'तमिलनाडु', 'telangana': 'तेलंगाना', 'tripura': 'त्रिपुरा', 'uttar pradesh': 'उत्तर प्रदेश', 'uttarakhand': 'उत्तराखंड', 'west bengal': 'पश्चिम बंगाल' };
  const plainHindi = (t) => t.normalize('NFD').replace(/\u093c/g, '').replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966); // without the dot below, which people often leave out
  const hindi = (t) => /[\u0900-\u097f]/.test(t);
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const isoDate = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  /** Splits what the user wrote into its dates and the text without them, so "30 June" can't pass as the number 30. */
  function datesIn(text) {
    const dates = [];
    const take = (toDate) => (whole, ...g) => { dates.push({ iso: toDate(g), said: whole }); return ' '; };
    const month = `(${MONTHS.join('|')})[a-z]*\\.?`;
    const n = (m) => MONTHS.indexOf(m.toLowerCase()) + 1;
    const inHindi = `(${HINDI_MONTHS.map(plainHindi).join('|')})`;
    const rest = plainHindi(text)
      .replace(new RegExp(`(?<!\\d)(\\d{1,2}) ${inHindi},? (\\d{4})(?!\\d)`, 'g'), take((g) => isoDate(g[2], HINDI_MONTHS.map(plainHindi).indexOf(g[1]) + 1, g[0])))
      .replace(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, take((g) => isoDate(g[0], g[1], g[2])))
      .replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${month},? (\\d{4})\\b`, 'gi'), take((g) => isoDate(g[2], n(g[1]), g[0])))
      .replace(new RegExp(`\\b${month} (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})\\b`, 'gi'), take((g) => isoDate(g[2], n(g[0]), g[1])))
      .replace(/\b(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/g, take((g) => isoDate(g[2], g[1], g[0])));
    return { dates, rest };
  }

  const NUMBER = /(?<![\p{L}\d.:_]|[\p{L}\d]-)(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?/gu; // not the 1 in D1 or the 06 in 2027-06-30
  const numbersIn = (text) => (text.match(NUMBER) || []).map((s) => ({ said: s, value: Number(s.replace(/,/g, '')) }));
  const COMMON = new Set('please that this with from they them their there then than have will been were what when which would could should each every more most into over also only and the for are was its our you your not'.split(' '));
  // Endings are cut so that "patient" matches "patients" and "confirm" matches "confirmed".
  const stem = (w) => w.toLowerCase().replace(/(?:ing|ed|es|s)$/, '').slice(0, 6);
  const wordsIn = (text) => (text.match(/\p{L}[\p{L}\p{M}'-]*/gu) || []).filter((w) => w.length > 2 && !COMMON.has(w.toLowerCase()));
  const sentences = (text) => text.split(/(?<=[.!?।])\s+|\n+/).map((s) => s.trim()).filter(Boolean);

  const sameWords = (a, b) => { const [x, y] = [a, b].map((t) => [...new Set(wordsIn(t).map(stem))].sort().join(' ')); return !!x && x === y; };

  /**
   * Puts what the user said beside what the agent wants to save. Plain code, so the model can't talk its way past it.
   * Each row: { key, value, said (the user's own words, or ''), added (words the user never used, and figures found nowhere), warn, note }.
   */
  function compare(args, question, events = []) {
    const { dates, rest } = datesIn(question);
    const mine = sentences(question);
    const known = new Set(wordsIn(question).map(stem));
    const figures = numbersIn(rest);
    const fromTools = new Set(results(events).filter((e) => e.name !== 'challenge_decision').flatMap((e) => figuresIn(e.result)));
    const holding = (text) => mine.find((s) => s.toLowerCase().includes(text.toLowerCase())) || '';
    const naming = (state) => { // the same state, in English or in Hindi
      const [en, hi] = Object.entries(HINDI_STATES).find(([e, h]) => e === state.toLowerCase() || plainHindi(h) === plainHindi(state)) || [state, state];
      return holding(en) || mine.find((s) => plainHindi(s).includes(plainHindi(hi))) || '';
    };
    const row = (key, value) => {
      if (typeof value === 'number') {
        const hit = figures.find((f) => f.value === value);
        return hit ? { said: mine.find((s) => numbersIn(datesIn(s).rest).some((f) => f.value === value)) || hit.said, added: [], warn: '' }
          : { said: '', added: [String(value)], warn: 'You never gave this number. The agent chose it.' };
      }
      const text = Array.isArray(value) ? value.join('\n') : String(value);
      if (/^\d{4}-\d\d-\d\d$/.test(text)) {
        const hit = dates.find((d) => d.iso === text);
        if (hit) return { said: hit.said, added: [], warn: '' };
        return { said: dates.map((d) => d.said).join(', '), added: [text], warn: dates.length ? 'This is not a date you gave.' : 'You never gave a full date. The agent chose it.' };
      }
      if (/^D\d+$/i.test(text)) return { said: holding(text), added: [], warn: '' };
      if (/^(state|learn_from)$/.test(key)) return { said: naming(text), added: [], warn: naming(text) ? '' : 'You did not name this state. The agent chose it.' };
      if (/^[a-z]+(_[a-z]+)*$/.test(text)) return { said: '', added: [], warn: '', chosen: true }; // a code from the tool's own list
      const words = wordsIn(text);
      const added = [...new Set(words.filter((w) => !known.has(stem(w))))];
      const own = numbersIn(text).filter((f) => !numbersIn(question).some((q) => q.value === f.value));
      // Only the concern reports facts. A figure in an instruction, a goal or a date must come from the user, even if some study holds it too.
      const reports = key === 'concern';
      const extra = own.filter((f) => !reports || !fromTools.has(f.value)).map((f) => f.said);
      const reported = reports && own.length && !extra.length; // a fact from the tools, not a decision the agent made up
      if (hindi(question) !== hindi(text)) return { said: reported ? '' : 'Written in another language', added: extra, note: reported ? 'Written by the agent. Its figures come from the tools.' : 'Not in the language you wrote in, so the words cannot be compared. Check the meaning.', warn: '' };
      if (key === 'likely_reason' && typeof args.decision === 'string' && sameWords(text, args.decision)) return { said: '', added: [], note: '', warn: 'This repeats the decision. You gave no reason.' };
      const stems = new Set(words.map(stem));
      const overlap = (s) => wordsIn(s).filter((w) => stems.has(stem(w))).length;
      const best = [...mine].sort((a, b) => overlap(b) - overlap(a))[0] || '';
      const no = (t) => /\b(not|never|no|don't|do not|without|stop)\b/i.test(t);
      return {
        said: overlap(best) ? best : '', added: [...added, ...extra],
        note: reported ? 'Written by the agent. Its figures come from the tools.' : '',
        warn: added.length > words.length / 2 && !reported ? "Mostly the agent's words, not yours." : no(text) && !no(question) ? 'This says "not" or "no". You did not.' : ''
      };
    };
    return Object.entries(args).map(([key, value]) => ({ key, value, ...row(key, value) }));
  }

  /** Every object in the tool results so far, newest first. */
  function* objects(value) {
    if (!value || typeof value !== 'object') return;
    if (!Array.isArray(value)) yield value;
    for (const v of Object.values(value)) yield* objects(v);
  }
  /** Every figure in a value: numbers as they are, and those inside text, also the parts of dates. */
  function figuresIn(value) {
    if (typeof value === 'number') return [Math.abs(value)];
    if (typeof value === 'string') return (value.match(/(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?/g) || []).map((s) => Number(s.replace(/,/g, '')));
    return value && typeof value === 'object' ? Object.values(value).flatMap(figuresIn) : [];
  }
  const results = (events) => events.filter((e) => e.type === 'tool' && e.ok).reverse();

  /** What else the user should see before they approve: the decision an id stands for, and what the challenge found. */
  function background(name, args, events) {
    const out = {};
    if (args.decision_id) {
      const id = String(args.decision_id).toUpperCase();
      let memo;
      for (const e of results(events)) for (const o of objects(e.result)) if (!out.about && o.id === id && o.decision) { out.about = `${id}: ${o.state}. ${o.decision}`; memo = o.memo; }
      if (!out.about) out.about = `${id}: there is no such decision in the log.`;
      if (name === 'draft_memo') {
        const refused = [...events].reverse().find((e) => e.type === 'tool' && e.name === 'log_decision');
        const twin = refused && !refused.ok && /already in the log as (D\d+)/.exec(refused.result.error);
        out.cautions = [
          ...(memo ? [`${id} already has a memo draft. Approving replaces it.`] : []),
          ...(twin && twin[1] !== id ? [`Your decision is in the log as ${twin[1]}, but this memo is for ${id}.`] : [])
        ];
      }
    }
    if (name === 'log_decision') {
      const same = (a) => ['state', 'indicator', 'expected_value', 'review_date'].every((k) => String(a[k]).toLowerCase() === String(args[k]).toLowerCase());
      const tested = results(events).find((e) => e.name === 'challenge_decision' && same(e.args));
      out.challenge = tested ? (tested.result.challenges.length ? tested.result.challenges : ['No concerns found.']) : ['The agent did not test these exact figures first. You can decline and ask it to.'];
    }
    return out;
  }

  const CHANGES = { log_decision: 'decision', review_decision: 'review', delete_decision: 'deletion', draft_memo: 'memo draft' };
  /** What a run really changed, read from the tool results. The agent's own account of it can be wrong. */
  function changes(events) {
    const out = [];
    events.forEach((e, i) => {
      if (e.type === 'tool' && e.name === 'set_reminder' && e.ok && e.result.set) out.push({ ok: true, text: `Reminder set for ${e.result.for}.` });
      if (e.type !== 'approval') return;
      const what = CHANGES[e.name] || e.name;
      const done = events.slice(i).find((t) => t.type === 'tool' && t.name === e.name);
      const error = done && !done.ok ? String(done.result.error) : '';
      const id = done && done.ok && (done.result.decision_id || done.result.id || (done.result.deleted && done.result.deleted.id));
      if (!done || /not known whether/.test(error)) out.push({ ok: false, text: `Not known if saved: ${what}. The connection broke or the run was stopped. Check the review page.` });
      else if (error) out.push({ ok: false, text: `Not saved: ${what}. ${error.split(/(?<=\.)\s/)[0]}` });
      else if (e.name === 'delete_decision') out.push({ ok: true, text: `Deleted: decision ${id}.` });
      else out.push({ ok: true, text: `Saved: ${what}${id ? ` ${id}` : ''}.` });
    });
    return out;
  }

  /**
   * Looks up every figure of the final answer in the tool results and the question. A figure counts as found if a source rounds to it.
   * It can't tell if a figure is used for the wrong thing, only that it came from somewhere.
   */
  function checkNumbers(answer, question, events) {
    const approved = new Set(events.filter((e) => e.type === 'approval' && e.approved).map((e) => e.name));
    const sources = figuresIn(question);
    for (const e of results(events)) {
      // Tools repeat what they were given. A figure the agent typed into a call is no source, unless the user approved that call.
      const typed = approved.has(e.name) ? [] : figuresIn(e.args);
      sources.push(...figuresIn(e.result).filter((n) => !typed.includes(n)));
    }
    const list = answer.replace(/^\s*\d+[.)]\s/gm, ' '); // 1. 2. 3. at the start of a line
    const seen = new Map();
    for (const f of numbersIn(list)) {
      const places = (f.said.split('.')[1] || '').length;
      const small = !places && f.value <= 10 && !new RegExp(`(?<![\\d.])${f.said}\\s*(?:%|percent|points)`).test(list); // "two or 3 steps"
      if (!small) seen.set(f.said, sources.some((s) => Math.abs(s - f.value) <= 0.5 * 10 ** -places + 1e-9));
    }
    return { checked: seen.size, missing: [...seen].filter(([, ok]) => !ok).map(([said]) => said) };
  }

  /**
   * Runs one tool call on a connected MCP server. A tool that changes data runs only after the user approves it.
   * ctx: { question, confirmChange(tool, args, names of values the user never gave) -> true when the user agreed, onApproval(name, approved), signal }
   */
  /** Quoted titles in the answer that no tool returned word for word, for example a study title with one word changed. */
  function wrongTitles(answer, question, events) {
    const plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim();
    const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
    const known = plain([question, ...results(events).flatMap((e) => strings(e.result))].join(' | '));
    return [...answer.matchAll(/["“]([^"“”\n]{25,})["”]/g)].map((m) => m[1].trim()).filter((t) => !known.includes(plain(t)));
  }

  // Which tools can back a claim, and how the claim sounds in an answer.
  const SOURCES = [
    { claim: /\b(study|studies|published|research)\b|अध्ययन|शोध/i, from: ['search_studies', 'states_to_learn_from'], say: 'The answer speaks of studies, but no tool returned any in this run. Treat them as made up.' },
    { claim: /\btried\b|\bpractices? to (test|borrow)\b|\btest the practice\b/i, from: ['states_to_learn_from'], say: 'The answer says what was tried elsewhere, but the agent did not look that up in this run. Do not rely on it.' }
  ];
  /** Claims in the answer that need a source, when no tool that holds such a source was used. */
  function unsourced(answer, events) {
    const claims = sentences(answer).filter((s) => !/\b(no|not|never|none|without|didn't)\b|नहीं/i.test(s));
    return SOURCES.filter((k) => claims.some((s) => k.claim.test(s)) && !results(events).some((e) => k.from.includes(e.name))).map((k) => k.say);
  }

  async function runRemote(server, name, args, ctx) {
    const tool = server.tools.find((t) => t.name === name);
    const errors = Schema.checkAgainst(args, tool.input_schema);
    if (errors.length) return { ok: false, result: { error: `The input does not match the schema for ${name}: ${errors.join('; ')}. Fix this and call the tool again.` } };
    if (!tool.readOnly) {
      let events = ctx.events || [];
      const reader = args.decision_id && server.tools.find((t) => t.name === 'list_decisions' && t.readOnly);
      if (reader) { // The person must see what an id stands for, also when the agent never looked it up.
        const now = await server.call(reader.name, {}, ctx.signal);
        if (now.ok) events = [...events.filter((e) => e.name !== reader.name), { type: 'tool', name: reader.name, args: {}, ...now }];
      }
      const approved = await ctx.confirmChange(tool, args, { rows: compare(args, ctx.question || '', events), ...background(name, args, events) });
      ctx.onApproval(name, approved);
      if (!approved) return { ok: false, result: { error: 'The user declined this change. Nothing was changed. Do not try it again; carry on without it or ask what they want instead.' } };
    }
    return server.call(name, args, ctx.signal);
  }

  /**
   * Runs one tool call. Never throws: a failure comes back as { ok: false, result: { error } } so the model can correct itself.
   * ctx: { items, holidays, now, minScore, confirmReminder(reminder) -> true when the user agreed and it was saved }
   */
  async function run(name, args, ctx, offered = TOOLS) {
    const tool = TOOLS.find((t) => t.name === name);
    try {
      if (!tool) throw new ToolError(`There is no tool called "${name}". Available tools: ${offered.map((t) => t.name).join(', ')}.`);
      const errors = Schema.checkAgainst(args, tool.input_schema);
      if (errors.length) throw new ToolError(`The input does not match the schema for ${name}: ${errors.join('; ')}. Fix this and call the tool again.`);
      return { ok: true, result: await RUN[name](args, ctx) };
    } catch (e) {
      return { ok: false, result: { error: e instanceof ToolError ? e.message : `${name} failed: ${e.message}. Tell the user; do not guess the result.` } };
    }
  }

  const api = { TOOLS, run, runRemote, compare, background, checkNumbers, wrongTitles, unsourced, changes, toneNotes };
  if (isNode) module.exports = api;
  else root.GovToneAgentTools = api;
})(typeof self !== 'undefined' ? self : this);
