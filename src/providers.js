// Model providers. Each streams a JSON reply and reports text, timing and token usage.
// Plain fetch with Server-Sent Events (SSE), so the extension needs no build step or SDK.
(function (root) {
  'use strict';

  const schemaApi = typeof module !== 'undefined' && module.exports ? require('./schema.js') : root.GovToneSchema;

  const CLAUDE_URL = 'https://api.anthropic.com/v1/messages';
  const GEMINI_URL = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;

  class ProviderError extends Error {
    constructor(message, { status, retryable, transient } = {}) {
      super(message); this.status = status; this.retryable = !!retryable;
      // Transient = the service, not the reply, failed (overload, rate limit, network). Waiting and resending helps.
      this.transient = transient !== undefined ? !!transient : [429, 500, 502, 503, 504, 529].includes(status);
    }
  }

  /** Reads an SSE response body and calls onEvent(parsedJson) for each "data:" line. */
  async function readSSE(res, onEvent) {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      // Gemini ends lines with \r\n, Claude with \n. Normalise, or Gemini events are never split out.
      buf = (buf + dec.decode(value, { stream: true })).replace(/\r\n?/g, '\n');
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        handle(buf.slice(0, i));
        buf = buf.slice(i + 2);
      }
    }
    if (buf.trim()) handle(buf); // last event without a trailing blank line
    function handle(chunk) {
      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const d = line.slice(5).trim();
        if (d && d !== '[DONE]') onEvent(JSON.parse(d));
      }
    }
  }

  async function failFromResponse(res, who) {
    const body = await res.json().catch(() => ({}));
    const msg = (body.error && body.error.message) || res.statusText;
    if (res.status === 401 || res.status === 403) throw new ProviderError(`${who} rejected the API key. Check it in settings.`, { status: res.status });
    if (res.status === 404) throw new ProviderError(`${who} does not know this model: ${msg}`, { status: 404 });
    if (res.status === 429) {
      // Gemini says how long to wait (error.details[].retryDelay = "37s"); Claude sends a retry-after header.
      const d = ((body.error && body.error.details) || []).map((x) => x.retryDelay).find(Boolean);
      const secs = parseFloat(d || res.headers.get('retry-after') || '');
      const e = new ProviderError(`${who} rate limit reached. Wait a minute and try again.`, { status: 429, retryable: true });
      if (secs > 0) e.retryAfterMs = Math.min(secs, 90) * 1000 + 1000;
      throw e;
    }
    if (res.status === 503 || res.status === 529) throw new ProviderError(`${who} is overloaded right now (${res.status}). ${msg}`, { status: res.status, retryable: true });
    throw new ProviderError(`${who} error ${res.status}: ${msg}`, { status: res.status, retryable: res.status >= 500 });
  }

  /**
   * messages: [{role:'user'|'assistant', content:string}]
   * Returns { text, model, usage:{input, output}, ttftMs, latencyMs, stop }
   */
  async function claude({ key, model, system, messages, onText, signal }) {
    if (!key) throw new ProviderError('Add your Claude API key in GovTone settings.');
    const t0 = performance.now();
    const body = {
      model,
      max_tokens: 4000,
      stream: true,
      system,
      messages,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: schemaApi.SCHEMA } }
    };
    const headers = {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true'
    };
    // Opus and Sonnet can retry a declined request on another model server-side. Haiku has no server-side fallback.
    if (!/haiku/.test(model)) { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }

    const res = await fetch(CLAUDE_URL, { method: 'POST', headers, body: JSON.stringify(body), signal });
    if (!res.ok) await failFromResponse(res, 'Claude');
    let text = '', ttftMs = null, stop = null, used = model;
    const usage = { input: 0, output: 0 };
    await readSSE(res, (ev) => {
      if (ev.type === 'message_start') { usage.input = ev.message.usage.input_tokens || 0; used = ev.message.model || model; }
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') {
        if (ttftMs === null) ttftMs = performance.now() - t0;
        text += ev.delta.text;
        if (onText) onText(text);
      }
      if (ev.type === 'message_delta') { stop = ev.delta.stop_reason; usage.output = ev.usage.output_tokens || usage.output; }
      if (ev.type === 'error') throw new ProviderError(`Claude stream error: ${ev.error && ev.error.message}`, { retryable: true });
    });
    if (stop === 'refusal') throw new ProviderError('Claude declined to rewrite this draft.');
    if (stop === 'max_tokens') throw new ProviderError('The reply was cut off before it finished.', { retryable: true });
    return { text, model: used, usage, ttftMs, latencyMs: performance.now() - t0, stop };
  }

  async function gemini({ key, model, system, messages, onText, signal }) {
    if (!key) throw new ProviderError('Add your Gemini API key in GovTone settings.');
    const t0 = performance.now();
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { responseMimeType: 'application/json', responseSchema: schemaApi.toGemini(schemaApi.SCHEMA), maxOutputTokens: 8192, // thinking tokens count against this on Gemini
        // A tone rewrite needs little reasoning. Default (dynamic) thinking made Flash take minutes per email.
        thinkingConfig: { thinkingBudget: 512 } }
    };
    const send = () => fetch(GEMINI_URL(model), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal
    });
    let res = await send();
    if (res.status === 400) {
      // Some Gemini models reject a thinking budget: resend once without it.
      const msg = await res.clone().text().catch(() => '');
      if (/thinking/i.test(msg)) { delete body.generationConfig.thinkingConfig; res = await send(); }
    }
    if (!res.ok) await failFromResponse(res, 'Gemini');
    let text = '', ttftMs = null, stop = null, used = model;
    const usage = { input: 0, output: 0 };
    await readSSE(res, (ev) => {
      if (ev.error) throw new ProviderError(`Gemini stream error: ${ev.error.message}`, { retryable: true });
      const cand = ev.candidates && ev.candidates[0];
      const parts = (cand && cand.content && cand.content.parts) || [];
      for (const p of parts) {
        if (p.thought || typeof p.text !== 'string') continue;
        if (ttftMs === null) ttftMs = performance.now() - t0;
        text += p.text;
        if (onText) onText(text);
      }
      if (cand && cand.finishReason) stop = cand.finishReason;
      if (ev.modelVersion) used = ev.modelVersion;
      if (ev.usageMetadata) {
        usage.input = ev.usageMetadata.promptTokenCount || 0;
        // Thinking tokens are billed as output.
        usage.output = (ev.usageMetadata.candidatesTokenCount || 0) + (ev.usageMetadata.thoughtsTokenCount || 0);
      }
    });
    if (!text && !stop) throw new ProviderError('Gemini closed the stream without a reply.', { retryable: true, transient: true });
    if (stop === 'SAFETY' || stop === 'PROHIBITED_CONTENT') throw new ProviderError('Gemini declined to rewrite this draft.');
    if (stop === 'MAX_TOKENS') throw new ProviderError('The reply was cut off before it finished.', { retryable: true });
    return { text, model: used, usage, ttftMs, latencyMs: performance.now() - t0, stop };
  }

  const api = { claude, gemini, readSSE, ProviderError };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneProviders = api;
})(typeof self !== 'undefined' ? self : this);
