/* frontend/diagnostic.js — Cerberus minimal diagnostic shell.
   Connects to the live sidecar SSE stream (/api/channels/events) and renders raw agent states,
   active tool calls, pending approvals (with live consent actions), and the raw SSE event feed. */
(function () {
  'use strict';

  const MAX_EVENTS = 250;
  const MAX_TOOLS = 60;

  const state = {
    agents: new Map(),       // agentId -> { agentId, runId, status, model, trigger, turns, usd, reasoning, waiting, lastError, updatedAt }
    tools: new Map(),        // callId -> { callId, agentId, runId, name, argsSummary, status, ok, isError, ms, startedAt }
    approvals: new Map(),    // promptId -> { promptId, runId, agentId, tool, scope, argsSummary, createdAt }
    events: [],              // [{ ts, name, payload }]
    cursor: '',
    es: null,
    reconnectTimer: null
  };

  const el = {
    healthPill: document.getElementById('health-pill'),
    ssePill: document.getElementById('sse-pill'),
    cursorLabel: document.getElementById('cursor-label'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnReconnect: document.getElementById('btn-reconnect'),
    btnClear: document.getElementById('btn-clear'),
    streamFilter: document.getElementById('stream-filter'),
    agentCount: document.getElementById('agent-count'),
    agentsBody: document.getElementById('agents-body'),
    toolCount: document.getElementById('tool-count'),
    toolsBody: document.getElementById('tools-body'),
    approvalCount: document.getElementById('approval-count'),
    approvalsBody: document.getElementById('approvals-body'),
    permissionsMeta: document.getElementById('permissions-meta'),
    eventCount: document.getElementById('event-count'),
    streamBody: document.getElementById('stream-body')
  };

  function apiToken() {
    return String(window.__CERBERUS_API_TOKEN__ || window.__STARNET_API_TOKEN__ || '');
  }

  function apiBase() {
    return String(window.__CERBERUS_API__ || window.__STARNET_API__ || '');
  }

  async function apiFetch(path, opts) {
    const o = Object.assign({}, opts);
    const headers = Object.assign({}, o.headers || {});
    const tok = apiToken();
    if (tok) headers['X-Cerberus-Token'] = tok;
    if (o.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    o.headers = headers;
    return fetch(apiBase() + path, o);
  }

  function fmtTime(ms) {
    const d = new Date(ms || Date.now());
    return d.toTimeString().slice(0, 8);
  }

  function setPill(node, text, cls) {
    node.textContent = text;
    node.className = 'pill ' + cls;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function makeEl(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }

  function statusTagClass(status) {
    const s = String(status || '').toLowerCase();
    if (s === 'running' || s === 'working' || s === 'in_flight') return 'tag-running';
    if (s === 'done' || s === 'ok' || s === 'succeeded') return 'tag-done';
    if (s === 'waiting' || s === 'pending' || s === 'paused') return 'tag-waiting';
    if (s === 'error' || s === 'failed' || s === 'refused') return 'tag-error';
    return '';
  }

  function renderAgents() {
    const list = Array.from(state.agents.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    el.agentCount.textContent = String(list.length);
    clearNode(el.agentsBody);
    if (!list.length) {
      el.agentsBody.classList.add('empty');
      el.agentsBody.textContent = 'No active agents reported.';
      return;
    }
    el.agentsBody.classList.remove('empty');
    for (const a of list) {
      const card = makeEl('div', 'card');
      const row = makeEl('div', 'card-row');
      row.appendChild(makeEl('span', 'card-title', a.agentId));
      row.appendChild(makeEl('span', 'tag ' + statusTagClass(a.status), a.status || 'idle'));
      card.appendChild(row);
      const parts = [];
      if (a.runId) parts.push('run=' + a.runId);
      if (a.model) parts.push('model=' + a.model);
      if (a.trigger) parts.push('trigger=' + a.trigger);
      if (typeof a.turns === 'number') parts.push('turns=' + a.turns);
      if (typeof a.usd === 'number') parts.push('usd=$' + a.usd.toFixed(4));
      if (a.reasoning) parts.push('reasoning=on');
      if (a.waiting) parts.push('waiting=' + a.waiting);
      if (a.lastError) parts.push('error=' + a.lastError);
      card.appendChild(makeEl('div', 'card-meta', parts.join(' · ') || '—'));
      el.agentsBody.appendChild(card);
    }
  }

  function renderTools() {
    const list = Array.from(state.tools.values())
      .sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))
      .slice(0, MAX_TOOLS);
    el.toolCount.textContent = String(list.length);
    clearNode(el.toolsBody);
    if (!list.length) {
      el.toolsBody.classList.add('empty');
      el.toolsBody.textContent = 'No active or recent tool calls.';
      return;
    }
    el.toolsBody.classList.remove('empty');
    for (const t of list) {
      const card = makeEl('div', 'card');
      const row = makeEl('div', 'card-row');
      row.appendChild(makeEl('span', 'card-title', t.name || t.callId));
      const label = t.status === 'running' ? 'running' : (t.ok ? 'ok' : 'error');
      row.appendChild(makeEl('span', 'tag ' + statusTagClass(label), label + (t.ms != null ? ' ' + Math.round(t.ms) + 'ms' : '')));
      card.appendChild(row);
      const meta = [
        'agent=' + (t.agentId || '—'),
        'call=' + (t.callId || '—'),
        t.argsSummary ? 'args=' + t.argsSummary : ''
      ].filter(Boolean).join(' · ');
      card.appendChild(makeEl('div', 'card-meta', meta));
      el.toolsBody.appendChild(card);
    }
  }

  async function sendConsent(promptId, runId, decision) {
    try {
      const res = await apiFetch('/api/consent', {
        method: 'POST',
        body: JSON.stringify({ promptId, runId: runId || '', decision })
      });
      if (res.ok) {
        state.approvals.delete(promptId);
        renderApprovals();
      }
    } catch (_) {}
  }

  function renderApprovals() {
    const list = Array.from(state.approvals.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    el.approvalCount.textContent = String(list.length);
    clearNode(el.approvalsBody);
    if (!list.length) {
      el.approvalsBody.classList.add('empty');
      el.approvalsBody.textContent = 'No pending approvals.';
      return;
    }
    el.approvalsBody.classList.remove('empty');
    for (const p of list) {
      const card = makeEl('div', 'card');
      const row = makeEl('div', 'card-row');
      row.appendChild(makeEl('span', 'card-title', (p.tool || 'approval') + ' (' + (p.scope || '—') + ')'));
      row.appendChild(makeEl('span', 'tag tag-waiting', 'pending'));
      card.appendChild(row);
      card.appendChild(makeEl('div', 'card-meta', 'agent=' + (p.agentId || '—') + ' · prompt=' + p.promptId + (p.argsSummary ? ' · ' + p.argsSummary : '')));

      const actions = makeEl('div', 'actions');
      for (const [label, decision, cls] of [
        ['Allow Once', 'once', 'btn btn-sm btn-ok'],
        ['Session', 'session', 'btn btn-sm btn-ok'],
        ['Always', 'always', 'btn btn-sm btn-ok'],
        ['Deny', 'deny', 'btn btn-sm btn-err']
      ]) {
        const b = makeEl('button', cls, label);
        b.type = 'button';
        b.addEventListener('click', () => sendConsent(p.promptId, p.runId, decision));
        actions.appendChild(b);
      }
      card.appendChild(actions);
      el.approvalsBody.appendChild(card);
    }
  }

  function renderStream() {
    const q = String(el.streamFilter.value || '').trim().toLowerCase();
    const filtered = q ? state.events.filter(e => e.name.toLowerCase().includes(q)) : state.events;
    el.eventCount.textContent = String(filtered.length);
    clearNode(el.streamBody);
    if (!filtered.length) {
      el.streamBody.classList.add('empty');
      el.streamBody.textContent = q ? 'No events match filter.' : 'Waiting for SSE frames on /api/channels/events…';
      return;
    }
    el.streamBody.classList.remove('empty');
    for (let i = filtered.length - 1; i >= 0; i--) {
      const ev = filtered[i];
      const line = makeEl('div', 'log-line');
      line.appendChild(makeEl('span', 'log-ts', fmtTime(ev.ts)));
      line.appendChild(makeEl('span', 'log-name', ev.name));
      line.appendChild(makeEl('span', 'log-payload', JSON.stringify(ev.payload)));
      el.streamBody.appendChild(line);
    }
  }

  function upsertAgent(agentId, patch) {
    const id = String(agentId || 'agent');
    const prev = state.agents.get(id) || { agentId: id, status: 'idle' };
    state.agents.set(id, Object.assign(prev, patch, { updatedAt: Date.now() }));
    renderAgents();
  }

  function handleBusEvent(name, payload) {
    const p = payload || {};
    state.events.push({ ts: Date.now(), name, payload: p });
    if (state.events.length > MAX_EVENTS) state.events.shift();
    renderStream();

    if (name === 'agent.run.start') {
      upsertAgent(p.agentId, {
        runId: p.runId, status: 'running', model: p.model, trigger: p.trigger,
        reasoning: false, waiting: '', lastError: ''
      });
    } else if (name === 'agent.run.end') {
      upsertAgent(p.agentId, {
        runId: p.runId, status: p.outcome || p.reason || 'done',
        turns: p.turns, usd: p.usd, reasoning: false, waiting: ''
      });
    } else if (name === 'agent.run.error') {
      upsertAgent(p.agentId, {
        runId: p.runId, status: 'error', lastError: p.message || p.failureCode || 'error'
      });
    } else if (name === 'agent.reasoning') {
      upsertAgent(p.agentId, { runId: p.runId, reasoning: !!p.on });
    } else if (name === 'agent.waiting') {
      upsertAgent(p.agentId, { runId: p.runId, waiting: p.phase + ' (' + Math.round((p.sinceMs || 0) / 1000) + 's)' });
    } else if (name === 'agent.cost') {
      upsertAgent(p.agentId, { runId: p.runId, usd: p.usd, model: p.model });
    } else if (name === 'agent.tool_call') {
      state.tools.set(p.callId, {
        callId: p.callId, agentId: p.agentId, runId: p.runId, name: p.name,
        argsSummary: p.argsSummary || '', status: 'running', startedAt: Date.now()
      });
      renderTools();
    } else if (name === 'agent.tool_result') {
      const prev = state.tools.get(p.callId) || { callId: p.callId, agentId: p.agentId, runId: p.runId, name: p.callId, startedAt: Date.now() };
      state.tools.set(p.callId, Object.assign(prev, { status: 'done', ok: !!p.ok, isError: !!p.isError, ms: p.ms }));
      renderTools();
    } else if (name === 'crew.tool_step') {
      const prev = state.tools.get(p.callId) || { callId: p.callId, agentId: p.agentId, runId: p.runId, name: p.name, startedAt: Date.now() };
      if (p.phase === 'call') {
        state.tools.set(p.callId, Object.assign(prev, { status: 'running', argsSummary: p.argsSummary || '' }));
      } else {
        state.tools.set(p.callId, Object.assign(prev, { status: 'done', ok: !!p.ok, isError: !!p.isError, ms: p.ms }));
      }
      renderTools();
    } else if (name === 'permission.prompt') {
      state.approvals.set(p.promptId, {
        promptId: p.promptId, runId: p.runId || '', agentId: p.agentId,
        tool: p.tool, scope: p.scope, argsSummary: p.argsSummary || '', createdAt: Date.now()
      });
      renderApprovals();
      apiFetch('/api/consent/ack', {
        method: 'POST',
        body: JSON.stringify({ promptId: p.promptId, runId: p.runId || '' })
      }).catch(() => {});
    } else if (name === 'permission.response') {
      state.approvals.delete(p.promptId);
      renderApprovals();
    }
  }

  async function pollSnapshots() {
    try {
      const h = await fetch(apiBase() + '/api/health');
      const txt = await h.text();
      setPill(el.healthPill, 'HEALTH: ' + (h.ok ? txt.trim().toUpperCase() : 'ERR ' + h.status), h.ok ? 'pill-ok' : 'pill-err');
    } catch (_) {
      setPill(el.healthPill, 'HEALTH: UNREACHABLE', 'pill-err');
    }

    try {
      const ov = await apiFetch('/api/overseer');
      if (ov.ok) {
        const data = await ov.json();
        const workers = Array.isArray(data && data.workers) ? data.workers : [];
        for (const w of workers) {
          upsertAgent(w.agentId || w.id, {
            runId: w.runId,
            status: w.working ? 'running' : (w.status || 'idle'),
            lastError: w.failure || ''
          });
        }
      }
    } catch (_) {}

    try {
      const perm = await apiFetch('/api/permissions');
      if (perm.ok) {
        const data = await perm.json();
        const grants = Array.isArray(data && data.grants) ? data.grants.length : Object.keys((data && data.grants) || {}).length;
        const bypass = data && (data.masterBypass || data.envFullAccess) ? 'ON' : 'OFF';
        el.permissionsMeta.textContent = 'Standing grants: ' + grants + ' · Master bypass: ' + bypass;
      } else {
        el.permissionsMeta.textContent = 'Permissions: HTTP ' + perm.status;
      }
    } catch (_) {
      el.permissionsMeta.textContent = 'Permissions: unavailable';
    }
  }

  function connectSse() {
    if (state.reconnectTimer) { clearTimeout(state.reconnectTimer); state.reconnectTimer = null; }
    if (state.es) { try { state.es.close(); } catch (_) {} state.es = null; }

    if (!window.ApiTicket || !apiToken()) {
      setPill(el.ssePill, 'SSE: NO TOKEN', 'pill-err');
      return;
    }
    const query = state.cursor ? 'cursor=' + encodeURIComponent(state.cursor) : '';
    const url = window.ApiTicket.sseUrl(query);
    setPill(el.ssePill, 'SSE: CONNECTING', 'pill-warn');

    const es = new EventSource(url);
    state.es = es;

    es.onopen = () => {
      setPill(el.ssePill, 'SSE: CONNECTED', 'pill-ok');
    };

    es.onmessage = (ev) => {
      if (ev.lastEventId) {
        state.cursor = ev.lastEventId;
        el.cursorLabel.textContent = 'cursor: ' + state.cursor;
      }
      if (!ev.data) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      if (msg && msg.stream === 'ready') {
        if (msg.cursor) {
          state.cursor = msg.cursor;
          el.cursorLabel.textContent = 'cursor: ' + state.cursor;
        }
        setPill(el.ssePill, 'SSE: LIVE', 'pill-ok');
        return;
      }
      if (msg && typeof msg.name === 'string') {
        handleBusEvent(msg.name, msg.payload);
      }
    };

    es.onerror = () => {
      setPill(el.ssePill, 'SSE: RECONNECTING', 'pill-warn');
      try { es.close(); } catch (_) {}
      state.es = null;
      state.reconnectTimer = setTimeout(connectSse, 3000);
    };
  }

  el.btnRefresh.addEventListener('click', pollSnapshots);
  el.btnReconnect.addEventListener('click', connectSse);
  el.btnClear.addEventListener('click', () => { state.events = []; renderStream(); });
  el.streamFilter.addEventListener('input', renderStream);

  pollSnapshots();
  connectSse();
  setInterval(pollSnapshots, 15000);
})();
