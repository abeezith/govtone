// A small MCP client (Model Context Protocol, Streamable HTTP). It asks a server which tools it has and calls them.
// Each request stands alone, so there is no session to lose if the server restarts.
(function (root) {
  'use strict';

  const DEFAULT_URL = 'http://127.0.0.1:8000/mcp';
  const VERSION = '2025-11-25';
  const TRIES = 3;

  class McpError extends Error {
    constructor(message, unreachable) { super(message); this.unreachable = !!unreachable; }
  }

  async function connect({ url = DEFAULT_URL, key, wait = 700, timeoutMs = 60000 }) {
    if (!key) throw new McpError('Add an access key from the server\'s .env file.');
    let nextId = 1;

    async function send(method, params, signal) {
      const limit = AbortSignal.timeout(timeoutMs);
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${key}`, 'mcp-protocol-version': VERSION },
          body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
          signal: signal ? AbortSignal.any([signal, limit]) : limit
        });
      } catch (e) {
        if (signal && signal.aborted) throw e;
        throw new McpError(limit.aborted ? 'The server took too long to answer.' : `The server at ${new URL(url).host} is not running or can't be reached.`, true);
      }
      if (res.status === 401) throw new McpError('The server does not know this access key. Copy it again from the server\'s .env file.');
      if (res.status === 403) throw new McpError('The server refused this extension. Start it with python server.py, which allows Chrome extensions.');
      if (!res.ok) throw new McpError(`The server answered with status ${res.status}.`, res.status >= 500);
      const msg = await res.json();
      if (msg.error) throw new McpError(msg.error.message);
      return msg.result;
    }

    const hello = await send('initialize', { protocolVersion: VERSION, capabilities: {}, clientInfo: { name: 'govtone', version: '0.8.5' } });
    const { tools } = await send('tools/list', {});

    // Shown to the user only. The server checks the key on every call, whatever this says.
    let access = '';
    try {
      const res = await fetch(new URL('/access', url), { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(5000) });
      const said = res.ok ? (await res.json()).access : '';
      if (said === 'lead' || said === 'viewer') access = said;
    } catch { /* an older server can't say */ }

    const list = tools.map((t) => ({
      name: t.name, title: t.title || t.name, description: t.description || t.name,
      input_schema: { ...t.inputSchema, properties: t.inputSchema.properties || {}, required: t.inputSchema.required || [] },
      // A tool counts as safe only when the server says so. Anything else needs the user's approval.
      readOnly: !!(t.annotations && t.annotations.readOnlyHint === true)
    }));

    /** Returns { ok, result, openUrl? }. Never throws, except when the user stops the run. */
    async function call(name, args, signal) {
      const tool = list.find((t) => t.name === name);
      for (let attempt = 1; ; attempt++) {
        try {
          const r = await send('tools/call', { name, arguments: args }, signal);
          const text = (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
          if (r.isError) return { ok: false, result: { error: text } };
          // A page drawn with Prefab is for the user's eyes. The model gets only the short text about it.
          const isPage = r.structuredContent && r.structuredContent.$prefab;
          const link = r._meta && r._meta.open_url;
          const ours = typeof link === 'string' && link.startsWith(`${new URL(url).origin}/dashboard/`);
          return { ok: true, result: r.structuredContent && !isPage ? r.structuredContent : { message: text }, ...(ours ? { openUrl: link } : {}) };
        } catch (e) {
          if (signal && signal.aborted) throw e;
          if (!(e instanceof McpError)) return { ok: false, result: { error: `${name} failed: ${e.message}. Tell the user; do not guess the result.` } };
          if (!e.unreachable) return { ok: false, result: { error: `${e.message} Tell the user; do not guess the result.` } };
          // Reading again is harmless. Writing again could save the same thing twice, so check first.
          if (!tool.readOnly) return { ok: false, result: { error: `${e.message} It is not known whether the change was saved. Read the data to check before you try again.` } };
          if (attempt === TRIES) return { ok: false, result: { error: `${e.message} Tried ${TRIES} times. Tell the user to start the server again; do not guess the result.` } };
          await new Promise((r) => setTimeout(r, wait * attempt));
        }
      }
    }

    return { name: hello.serverInfo.name, access, instructions: hello.instructions || '', tools: list, call };
  }

  const api = { connect, DEFAULT_URL, McpError };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneMcp = api;
})(typeof self !== 'undefined' ? self : this);
