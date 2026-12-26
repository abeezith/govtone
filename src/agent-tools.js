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

  /** Numbers and dates the user never wrote. The approval card points them out, so an invented figure can't slip past. */
  function notFromUser(args, question) {
    const said = (question.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    return Object.entries(args).filter(([, v]) => {
      if (typeof v === 'number') return !said.includes(v);
      const date = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
      return !!date && !(question.includes(v) || (said.includes(+date[1]) && said.includes(+date[3])));
    }).map(([k]) => k);
  }

  /**
   * Runs one tool call on a connected MCP server. A tool that changes data runs only after the user approves it.
   * ctx: { question, confirmChange(tool, args, names of values the user never gave) -> true when the user agreed, onApproval(name, approved), signal }
   */
  async function runRemote(server, name, args, ctx) {
    const tool = server.tools.find((t) => t.name === name);
    const errors = Schema.checkAgainst(args, tool.input_schema);
    if (errors.length) return { ok: false, result: { error: `The input does not match the schema for ${name}: ${errors.join('; ')}. Fix this and call the tool again.` } };
    if (!tool.readOnly) {
      const approved = await ctx.confirmChange(tool, args, notFromUser(args, ctx.question || ''));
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

  const api = { TOOLS, run, runRemote, notFromUser, toneNotes };
  if (isNode) module.exports = api;
  else root.GovToneAgentTools = api;
})(typeof self !== 'undefined' ? self : this);
