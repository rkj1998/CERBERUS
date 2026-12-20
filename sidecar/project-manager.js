/* sidecar/project-manager.js — Isolated Multi-Project Workspaces, Multi-Session Threads,
 * Guided Project Blueprints, and Per-Agent Context Window & Handoff Compaction Manager.
 *
 * Each project lives cleanly under <projectsRoot>/<projectId>/:
 *   workspace/            Isolated project workspace files & starter templates
 *   OUTBOX/               Isolated project deliverables
 *   roster.json           Project-specific crew roster (models, avatars, baySlots, cache settings)
 *   workspace-layout.json Project-specific 3D studio theme, preset & placed cubicles/furniture
 *   agent-cache.json      Project-specific Smart Token Cache & savings stats
 *   sessions/             Session threads, transcripts, spend/savings ledger & context handoffs
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const { CUBICLE_TILE_SLOTS } = require('./tools/builtin/overseer-provisioning.js');
const { CURATED_FALLBACKS } = require('./provider-catalog.js');

const DEFAULT_PROJECT_ID = 'default';

const PROJECT_BLUEPRINTS = [
  {
    id: 'ap-invoice-audit',
    name: 'AP & Invoice Audit',
    tagline: 'Three-way invoice reconciliation, variance gating & vendor memos.',
    theme: 'midnight-slate',
    preset: 'department-cubicles',
    accent: '#f59e0b',
    starterFiles: [
      {
        name: 'sample-invoices.csv',
        content:
          'invoice_id,po_number,vendor,sku,qty_invoiced,unit_price\n' +
          'INV-2026-9012,PO-4019,Apex Titanium Supply,TI-VALVE-400,20,157.50\n' +
          'INV-2026-9012,PO-4019,Apex Titanium Supply,OBS-SEAL-90,55,12.50\n',
      },
      {
        name: 'AP-AUDIT-RUNBOOK.md',
        content:
          '# AP & Invoice Audit Runbook\n\n' +
          '1. Read incoming vendor invoices from `workspace/sample-invoices.csv`.\n' +
          '2. Cross-check unit prices and received quantities against Purchase Orders.\n' +
          '3. Pause at the Zero-Trust Approval Gate whenever variance exceeds $50 or 2%.\n',
      },
    ],
    crew: [
      {
        agentId: 'ap-auditor',
        name: 'AP-AUDITOR',
        role: 'AP Reconciliation Specialist',
        persona: 'Strict three-way AP auditor. Flags every unit price or quantity variance and never posts unapproved entries.',
        avatarId: 'auditor',
        avatarColor: '#f59e0b',
        baySlot: 1,
        capabilities: ['cabinet', 'mcp', 'outbox', 'delegation'],
        cacheEnabled: true,
      },
      {
        agentId: 'gl-controller',
        name: 'GL-CONTROLLER',
        role: 'GL & Variance Controller',
        persona: 'Reconciles ledger entries, prepares journal adjustments, and verifies audit trail completeness.',
        avatarId: 'strategist',
        avatarColor: '#38bdf8',
        baySlot: 2,
        capabilities: ['cabinet', 'mcp', 'outbox'],
        cacheEnabled: true,
      },
      {
        agentId: 'vendor-ops',
        name: 'VENDOR-OPS',
        role: 'Vendor Comms & Credit Memos',
        persona: 'Drafts crisp discrepancy notices and credit memo requests into OUTBOX for operator review.',
        avatarId: 'analyst',
        avatarColor: '#10b981',
        baySlot: 3,
        capabilities: ['cabinet', 'outbox', 'dish'],
        cacheEnabled: false,
      },
    ],
  },
  {
    id: 'legal-contract-review',
    name: 'Legal & Contract Review',
    tagline: 'Clause risk extraction, liability caps, renewal traps & compliance review.',
    theme: 'warm-executive',
    preset: 'executive-suite',
    accent: '#8b5cf6',
    starterFiles: [
      {
        name: 'MSA-Summary-Draft.md',
        content:
          '# Master Services Agreement — Key Terms\n\n' +
          '- **Auto-Renewal:** 12 months unless terminated 60 days prior.\n' +
          '- **Payment Terms:** Net 45 days from invoice receipt.\n' +
          '- **Liability Cap:** 12 months of fees paid.\n',
      },
      {
        name: 'Clause-Risk-Checklist.md',
        content:
          '# Contract Clause Audit Checklist\n\n' +
          '- [ ] Auto-renewal notice window <= 30 days\n' +
          '- [ ] Mutual indemnification & liability cap verified\n' +
          '- [ ] Data processing & confidentiality schedules attached\n',
      },
    ],
    crew: [
      {
        agentId: 'counsel',
        name: 'COUNSEL',
        role: 'Contract & Clause Reviewer',
        persona: 'Read-only legal analyst extracting renewal deadlines, Net terms, indemnity scope, and liability caps.',
        avatarId: 'diplomat',
        avatarColor: '#8b5cf6',
        baySlot: 1,
        capabilities: ['cabinet', 'outbox', 'delegation'],
        cacheEnabled: true,
      },
      {
        agentId: 'compliance-guard',
        name: 'COMPLIANCE-GUARD',
        role: 'Policy & Regulatory Auditor',
        persona: 'Audits NDAs, DPAs, and SOC2/GDPR vendor requirements, staging structured risk scorecards.',
        avatarId: 'sentinel',
        avatarColor: '#f43f5e',
        baySlot: 2,
        capabilities: ['cabinet', 'mcp', 'outbox'],
        cacheEnabled: true,
      },
    ],
  },
  {
    id: 'engineering-qa-sprint',
    name: 'Engineering & QA Sprint',
    tagline: 'Architecture review, automated test matrices & zero-regression shipping.',
    theme: 'emerald-terminal',
    preset: 'high-density-ops',
    accent: '#10b981',
    starterFiles: [
      {
        name: 'SPRINT-BRIEF.md',
        content:
          '# Engineering Sprint Brief\n\n' +
          '- **Goal:** Deliver resilient API endpoints with full unit & integration test coverage.\n' +
          '- **Gate:** Zero regressions and clean static analysis before merge.\n',
      },
      {
        name: 'QA-TEST-MATRIX.md',
        content:
          '# QA Verification Matrix\n\n' +
          '| Suite | Scope | Target |\n' +
          '| --- | --- | --- |\n' +
          '| Unit | Core logic | 100% pass |\n' +
          '| E2E | Browser & API | 0 console errors |\n',
      },
    ],
    crew: [
      {
        agentId: 'architect',
        name: 'ARCHITECT',
        role: 'Systems & Code Architect',
        persona: 'Designs modular interfaces, reviews diffs for edge cases, and enforces clean conventions.',
        avatarId: 'architect',
        avatarColor: '#38bdf8',
        baySlot: 1,
        capabilities: ['cabinet', 'workbench', 'outbox', 'delegation'],
        cacheEnabled: true,
      },
      {
        agentId: 'qa-sentinel',
        name: 'QA-SENTINEL',
        role: 'Automated QA & Test Engineer',
        persona: 'Builds deterministic test harnesses, verifies browser flows, and catches subtle regressions.',
        avatarId: 'engineer',
        avatarColor: '#f59e0b',
        baySlot: 2,
        capabilities: ['cabinet', 'workbench', 'browser', 'outbox'],
        cacheEnabled: false,
      },
      {
        agentId: 'release-ops',
        name: 'RELEASE-OPS',
        role: 'Release & Build Engineer',
        persona: 'Maintains build reproducibility, security checks, and clean changelog/release packaging.',
        avatarId: 'operator',
        avatarColor: '#10b981',
        baySlot: 3,
        capabilities: ['cabinet', 'workbench', 'outbox'],
        cacheEnabled: true,
      },
    ],
  },
  {
    id: 'research-intel-desk',
    name: 'Research & Intel Desk',
    tagline: 'Market intelligence, competitive synthesis & verified source briefs.',
    theme: 'daylight-studio',
    preset: 'minimalist-zen',
    accent: '#38bdf8',
    starterFiles: [
      {
        name: 'RESEARCH-BRIEF.md',
        content:
          '# Research & Intelligence Brief\n\n' +
          '- **Objective:** Synthesize primary sources into an executive decision memo.\n' +
          '- **Standard:** Every claim linked to a verifiable source.\n',
      },
      {
        name: 'SOURCE-TRACKER.csv',
        content: 'source_id,title,category,status\nSRC-01,Primary Market Benchmark,Industry,Pending\n',
      },
    ],
    crew: [
      {
        agentId: 'lead-analyst',
        name: 'LEAD-ANALYST',
        role: 'Market & Competitive Analyst',
        persona: 'Synthesizes findings into crisp executive briefs, comparison tables, and actionable insights.',
        avatarId: 'strategist',
        avatarColor: '#38bdf8',
        baySlot: 1,
        capabilities: ['cabinet', 'dish', 'outbox', 'delegation'],
        cacheEnabled: true,
      },
      {
        agentId: 'field-scout',
        name: 'FIELD-SCOUT',
        role: 'Source Discovery & Fact Checker',
        persona: 'Gathers primary sources, cross-checks statistics, and logs citations into workspace files.',
        avatarId: 'scout',
        avatarColor: '#10b981',
        baySlot: 2,
        capabilities: ['cabinet', 'dish', 'browser', 'outbox'],
        cacheEnabled: true,
      },
    ],
  },
  {
    id: 'custom-overseer',
    name: 'Custom — Ask Overseer',
    tagline: 'Blank isolated studio — let OVERSEER design a tailored squad on demand.',
    theme: 'midnight-slate',
    preset: 'department-cubicles',
    accent: '#22d3ee',
    starterFiles: [
      {
        name: 'PROJECT-GOAL.md',
        content: '# Custom Project Workspace\n\nDescribe your mission to `@OVERSEER` to auto-provision specialist agents and 3D cubicles.\n',
      },
    ],
    crew: [],
  },
];

function slugifyId(raw, fallback) {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return s || fallback || ('proj-' + crypto.randomBytes(3).toString('hex'));
}

function resolveModelMaxContext(modelId) {
  const m = String(modelId || '').trim().toLowerCase();
  if (!m) return 128000;
  for (const list of Object.values(CURATED_FALLBACKS || {})) {
    for (const item of list) {
      const id = String(item.id || '').toLowerCase();
      if (id === m || m.endsWith('/' + id) || id.endsWith('/' + m)) {
        if (Number(item.context_length) > 0) return Number(item.context_length);
      }
    }
  }
  if (/gemini-?(2|3|4)/.test(m)) return 1048576;
  if (/gpt-4\.1/.test(m)) return 1047576;
  if (/claude|sonnet|opus|haiku|o1|o3|o4/.test(m)) return 200000;
  if (/deepseek/.test(m)) return 163840;
  if (/qwen|llama|mistral|gemma|phi/.test(m)) return 32768;
  return 128000;
}

function estimateTokens(text) {
  const n = String(text || '').length;
  return n > 0 ? Math.max(1, Math.ceil(n / 4)) : 0;
}

function buildCubicleItemsForCrew(crewList) {
  const items = [];
  for (const ag of crewList || []) {
    if (typeof ag.baySlot !== 'number') continue;
    const slot = CUBICLE_TILE_SLOTS.find((s) => s.slotId === ag.baySlot);
    if (!slot) continue;
    items.push({
      id: 'cubicle_' + ag.agentId,
      kind: 'cubicle_bay',
      x: slot.x,
      z: slot.z,
      rotation: slot.rotation,
      label: String(ag.name || ag.agentId).toUpperCase() + ' BAY',
    });
  }
  items.push({
    id: 'wall_kpi_main',
    kind: 'kpi_wallboard',
    x: 0,
    z: -12,
    rotation: 0,
    label: 'LIVE OPS KPI BOARD',
  });
  return items;
}

function normalizePermissionMode(mode) {
  const raw = String(mode || '').trim().toLowerCase();
  if (raw === 'full' || raw === 'full_access' || raw === 'full-access') return 'full';
  if (raw === 'auto_edit' || raw === 'auto-edit' || raw === 'auto') return 'auto_edit';
  return 'ask';
}

function makeProjectManager(opts) {
  const workspacesRoot = String((opts && opts.workspaces) || process.cwd());
  const useCustomRoot = Boolean(process.env.CERBERUS_WORKSPACES || process.env.STARNET_WORKSPACES);
  const projectsRoot = useCustomRoot
    ? path.join(workspacesRoot, 'projects')
    : path.join(os.homedir(), '.cerberus', 'projects');
  const indexFile = path.join(projectsRoot, 'projects-index.json');

  let index = {
    schema: 'cerberus-projects/v1',
    activeProjectId: DEFAULT_PROJECT_ID,
    projects: [],
  };

  function ensureDirs(projectId) {
    const root = path.join(projectsRoot, projectId);
    const workspaceDir = path.join(root, 'workspace');
    const outboxDir = path.join(root, 'OUTBOX');
    const sessionsDir = path.join(root, 'sessions');
    fs.mkdirSync(workspaceDir, { recursive: true });
    fs.mkdirSync(outboxDir, { recursive: true });
    fs.mkdirSync(sessionsDir, { recursive: true });
    return {
      root,
      workspaceDir,
      outboxDir,
      sessionsDir,
      rosterFile: path.join(root, 'roster.json'),
      layoutFile: path.join(root, 'workspace-layout.json'),
      cacheFile: path.join(root, 'agent-cache.json'),
      sessionsIndexFile: path.join(sessionsDir, 'sessions-index.json'),
    };
  }

  function writeJsonAtomic(filePath, obj) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n', 'utf8');
    try {
      fs.renameSync(tmp, filePath);
    } catch (_) {
      fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
      try { fs.unlinkSync(tmp); } catch (_2) {}
    }
  }

  function readJsonSafe(filePath, fallback) {
    try {
      if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
      }
    } catch (_) {}
    return fallback;
  }

  function saveIndex() {
    writeJsonAtomic(indexFile, index);
  }

  function createSessionFile(projectId, title, makeActive) {
    const dirs = ensureDirs(projectId);
    const sessIndex = readJsonSafe(dirs.sessionsIndexFile, { activeSessionId: '', sessions: [] });
    const seqNum = (Array.isArray(sessIndex.sessions) ? sessIndex.sessions.length : 0) + 1;
    const sessionId = 'sess_' + crypto.randomBytes(4).toString('hex');
    const now = Date.now();
    const meta = {
      id: sessionId,
      title: String(title || `Session #${seqNum}`).trim().slice(0, 80),
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
      spendUsd: 0,
      tokensSaved: 0,
    };
    const data = {
      id: sessionId,
      projectId,
      title: meta.title,
      createdAt: now,
      updatedAt: now,
      transcript: [],
      agentContexts: {},
      spendUsd: 0,
      tokensSaved: 0,
    };
    writeJsonAtomic(path.join(dirs.sessionsDir, `${sessionId}.json`), data);
    const sessions = Array.isArray(sessIndex.sessions) ? sessIndex.sessions.slice() : [];
    sessions.unshift(meta);
    const nextIdx = {
      activeSessionId: makeActive !== false ? sessionId : (sessIndex.activeSessionId || sessionId),
      sessions,
    };
    writeJsonAtomic(dirs.sessionsIndexFile, nextIdx);

    const proj = index.projects.find((p) => p.id === projectId);
    if (proj && makeActive !== false) {
      proj.activeSessionId = sessionId;
      proj.updatedAt = now;
      saveIndex();
    }
    return { meta, data, sessionsIndex: nextIdx };
  }

  function getSessionsIndex(projectId) {
    const dirs = ensureDirs(projectId);
    let sessIndex = readJsonSafe(dirs.sessionsIndexFile, null);
    if (!sessIndex || !Array.isArray(sessIndex.sessions) || !sessIndex.sessions.length) {
      return createSessionFile(projectId, 'Session #1', true).sessionsIndex;
    }
    if (!sessIndex.activeSessionId || !sessIndex.sessions.some((s) => s.id === sessIndex.activeSessionId)) {
      sessIndex.activeSessionId = sessIndex.sessions[0].id;
      writeJsonAtomic(dirs.sessionsIndexFile, sessIndex);
    }
    return sessIndex;
  }

  function loadSessionData(projectId, sessionId) {
    const dirs = ensureDirs(projectId);
    const sessIndex = getSessionsIndex(projectId);
    const targetId = sessionId || sessIndex.activeSessionId;
    const file = path.join(dirs.sessionsDir, `${targetId}.json`);
    const data = readJsonSafe(file, {
      id: targetId,
      projectId,
      title: 'Session #1',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      transcript: [],
      agentContexts: {},
      spendUsd: 0,
      tokensSaved: 0,
    });
    if (!data.agentContexts || typeof data.agentContexts !== 'object') data.agentContexts = {};
    if (!Array.isArray(data.transcript)) data.transcript = [];
    return data;
  }

  function saveSessionData(projectId, sessionData) {
    if (!sessionData || !sessionData.id) return;
    const dirs = ensureDirs(projectId);
    sessionData.updatedAt = Date.now();
    writeJsonAtomic(path.join(dirs.sessionsDir, `${sessionData.id}.json`), sessionData);

    const sessIndex = getSessionsIndex(projectId);
    const entry = sessIndex.sessions.find((s) => s.id === sessionData.id);
    if (entry) {
      entry.updatedAt = sessionData.updatedAt;
      entry.messageCount = sessionData.transcript.length;
      entry.spendUsd = Number(sessionData.spendUsd || 0);
      entry.tokensSaved = Number(sessionData.tokensSaved || 0);
      writeJsonAtomic(dirs.sessionsIndexFile, sessIndex);
    }
  }

  function activateSession(projectId, sessionId) {
    const dirs = ensureDirs(projectId);
    const sessIndex = getSessionsIndex(projectId);
    if (!sessIndex.sessions.some((s) => s.id === sessionId)) {
      return { ok: false, error: 'Unknown session: ' + sessionId };
    }
    sessIndex.activeSessionId = sessionId;
    writeJsonAtomic(dirs.sessionsIndexFile, sessIndex);
    const proj = index.projects.find((p) => p.id === projectId);
    if (proj) {
      proj.activeSessionId = sessionId;
      proj.updatedAt = Date.now();
      saveIndex();
    }
    const data = loadSessionData(projectId, sessionId);
    return { ok: true, session: data, sessions: sessIndex.sessions, activeSessionId: sessionId };
  }

  function deleteSession(projectId, sessionId) {
    const pid = projectId || index.activeProjectId;
    const dirs = ensureDirs(pid);
    const sessIndex = getSessionsIndex(pid);
    const exists = sessIndex.sessions.some((s) => s.id === sessionId);
    if (!exists) return { ok: false, code: 404, error: 'Unknown session: ' + sessionId };

    try {
      const targetFile = path.join(dirs.sessionsDir, `${sessionId}.json`);
      if (fs.existsSync(targetFile)) fs.unlinkSync(targetFile);
    } catch (_) {}

    const remaining = sessIndex.sessions.filter((s) => s.id !== sessionId);
    if (remaining.length === 0) {
      // Write empty index first so createSessionFile resets seq to Session #1 cleanly
      writeJsonAtomic(dirs.sessionsIndexFile, { activeSessionId: '', sessions: [] });
      const fresh = createSessionFile(pid, 'Session #1', true);
      return {
        ok: true,
        projectId: pid,
        deletedSessionId: sessionId,
        activeSessionId: fresh.sessionsIndex.activeSessionId,
        sessions: fresh.sessionsIndex.sessions,
        activeSession: fresh.data,
      };
    }

    const wasActive = sessIndex.activeSessionId === sessionId;
    const nextActiveId = wasActive ? remaining[0].id : sessIndex.activeSessionId;
    writeJsonAtomic(dirs.sessionsIndexFile, { activeSessionId: nextActiveId, sessions: remaining });

    const proj = index.projects.find((p) => p.id === pid);
    if (proj && wasActive) {
      proj.activeSessionId = nextActiveId;
      proj.updatedAt = Date.now();
      saveIndex();
    }

    const activeSession = loadSessionData(pid, nextActiveId);
    return {
      ok: true,
      projectId: pid,
      deletedSessionId: sessionId,
      activeSessionId: nextActiveId,
      sessions: remaining,
      activeSession,
    };
  }

  function deleteProject(projectId) {
    if (index.projects.length <= 1) {
      return { ok: false, code: 400, error: 'Cannot delete the sole remaining project workspace.' };
    }
    const targetIdx = index.projects.findIndex((p) => p.id === projectId);
    if (targetIdx < 0) {
      return { ok: false, code: 404, error: 'Unknown project: ' + projectId };
    }

    const wasActive = index.activeProjectId === projectId;
    index.projects.splice(targetIdx, 1);

    try {
      const targetDir = path.join(projectsRoot, projectId);
      if (targetDir.startsWith(projectsRoot + path.sep) && fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
    } catch (_) {}

    if (wasActive) {
      const nextId = index.projects[0].id;
      const activated = setActiveProject(nextId);
      return Object.assign({ ok: true, deletedProjectId: projectId, switched: true }, activated);
    }

    saveIndex();
    return {
      ok: true,
      deletedProjectId: projectId,
      switched: false,
      activeProjectId: index.activeProjectId,
    };
  }

  function init() {
    fs.mkdirSync(projectsRoot, { recursive: true });
    const stored = readJsonSafe(indexFile, null);
    if (stored && Array.isArray(stored.projects) && stored.projects.length) {
      index = stored;
    } else {
      const now = Date.now();
      const dirs = ensureDirs(DEFAULT_PROJECT_ID);
      const sess = createSessionFile(DEFAULT_PROJECT_ID, 'Session #1', true);
      index = {
        schema: 'cerberus-projects/v1',
        activeProjectId: DEFAULT_PROJECT_ID,
        projects: [
          {
            id: DEFAULT_PROJECT_ID,
            name: 'Default Command Workspace',
            goal: 'Primary local-first multi-agent command center.',
            blueprintId: 'custom-overseer',
            theme: 'midnight-slate',
            preset: 'department-cubicles',
            activeSessionId: sess.meta.id,
            createdAt: now,
            updatedAt: now,
          },
        ],
      };
      if (!fs.existsSync(dirs.layoutFile)) {
        writeJsonAtomic(dirs.layoutFile, {
          theme: 'midnight-slate',
          preset: 'department-cubicles',
          items: null,
          updatedAt: new Date(now).toISOString(),
        });
      }
      saveIndex();
    }
    if (!index.projects.some((p) => p.id === index.activeProjectId)) {
      index.activeProjectId = index.projects[0].id;
      saveIndex();
    }
  }

  function getActiveProject() {
    return index.projects.find((p) => p.id === index.activeProjectId) || index.projects[0];
  }

  function getProjectPaths(projectId) {
    return ensureDirs(projectId || index.activeProjectId);
  }

  function listProjects() {
    const active = getActiveProject();
    const sessIndex = getSessionsIndex(active.id);
    const activeSession = loadSessionData(active.id, sessIndex.activeSessionId);
    return {
      ok: true,
      activeProjectId: active.id,
      activeProject: active,
      projects: index.projects.map((p) => {
        const si = getSessionsIndex(p.id);
        const dirs = ensureDirs(p.id);
        const roster = readJsonSafe(dirs.rosterFile, null);
        const agentsCount = roster && Array.isArray(roster.agents) ? roster.agents.length : 1;
        return Object.assign({}, p, {
          sessionsCount: si.sessions.length,
          agentsCount,
        });
      }),
      sessions: sessIndex.sessions,
      activeSessionId: sessIndex.activeSessionId,
      activeSession,
      blueprints: PROJECT_BLUEPRINTS.map((b) => ({
        id: b.id,
        name: b.name,
        tagline: b.tagline,
        theme: b.theme,
        preset: b.preset,
        accent: b.accent,
        crewPreview: b.crew.map((c) => ({ name: c.name, role: c.role, avatarId: c.avatarId, avatarColor: c.avatarColor })),
        starterFiles: b.starterFiles.map((f) => f.name),
      })),
    };
  }

  function createProject({ name, goal, blueprintId, provider, model, defaultProvider, defaultModel, permissionMode }) {
    const cleanName = String(name || '').trim().slice(0, 64);
    if (!cleanName) return { ok: false, error: 'Project name is required' };
    const bp = PROJECT_BLUEPRINTS.find((b) => b.id === blueprintId) || PROJECT_BLUEPRINTS[0];
    let id = slugifyId(cleanName, 'project');
    if (index.projects.some((p) => p.id === id)) {
      id = `${id}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const dirs = ensureDirs(id);
    const now = Date.now();
    const resolvedProvider = String(provider || defaultProvider || 'openrouter').trim();
    const resolvedModel = String(model || defaultModel || 'google/gemini-4-hydrogen').trim();
    const resolvedPermissionMode = normalizePermissionMode(permissionMode);

    // Seed starter workspace files
    for (const sf of bp.starterFiles || []) {
      const target = path.join(dirs.workspaceDir, sf.name);
      const body =
        sf.name === 'PROJECT-GOAL.md' && goal
          ? `# ${cleanName}\n\n## Mission Goal\n${String(goal).trim()}\n`
          : sf.content;
      fs.writeFileSync(target, body, 'utf8');
    }

    // Build initial project roster (OVERSEER + Blueprint specialists)
    const overseer = {
      agentId: 'agent',
      name: 'OVERSEER',
      role: 'Primary Orchestrator',
      persona: `Lead orchestrator for project "${cleanName}".${goal ? ` Mission: ${String(goal).trim()}` : ''} Delegates cleanly to specialists and enforces zero-trust approval gates.`,
      system: `Role: Primary Orchestrator\nProject: ${cleanName}${goal ? `\nGoal: ${String(goal).trim()}` : ''}`,
      provider: resolvedProvider,
      model: resolvedModel,
      approvalMode: resolvedPermissionMode,
      executionProfile: 'trusted-project',
      capabilities: ['cabinet', 'mcp', 'outbox', 'delegation', 'dish', 'workbench'],
      avatarId: 'commander',
      avatarColor: '#38bdf8',
      cacheEnabled: true,
      cacheTtlMs: 24 * 60 * 60 * 1000,
      cacheMode: 'exact_and_normalized',
    };

    const specialistAgents = (bp.crew || []).map((c) => ({
      agentId: c.agentId,
      name: c.name,
      role: c.role,
      persona: c.persona,
      system: `Role: ${c.role}\nProject: ${cleanName}\n${c.persona}`,
      provider: resolvedProvider,
      model: resolvedModel,
      approvalMode: resolvedPermissionMode,
      executionProfile: 'trusted-project',
      capabilities: c.capabilities.slice(),
      avatarId: c.avatarId,
      avatarColor: c.avatarColor,
      baySlot: c.baySlot,
      cacheEnabled: Boolean(c.cacheEnabled),
      cacheTtlMs: 24 * 60 * 60 * 1000,
      cacheMode: 'exact_and_normalized',
    }));

    const rosterAgents = [overseer, ...specialistAgents];
    writeJsonAtomic(dirs.rosterFile, {
      version: 1,
      updatedAt: now,
      agents: rosterAgents,
    });

    // Build initial 3D layout with tiled cubicles for spawned specialists (or preset default if custom)
    const layoutItems = specialistAgents.length ? buildCubicleItemsForCrew(specialistAgents) : null;
    const layout = {
      theme: bp.theme,
      preset: bp.preset,
      items: layoutItems,
      updatedAt: new Date(now).toISOString(),
    };
    writeJsonAtomic(dirs.layoutFile, layout);

    const sess = createSessionFile(id, 'Session #1', true);
    const projectMeta = {
      id,
      name: cleanName,
      goal: String(goal || bp.tagline).trim().slice(0, 320),
      blueprintId: bp.id,
      theme: bp.theme,
      preset: bp.preset,
      defaultProvider: resolvedProvider,
      defaultModel: resolvedModel,
      permissionMode: resolvedPermissionMode,
      activeSessionId: sess.meta.id,
      createdAt: now,
      updatedAt: now,
    };

    index.projects.unshift(projectMeta);
    index.activeProjectId = id;
    saveIndex();

    return {
      ok: true,
      project: projectMeta,
      rosterAgents,
      layout,
      session: sess.data,
      starterFiles: (bp.starterFiles || []).map((f) => f.name),
    };
  }

  function setProjectDefaultProvider(projectId, opts) {
    const pid = projectId || index.activeProjectId;
    const target = index.projects.find((p) => p.id === pid) || getActiveProject();
    if (!target) return { ok: false, error: 'Unknown project: ' + pid };
    const o = opts || {};
    const rawProv = String(o.provider || '').trim().toLowerCase();
    const normProv = rawProv === 'google' ? 'gemini' : rawProv;
    if (normProv) target.defaultProvider = normProv;
    if (o.model !== undefined) {
      let m = String(o.model || '').trim();
      if ((normProv || target.defaultProvider) === 'vertex' && m.toLowerCase() === 'gemini-4-helium') {
        m = 'gemini-helium';
      }
      target.defaultModel = m || target.defaultModel || '';
    }
    if (o.reasoningEffort !== undefined) {
      target.defaultReasoningEffort = String(o.reasoningEffort || '').trim();
    }
    if (o.fallbackProvider !== undefined) {
      const rawFb = String(o.fallbackProvider || '').trim().toLowerCase();
      target.defaultFallbackProvider = rawFb === 'google' ? 'gemini' : rawFb;
    }
    if (o.fallbackModel !== undefined) {
      target.defaultFallbackModel = String(o.fallbackModel || '').trim();
    }
    target.updatedAt = Date.now();
    saveIndex();
    return { ok: true, project: Object.assign({}, target) };
  }

  function setProjectPermissionMode(projectId, mode) {
    const pid = projectId || index.activeProjectId;
    const target = index.projects.find((p) => p.id === pid) || getActiveProject();
    if (!target) return { ok: false, error: 'Unknown project: ' + pid };
    const norm = normalizePermissionMode(mode);
    target.permissionMode = norm;
    target.updatedAt = Date.now();
    saveIndex();
    return { ok: true, permissionMode: norm, project: Object.assign({}, target) };
  }

  function setActiveProject(projectId) {
    const target = index.projects.find((p) => p.id === projectId);
    if (!target) return { ok: false, error: 'Unknown project: ' + projectId };
    index.activeProjectId = target.id;
    target.updatedAt = Date.now();
    saveIndex();
    const dirs = ensureDirs(target.id);
    const roster = readJsonSafe(dirs.rosterFile, null);
    const layout = readJsonSafe(dirs.layoutFile, {
      theme: target.theme || 'midnight-slate',
      preset: target.preset || 'department-cubicles',
      items: null,
      updatedAt: new Date().toISOString(),
    });
    const sessIndex = getSessionsIndex(target.id);
    const activeSession = loadSessionData(target.id, sessIndex.activeSessionId);
    return {
      ok: true,
      project: target,
      rosterAgents: roster && Array.isArray(roster.agents) ? roster.agents : null,
      layout,
      sessions: sessIndex.sessions,
      activeSessionId: sessIndex.activeSessionId,
      activeSession,
    };
  }

  function saveProjectRosterSnapshot(projectId, agents) {
    const dirs = ensureDirs(projectId || index.activeProjectId);
    writeJsonAtomic(dirs.rosterFile, {
      version: 1,
      updatedAt: Date.now(),
      agents: Array.isArray(agents) ? agents : [],
    });
  }

  function saveProjectLayoutSnapshot(projectId, layout) {
    const id = projectId || index.activeProjectId;
    const dirs = ensureDirs(id);
    writeJsonAtomic(dirs.layoutFile, layout);
    const proj = index.projects.find((p) => p.id === id);
    if (proj && layout) {
      if (layout.theme) proj.theme = layout.theme;
      if (layout.preset) proj.preset = layout.preset;
      proj.updatedAt = Date.now();
      saveIndex();
    }
  }

  function readProjectLayout(projectId) {
    const id = projectId || index.activeProjectId;
    const dirs = ensureDirs(id);
    const proj = index.projects.find((p) => p.id === id);
    return readJsonSafe(dirs.layoutFile, {
      theme: (proj && proj.theme) || 'midnight-slate',
      preset: (proj && proj.preset) || 'department-cubicles',
      items: null,
      updatedAt: null,
    });
  }

  // ---- Per-Agent Context Window Tracking & Smart Handoff Compaction ----
  function getAgentContext(agentId, modelId, projectId) {
    const pid = projectId || index.activeProjectId;
    const sess = loadSessionData(pid);
    const maxCtx = resolveModelMaxContext(modelId);
    const recLimit = Math.floor(maxCtx * 0.75);
    const entry = sess.agentContexts[agentId] || {
      contextTokensUsed: 0,
      turnsCount: 0,
      filesTouched: [],
      decisions: [],
      handoffDirective: '',
      lastResetAt: 0,
    };
    const used = Math.max(0, Number(entry.contextTokensUsed || 0));
    const pct = maxCtx > 0 ? Number(Math.min(100, (used / maxCtx) * 100).toFixed(1)) : 0;
    return {
      agentId,
      projectId: pid,
      sessionId: sess.id,
      contextTokensUsed: used,
      modelMaxContext: maxCtx,
      recommendedContextLimit: recLimit,
      utilizationPct: pct,
      resetRecommended: used >= recLimit || pct >= 85,
      turnsCount: Number(entry.turnsCount || 0),
      filesTouched: Array.isArray(entry.filesTouched) ? entry.filesTouched : [],
      handoffDirective: String(entry.handoffDirective || ''),
      lastResetAt: Number(entry.lastResetAt || 0),
    };
  }

  function getAllAgentContexts(rosterMap, projectId) {
    const pid = projectId || index.activeProjectId;
    const out = {};
    for (const [aid, rec] of rosterMap.entries()) {
      out[aid] = getAgentContext(aid, rec && rec.model, pid);
    }
    return out;
  }

  function recordAgentTurn({ agentId, modelId, prompt, response, tokensIn, tokensOut, usd, touchedFiles, cached }) {
    const pid = index.activeProjectId;
    const sess = loadSessionData(pid);
    const prev = sess.agentContexts[agentId] || {
      contextTokensUsed: 0,
      turnsCount: 0,
      filesTouched: [],
      decisions: [],
      handoffDirective: '',
      lastResetAt: 0,
    };
    const turnTokens =
      Number(tokensIn || 0) + Number(tokensOut || 0) ||
      estimateTokens(prompt) + estimateTokens(response);
    // Keep cumulative session context realistic (never exceeding 100% of model window)
    const maxCtx = resolveModelMaxContext(modelId);
    const nextUsed = Math.min(maxCtx, Math.max(Number(prev.contextTokensUsed || 0), 0) + turnTokens);
    const filesSet = new Set(Array.isArray(prev.filesTouched) ? prev.filesTouched : []);
    for (const f of Array.isArray(touchedFiles) ? touchedFiles : []) {
      if (f) filesSet.add(String(f));
    }

    sess.agentContexts[agentId] = {
      ...prev,
      contextTokensUsed: nextUsed,
      turnsCount: Number(prev.turnsCount || 0) + 1,
      filesTouched: [...filesSet].slice(0, 40),
    };

    const now = Date.now();
    if (prompt) {
      sess.transcript.push({
        id: 'stx_' + crypto.randomBytes(4).toString('hex'),
        ts: now,
        agentId,
        runId: '',
        role: 'user',
        text: String(prompt).slice(0, 4000),
      });
    }
    if (response) {
      sess.transcript.push({
        id: 'stx_' + crypto.randomBytes(4).toString('hex'),
        ts: now + 1,
        agentId,
        runId: '',
        role: 'assistant',
        text: String(response).slice(0, 12000),
        cached: Boolean(cached),
      });
    }
    if (sess.transcript.length > 200) sess.transcript = sess.transcript.slice(-200);
    sess.spendUsd = Number((Number(sess.spendUsd || 0) + Number(usd || 0)).toFixed(6));
    saveSessionData(pid, sess);
    return getAgentContext(agentId, modelId, pid);
  }

  function buildHandoffDirectiveDraft(agentId, agentName, modelId) {
    const pid = index.activeProjectId;
    const proj = getActiveProject();
    const sess = loadSessionData(pid);
    const ctx = getAgentContext(agentId, modelId, pid);
    const agentMsgs = sess.transcript.filter((m) => m.agentId === agentId);
    const userPrompts = agentMsgs.filter((m) => m.role === 'user').slice(-4).map((m) => m.text.replace(/\s+/g, ' ').slice(0, 140));
    const assistantReplies = agentMsgs.filter((m) => m.role === 'assistant').slice(-3).map((m) => m.text.replace(/\s+/g, ' ').slice(0, 220));
    const files = ctx.filesTouched.length ? ctx.filesTouched : ['(no workspace files modified yet)'];

    return [
      `# Context Handoff Directive — ${String(agentName || agentId).toUpperCase()}`,
      `Project: ${proj ? proj.name : pid} · Session: ${sess.title}`,
      '',
      '## 1. Verified Work & Findings',
      ...(assistantReplies.length
        ? assistantReplies.map((r, i) => `- Turn ${i + 1}: ${r}`)
        : ['- Initial session context ready; no completed assistant replies recorded yet.']),
      '',
      '## 2. Workspace Files Touched',
      ...files.map((f) => `- \`${f}\``),
      '',
      '## 3. Recent Directives & Pending Decisions',
      ...(userPrompts.length
        ? userPrompts.map((p) => `- ${p}`)
        : ['- Continue executing the project mission under zero-trust approval gates.']),
      '',
      '## 4. Next Objective',
      `- Resume seamlessly from this verified summary with a fresh context window (${Math.round(ctx.modelMaxContext / 1000)}k max ctx).`,
    ].join('\n');
  }

  function resetAgentContext({ agentId, agentName, modelId, mode, handoffDirective }) {
    const pid = index.activeProjectId;
    const dirs = ensureDirs(pid);
    const sess = loadSessionData(pid);
    const maxCtx = resolveModelMaxContext(modelId);

    if (mode === 'preview') {
      return {
        ok: true,
        mode: 'preview',
        context: getAgentContext(agentId, modelId, pid),
        draftDirective: buildHandoffDirectiveDraft(agentId, agentName, modelId),
      };
    }

    // Save prior transcript snapshot for auditability
    const priorMsgs = sess.transcript.filter((m) => m.agentId === agentId);
    const snapshotName = `snapshot-${agentId}-${Date.now()}.json`;
    if (priorMsgs.length > 0) {
      writeJsonAtomic(path.join(dirs.sessionsDir, snapshotName), {
        projectId: pid,
        sessionId: sess.id,
        agentId,
        archivedAt: Date.now(),
        mode: mode === 'blank' ? 'blank' : 'handoff',
        messages: priorMsgs,
      });
    }

    if (mode === 'blank') {
      sess.agentContexts[agentId] = {
        contextTokensUsed: 0,
        turnsCount: 0,
        filesTouched: [],
        decisions: [],
        handoffDirective: '',
        lastResetAt: Date.now(),
      };
      sess.transcript = sess.transcript.filter((m) => m.agentId !== agentId);
      saveSessionData(pid, sess);
      return {
        ok: true,
        mode: 'blank',
        snapshotFile: priorMsgs.length ? snapshotName : null,
        context: getAgentContext(agentId, modelId, pid),
        handoffDirective: '',
      };
    }

    // Default: Smart Handoff Compaction (~2% context window with pinned directive)
    const directive = String(handoffDirective || '').trim() || buildHandoffDirectiveDraft(agentId, agentName, modelId);
    const pinnedTokens = Math.min(
      Math.max(estimateTokens(directive), Math.round(maxCtx * 0.015)),
      Math.round(maxCtx * 0.025)
    );
    const prevEntry = sess.agentContexts[agentId] || {};
    sess.agentContexts[agentId] = {
      contextTokensUsed: pinnedTokens,
      turnsCount: 0,
      filesTouched: Array.isArray(prevEntry.filesTouched) ? prevEntry.filesTouched.slice(0, 20) : [],
      decisions: [],
      handoffDirective: directive,
      lastResetAt: Date.now(),
    };
    // Keep other agents' transcript lines; replace this agent's active history with the pinned Handoff Directive
    sess.transcript = [
      ...sess.transcript.filter((m) => m.agentId !== agentId),
      {
        id: 'handoff_' + crypto.randomBytes(4).toString('hex'),
        ts: Date.now(),
        agentId,
        runId: '',
        role: 'system',
        text: `[Pinned Handoff Directive — Context compacted to ~2%]\n${directive}`,
      },
    ];
    saveSessionData(pid, sess);

    return {
      ok: true,
      mode: 'handoff',
      snapshotFile: priorMsgs.length ? snapshotName : null,
      context: getAgentContext(agentId, modelId, pid),
      handoffDirective: directive,
    };
  }

  init();

  return {
    projectsRoot,
    getActiveProject,
    getProjectPaths,
    listProjects,
    createProject,
    setProjectDefaultProvider,
    setProjectPermissionMode,
    setActiveProject,
    deleteProject,
    saveProjectRosterSnapshot,
    saveProjectLayoutSnapshot,
    readProjectLayout,
    getSessionsIndex,
    createSession: (projectId, title) => createSessionFile(projectId, title, true),
    activateSession,
    deleteSession,
    loadSessionData,
    getAgentContext,
    getAllAgentContexts,
    recordAgentTurn,
    resetAgentContext,
    resolveModelMaxContext,
  };
}

module.exports = {
  makeProjectManager,
  PROJECT_BLUEPRINTS,
  resolveModelMaxContext,
  normalizePermissionMode,
};
