// The JSON shape every rewrite must follow, and a small validator.
// The API can constrain the shape, but we validate every reply anyway:
// schemas can't express everything (for example, 0 to 100), and the model or network can still fail.
(function (root) {
  'use strict';

  const str = { type: 'string' };
  const NVC = {
    type: 'object',
    additionalProperties: false,
    required: ['observation', 'feeling', 'need', 'request'],
    properties: { observation: str, feeling: str, need: str, request: str }
  };

  // Field order matters: "rewrite" comes first so it streams first.
  const SCHEMA = {
    type: 'object',
    additionalProperties: false,
    required: ['rewrite', 'changes', 'tone_score', 'facts_kept', 'missing_inputs', 'nvc', 'nvc_reason'],
    properties: {
      rewrite: str,
      changes: {
        type: 'array',
        items: { type: 'object', additionalProperties: false, required: ['what', 'why'], properties: { what: str, why: str } }
      },
      tone_score: { type: 'integer' },
      facts_kept: { type: 'array', items: str },
      missing_inputs: { type: 'array', items: str },
      nvc: { anyOf: [NVC, { type: 'null' }] },
      nvc_reason: str
    }
  };

  // Gemini takes an OpenAPI-style schema: no anyOf-with-null, uses "nullable" and "propertyOrdering".
  function toGemini(s) {
    if (s.anyOf) {
      const nonNull = s.anyOf.filter((x) => x.type !== 'null');
      const g = toGemini(nonNull[0]);
      if (nonNull.length < s.anyOf.length) g.nullable = true;
      return g;
    }
    const g = { type: s.type.toUpperCase() };
    if (s.description) g.description = s.description;
    if (s.enum) g.enum = s.enum.slice();
    if (s.type === 'object') {
      g.properties = {};
      for (const [k, v] of Object.entries(s.properties)) g.properties[k] = toGemini(v);
      if (s.required && s.required.length) g.required = s.required.slice();
      g.propertyOrdering = Object.keys(s.properties);
    }
    if (s.type === 'array') g.items = toGemini(s.items);
    return g;
  }

  function typeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    if (Number.isInteger(v)) return 'integer';
    return typeof v;
  }

  function check(v, s, path, errors) {
    if (s.anyOf) {
      for (const alt of s.anyOf) {
        const e = [];
        check(v, alt, path, e);
        if (!e.length) return;
      }
      errors.push(`${path} does not match any allowed shape`);
      return;
    }
    const t = typeOf(v);
    const ok = t === s.type || (s.type === 'number' && t === 'integer');
    if (!ok) { errors.push(`${path} should be ${s.type}, got ${t}`); return; }
    if (s.enum && !s.enum.includes(v)) errors.push(`${path} should be one of ${s.enum.join(', ')}; got "${v}"`);
    if (s.type === 'object') {
      for (const k of s.required || []) if (!(k in v)) errors.push(`${path}.${k} is missing`);
      for (const k of Object.keys(v)) {
        if (!s.properties[k]) { if (s.additionalProperties === false) errors.push(`${path}.${k} is not allowed`); continue; }
        check(v[k], s.properties[k], `${path}.${k}`, errors);
      }
    }
    if (s.type === 'array') v.forEach((x, i) => check(x, s.items, `${path}[${i}]`, errors));
  }

  /** Parse and validate a raw reply. Returns { ok, data, errors }. */
  function validate(raw) {
    let data;
    try { data = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) {
      return { ok: false, data: null, errors: [`Reply is not valid JSON: ${e.message}`] };
    }
    const errors = [];
    check(data, SCHEMA, '$', errors);
    if (!errors.length) {
      // Rules the schema itself can't express.
      if (!data.rewrite.trim()) errors.push('$.rewrite is empty');
      if (data.tone_score < 0 || data.tone_score > 100) errors.push('$.tone_score must be from 0 to 100');
      if (data.nvc) for (const k of NVC.required) if (!data.nvc[k].trim()) errors.push(`$.nvc.${k} is empty`);
    }
    return { ok: !errors.length, data: errors.length ? null : data, errors };
  }

  /** Checks a value against any schema (used for the agent's tool inputs). Returns a list of errors. */
  function checkAgainst(value, schema) {
    const errors = [];
    check(value, schema, 'input', errors);
    return errors;
  }

  const api = { SCHEMA, toGemini, validate, checkAgainst };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneSchema = api;
})(typeof self !== 'undefined' ? self : this);
