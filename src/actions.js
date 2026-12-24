// Reads action items pasted from Meeting Ledger (either Copy button) and does the date maths. No network, no model.
(function (root) {
  'use strict';

  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const MON = Object.keys(MONTHS).join('|');
  // The same dates every year. Other holidays differ by state and year, so the user adds them in the panel.
  const NATIONAL_HOLIDAYS = { '01-26': 'Republic Day', '08-15': 'Independence Day', '10-02': 'Gandhi Jayanti', '12-25': 'Christmas' };

  const pad = (n) => String(n).padStart(2, '0');
  // Dates are kept at noon, so adding days never slips across a clock change.
  const day = (y, m, d) => new Date(y, m, d, 12);
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => day(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekday = (d) => DAY_NAMES[d.getDay()];

  /** 'YYYY-MM-DD' -> Date, or null when it is not a real calendar date (2026-02-30). */
  function fromISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
    if (!m) return null;
    const d = day(+m[1], +m[2] - 1, +m[3]);
    return iso(d) === m[0] ? d : null;
  }

  function dayMonth(t) {
    let x = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MON})[a-z]*\\.?(?:,?\\s+(\\d{4}))?`, 'i').exec(t);
    if (x) return { d: +x[1], m: MONTHS[x[2].toLowerCase()], y: x[3] && +x[3] };
    x = new RegExp(`\\b(${MON})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, 'i').exec(t);
    return x ? { d: +x[2], m: MONTHS[x[1].toLowerCase()], y: x[3] && +x[3] } : null;
  }

  /** Meeting dates have no year. A meeting is in the past, so take the latest year that is not after today. */
  function meetingDate(text, today) {
    // The title can hold a date too ("Review of 10 Dec data, 14 Dec"). The meeting's own date comes last.
    const all = String(text || '').match(new RegExp(`\\b\\d{1,2}\\s+(?:${MON})[a-z]*(?:\\s+\\d{4})?`, 'gi'));
    const x = dayMonth(all ? all[all.length - 1] : String(text || ''));
    if (!x) return null;
    if (x.y) return day(x.y, x.m, x.d);
    const d = day(today.getFullYear(), x.m, x.d);
    return d > addDays(today, 1) ? day(today.getFullYear() - 1, x.m, x.d) : d;
  }

  /** Turns "Fri 18 Dec", "Friday", "tomorrow" or "next week" into a date, counted from the meeting date (same rules as Meeting Ledger). */
  function dueDate(text, base) {
    const t = String(text || '').toLowerCase().trim();
    const exact = fromISO((/\b\d{4}-\d{2}-\d{2}\b/.exec(t) || [])[0]);
    if (exact) return exact;
    const x = dayMonth(t);
    if (x) {
      if (x.y) return day(x.y, x.m, x.d);
      const d = day(base.getFullYear(), x.m, x.d);
      return d < addDays(base, -60) ? day(base.getFullYear() + 1, x.m, x.d) : d;
    }
    if (/\btoday\b|\beod\b|end of (the )?day/.test(t)) return base;
    if (/\btomorrow\b/.test(t)) return addDays(base, 1);
    if (/\bnext week\b/.test(t)) return addDays(base, 7);
    if (/end of (the )?week|\bthis week\b/.test(t)) return addDays(base, (5 - base.getDay() + 7) % 7);
    if (/end of (the )?month|\bthis month\b/.test(t)) return day(base.getFullYear(), base.getMonth() + 1, 0);
    const w = /\b(sun|mon|tue|wed|thu|fri|sat)(?:day|s|sday|nesday|rs|r|rsday|urday)?\b/.exec(t);
    if (w) return addDays(base, (DAYS.indexOf(w[1]) - base.getDay() + 7) % 7 || 7);
    return null;
  }

  /**
   * Parses pasted text into { items: [{ id, owner, task, done, due_text, due_date, meeting }], unread: [lines] }.
   * Accepts "[ ] Owner: task (due Friday) · Meeting, 14 Dec" (Action items tab)
   * and a "Meeting (14 Dec, 10:30)" heading followed by "[ ] Owner: task (Friday)" (one meeting).
   */
  function parse(text, now = new Date()) {
    const today = day(now.getFullYear(), now.getMonth(), now.getDate());
    const items = [], unread = [];
    let heading = '', headingUsed = true;
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const box = /^(?:[-*]\s*)?\[([ xX]?)\]\s*(.+)$/.exec(line);
      if (!box) {
        if (!headingUsed) unread.push(heading); // two headings in a row: the first was not a meeting title
        heading = line; headingUsed = false;
        continue;
      }
      headingUsed = true;
      let rest = box[2], meeting = heading, due = '';
      const dot = rest.lastIndexOf(' · ');
      if (dot > 0) { meeting = rest.slice(dot + 3).trim(); rest = rest.slice(0, dot).trim(); }
      const base = meetingDate(meeting, today) || today;
      const paren = /\s*\((due\s+)?([^()]*)\)\s*$/i.exec(rest);
      // Without the word "due", brackets may be part of the task ("send the data (HMIS)"), so they must read as a date.
      if (paren && (paren[1] || dueDate(paren[2], base))) { due = paren[2].trim(); rest = rest.slice(0, paren.index); }
      const who = /^([^:]{1,60}):\s+(.+)$/.exec(rest);
      const d = due ? dueDate(due, base) : null;
      items.push({
        id: `A${items.length + 1}`,
        owner: who ? who[1].trim() : 'Unassigned',
        task: (who ? who[2] : rest).trim(),
        done: /x/i.test(box[1]),
        due_text: due || null,
        due_date: d ? iso(d) : null,
        meeting: meeting || null
      });
    }
    if (!headingUsed) unread.push(heading);
    return { items, unread };
  }

  /**
   * Days off typed by the user, separated by commas or new lines: a date ("2026-11-08 Diwali"), a weekday that is off
   * every week ("Saturday"), or a fixed holiday by name ("Christmas", already skipped).
   * Returns { map, errors }. The map's keys are dates, or 'sat' for a weekly day off.
   */
  function parseHolidays(text) {
    const map = {}, errors = [];
    const fixed = Object.values(NATIONAL_HOLIDAYS).map((n) => n.toLowerCase());
    for (const entry of String(text || '').split(/[\r\n,;]+/).map((l) => l.trim()).filter(Boolean)) {
      const m = /^(\S+)\s*(.*)$/.exec(entry);
      const w = /^(sun|mon|tues|wednes|thurs|fri|satur)days?$/i.exec(entry);
      if (fromISO(m[1])) map[m[1]] = m[2] || 'Holiday';
      else if (w) { const i = DAYS.indexOf(w[1].slice(0, 3).toLowerCase()); map[DAYS[i]] = DAY_NAMES[i]; }
      else if (!fixed.includes(entry.toLowerCase())) errors.push(entry);
    }
    // With no working day left, the search for the next one would never end.
    if (DAYS.slice(1).every((d) => map[d])) errors.push('every day of the week is marked as off');
    return { map, errors };
  }

  // The working week is Monday to Saturday, unless the user marked another weekday as off.
  /** Why a date is not a working day, or null when it is one. */
  function dayOff(d, extra = {}) {
    const key = iso(d);
    return extra[key] || NATIONAL_HOLIDAYS[key.slice(5)] || (d.getDay() === 0 ? 'Sunday' : extra[DAYS[d.getDay()]] || null);
  }

  function nextWorkingDay(d, extra) {
    let x = addDays(d, 1);
    while (dayOff(x, extra)) x = addDays(x, 1);
    return x;
  }

  /** Working days after the due date, up to and including today. Due Friday, today Monday = 2 (Saturday and Monday). */
  function workingDaysLate(due, today, extra = {}) {
    let late = 0, calendar = 0, sundays = 0;
    const holidays = [];
    for (let d = addDays(due, 1); iso(d) <= iso(today); d = addDays(d, 1)) {
      calendar++;
      const off = dayOff(d, extra);
      if (!off) late++;
      else if (d.getDay() === 0) sundays++;
      else holidays.push(`${iso(d)} ${off}`);
    }
    return { working_days_late: late, calendar_days_late: calendar, sundays_skipped: sundays, holidays_skipped: holidays };
  }

  const api = { parse, parseHolidays, dueDate, meetingDate, workingDaysLate, dayOff, nextWorkingDay, fromISO, iso, day, addDays, weekday };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneActions = api;
})(typeof self !== 'undefined' ? self : this);
