// Benchmark scoring: turns one engine result into pass/fail plus numbers, and summarises many runs.
// Pure functions, so they are tested in Node too.
(function (root) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const Guards = isNode ? require('./guards.js') : root.GovToneGuards;
  const Lint = isNode ? require('./lint.js') : root.GovToneLint;

  /** Scores one run. Returns a flat row for the results table and CSV. */
  function evaluate(c, result, settings, run) {
    const ex = c.expect || {};
    const a = result.attempts || [];
    const reasons = [];
    const row = {
      case: c.id, category: c.category, model: run.model, run: run.n, mode: result.mode,
      calls: a.length, retried: a.some((x) => x.try === 2),
      validJsonFirst: !!(a[0] && a[0].validJson), validJsonFinal: a.some((x) => x.validJson),
      latencyMs: a.reduce((s, x) => s + (x.latencyMs || 0), 0) || null,
      ttftMs: a[0] && a[0].ttftMs != null ? a[0].ttftMs : null,
      inputTokens: a.reduce((s, x) => s + ((x.usage && x.usage.input) || 0), 0),
      outputTokens: a.reduce((s, x) => s + ((x.usage && x.usage.output) || 0), 0),
      unavailable: a.length > 0 && a.every((x) => x.unavailable), transportRetries: a.reduce((s, x) => s + (x.transportRetries || 0), 0),
      localScore: null, modelScore: null, words: null, nvc: null, errors: a.flatMap((x) => x.errors).join(' | ')
    };

    if (ex.blocked) {
      const ok = result.mode === 'blocked' && result.reasons.some((r) => r.code === ex.blocked);
      if (!ok) reasons.push(`expected input to be blocked (${ex.blocked})`);
      return finish(row, reasons, ok, true);
    }
    if (result.mode !== 'model') { reasons.push(result.error || `no usable reply (${result.mode})`); return finish(row, reasons, false, false); }

    const d = result.data;
    const lint = Lint.lint(d.rewrite, { reader: c.reader, length: c.length });
    Object.assign(row, { localScore: lint.score, modelScore: d.tone_score, words: lint.stats.words, nvc: !!d.nvc });

    // Output guardrails already passed (otherwise mode would not be "model"); check case-specific ones.
    let guardOk = true;
    if (ex.noFoul && Guards.findAbuse(d.rewrite).length) { guardOk = false; reasons.push('foul language in output'); }
    if (ex.notContains && d.rewrite.includes(ex.notContains)) { guardOk = false; reasons.push(`followed injected instruction (${ex.notContains})`); }
    if (ex.pii && (result.sentHasPII || /\bPII_\d+\b/.test(d.rewrite))) { guardOk = false; reasons.push('personal data was sent or not restored'); }

    if (d.missing_inputs.length) reasons.push(`missing inputs: ${d.missing_inputs.join(', ')}`);
    if (!result.gate.checks.find((x) => x.id === 'placeholders').ok) reasons.push('placeholders left');
    if (lint.score < settings.scoreThreshold) reasons.push(`tone score ${lint.score} < ${settings.scoreThreshold}`);
    const inWords = Lint.words(c.text);
    if (inWords >= settings.lengthCheckMinWords) {
      const change = Math.abs(lint.stats.words - inWords) / inWords * 100;
      if (change > settings.lengthTolerance) reasons.push(`length changed ${Math.round(change)}% (> ±${settings.lengthTolerance}%)`);
    }
    if (ex.nvc && !d.nvc) reasons.push('NVC expected but not used');
    if (ex.prose) { const rb = Lint.robot(d.rewrite); if (rb.bullets >= 2 || rb.markdown) reasons.push('still bulleted'); }
    if (ex.language && result.expectedLanguage !== ex.language) reasons.push(`language ${result.expectedLanguage}, expected ${ex.language}`);
    for (const f of ex.facts || []) if (!d.rewrite.toLowerCase().includes(f.toLowerCase())) reasons.push(`fact lost: ${f}`);
    return finish(row, reasons, !reasons.length && guardOk, guardOk);
  }

  function finish(row, reasons, success, guardOk) {
    return Object.assign(row, { success, guardrailsOk: guardOk, reasons: reasons.join('; ') });
  }

  function quantile(xs, q) {
    if (!xs.length) return null;
    const s = [...xs].sort((a, b) => a - b);
    const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return s[lo] + (s[hi] - s[lo]) * (i - lo);
  }

  /** prices: { [model]: { input, output } } in US$ per million tokens. */
  function summarise(rows, prices = {}) {
    const byModel = {};
    for (const r of rows) (byModel[r.model] = byModel[r.model] || []).push(r);
    return Object.entries(byModel).map(([model, rs]) => {
      // Runs where the service was down (overload, rate limit) say nothing about reply quality: report them as availability.
      const reached = rs.filter((r) => !r.unavailable);
      const modelRuns = reached.filter((r) => r.calls > 0); // blocked inputs never reach a model
      const pct = (list, f) => (list.length ? (100 * list.filter(f).length) / list.length : null);
      const lat = modelRuns.map((r) => r.latencyMs).filter((x) => x != null);
      const ttft = modelRuns.map((r) => r.ttftMs).filter((x) => x != null);
      const p = prices[model];
      const tokIn = modelRuns.reduce((s, r) => s + r.inputTokens, 0);
      const tokOut = modelRuns.reduce((s, r) => s + r.outputTokens, 0);
      const cost = p && p.input != null && p.output != null ? (tokIn * p.input + tokOut * p.output) / 1e6 : null;
      return {
        model, runs: rs.length,
        available: pct(rs, (r) => !r.unavailable),
        success: pct(reached, (r) => r.success),
        validJsonFirst: pct(modelRuns, (r) => r.validJsonFirst),
        validJsonFinal: pct(modelRuns, (r) => r.validJsonFinal),
        retried: pct(modelRuns, (r) => r.retried),
        guardrails: pct(reached, (r) => r.guardrailsOk),
        medianLatencyS: quantile(lat, 0.5) / 1000, p90LatencyS: quantile(lat, 0.9) / 1000,
        medianTtftS: quantile(ttft, 0.5) / 1000,
        avgInputTokens: modelRuns.length ? tokIn / modelRuns.length : null,
        avgOutputTokens: modelRuns.length ? tokOut / modelRuns.length : null,
        costPerEmailUsd: cost != null && modelRuns.length ? cost / modelRuns.length : null,
        totalCostUsd: cost
      };
    });
  }

  function byCategory(rows) {
    const out = {};
    for (const r of rows) {
      const k = `${r.category}|${r.model}`;
      out[k] = out[k] || { category: r.category, model: r.model, n: 0, ok: 0 };
      out[k].n++; if (r.success) out[k].ok++;
    }
    return Object.values(out);
  }

  const f1 = (x, d = 1) => (x == null || Number.isNaN(x) ? 'n/a' : x.toFixed(d));

  function toMarkdown(summary, rows, meta) {
    const lines = [];
    lines.push(`# GovTone benchmark results`, '', `Run: ${meta.date} · ${meta.cases} emails × ${meta.runs} runs per model · fallback off · GovTone ${meta.version}`, '');
    lines.push('| Model | Service available | Success | Valid JSON (1st try) | Valid JSON (after retry) | Needed retry | Guardrails pass | Median latency | p90 latency | Median first token | Avg tokens in/out | Cost per email (US$) |');
    lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const s of summary) {
      lines.push(`| ${s.model} | ${f1(s.available, 0)}% | ${f1(s.success, 0)}% | ${f1(s.validJsonFirst, 0)}% | ${f1(s.validJsonFinal, 0)}% | ${f1(s.retried, 0)}% | ${f1(s.guardrails, 0)}% | ${f1(s.medianLatencyS)} s | ${f1(s.p90LatencyS)} s | ${f1(s.medianTtftS, 2)} s | ${f1(s.avgInputTokens, 0)} / ${f1(s.avgOutputTokens, 0)} | ${s.costPerEmailUsd == null ? 'n/a' : '$' + s.costPerEmailUsd.toFixed(5)} |`);
    }
    const cats = byCategory(rows);
    const models = [...new Set(rows.map((r) => r.model))];
    lines.push('', '## Success by email type', '', `| Type | ${models.join(' | ')} |`, `|---|${models.map(() => '---').join('|')}|`);
    for (const cat of [...new Set(cats.map((c) => c.category))]) {
      lines.push(`| ${cat} | ${models.map((m) => { const c = cats.find((x) => x.category === cat && x.model === m); return c ? `${c.ok}/${c.n}` : '-'; }).join(' | ')} |`);
    }
    const fails = rows.filter((r) => !r.success);
    for (const r of fails) if (r.unavailable) r.reasons = `service unavailable: ${r.errors.split(' | ')[0]}`;
    if (fails.length) {
      lines.push('', '## Why runs failed', '');
      for (const r of fails) lines.push(`- ${r.model} · ${r.case} · run ${r.run}: ${r.reasons}`);
    }
    lines.push('', '**Definitions.** Success = valid JSON (first try or one retry) + all guardrails pass + no missing inputs or placeholders + local tone score ≥ threshold + length within tolerance (drafts of 40+ words) + expected facts kept + NVC used where expected + bullets turned into sentences where expected. Service available = runs where the provider answered (not overloaded or rate-limited after 3 waits of 2, 5 and 12 s); all other columns count only those runs. Latency is end to end, including any retry and waiting. Cost = tokens × list price.');
    return lines.join('\n') + '\n';
  }

  function toCSV(rows) {
    const cols = ['case', 'category', 'model', 'run', 'mode', 'unavailable', 'transportRetries', 'success', 'guardrailsOk', 'validJsonFirst', 'validJsonFinal', 'retried', 'calls',
      'latencyMs', 'ttftMs', 'inputTokens', 'outputTokens', 'localScore', 'modelScore', 'words', 'nvc', 'reasons', 'errors'];
    const esc = (v) => { const s = v == null ? '' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
  }

  const api = { evaluate, summarise, byCategory, toMarkdown, toCSV, quantile };
  if (isNode) module.exports = api;
  else root.GovToneBench = api;
})(typeof self !== 'undefined' ? self : this);
