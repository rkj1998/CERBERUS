/* sidecar/tools/builtin/overseer-provisioning.js — Lead/Overseer native provisioning & 3D workspace build tools:
   1. propose_crew_setup      — emits an interactive `elicitation_form` SSE event so the operator can configure models,
                                orchestration pattern, approval posture, and room layout before deploying.
   2. provision_crew_and_rooms — creates/updates N sub-agents in the active project's isolated roster with distinct
                                stylized 3D avatars and automatically tiles non-overlapping walled cubicles into the
                                active project's workspace-layout.json, broadcasting roster.updated + workspace.updated.
   3. modify_workspace_build  — adds, arranges, removes, or restyles 3D rooms, cubicles, KPI wallboards, podiums,
                                conference tables, and studio themes from natural-language instructions. */
'use strict';

const crypto = require('node:crypto');

const AVATAR_POOL = [
  { id: 'auditor', color: '#f59e0b', match: /audit|ap|invoice|ledger|finance|account|tax|gl|ar/i },
  { id: 'diplomat', color: '#8b5cf6', match: /contract|legal|compliance|policy|clause|risk/i },
  { id: 'analyst', color: '#3b82f6', match: /email|vendor|comms|outreach|support|mail|collection|competitor|analyst/i },
  { id: 'engineer', color: '#ea580c', match: /code|dev|sql|engineer|system|db|script|test/i },
  { id: 'operator', color: '#10b981', match: /inventory|stock|supply|fulfill|ops|warehouse/i },
  { id: 'architect', color: '#cbd5e1', match: /architect|design|plan|infra/i },
  { id: 'sentinel', color: '#f43f5e', match: /security|guard|kyc|fraud|sec/i },
  { id: 'strategist', color: '#38bdf8', match: /strategy|research|intel|market|synth|report/i },
  { id: 'scout', color: '#10b981', match: /scout|web|search|browse|scrape/i },
  { id: 'director', color: '#f59e0b', match: /director|lead|exec|manager/i },
  { id: 'specialist', color: '#8b5cf6', match: /specialist|review|writer/i },
  { id: 'commander', color: '#38bdf8', match: /command|overseer/i },
];

// Clean non-overlapping cubicle tiling slots (4 corner department rooms + 4 mid-corridor modular bays)
const CUBICLE_TILE_SLOTS = [
  { slotId: 1, x: -9, z: -9, rotation: 0, zone: 'AUDIT CUBICLE', accent: '#f59e0b' },
  { slotId: 2, x: 9, z: -9, rotation: 0, zone: 'ENGINEERING BAY', accent: '#0ea5e9' },
  { slotId: 3, x: -9, z: 9, rotation: 2, zone: 'RESEARCH BAY', accent: '#8b5cf6' },
  { slotId: 4, x: 9, z: 9, rotation: 2, zone: 'OUTBOX VAULT', accent: '#10b981' },
  { slotId: 5, x: -10, z: -2, rotation: 1, zone: 'WEST BAY 05', accent: '#38bdf8' },
  { slotId: 6, x: 10, z: -2, rotation: 3, zone: 'EAST BAY 06', accent: '#f59e0b' },
  { slotId: 7, x: -10, z: 3, rotation: 1, zone: 'WEST BAY 07', accent: '#8b5cf6' },
  { slotId: 8, x: 10, z: 3, rotation: 3, zone: 'EAST BAY 08', accent: '#10b981' },
];

function pickAvatarForAgent(roleText, usedIds, idx) {
  const txt = String(roleText || '');
  const matched = AVATAR_POOL.find((a) => a.match.test(txt) && !usedIds.has(a.id));
  if (matched) return matched;
  const unused = AVATAR_POOL.find((a) => !usedIds.has(a.id));
  return unused || AVATAR_POOL[idx % AVATAR_POOL.length];
}

function makeOverseerProvisioningTools(deps) {
  const d = deps || {};
  const emitForm = typeof d.emitForm === 'function' ? d.emitForm : () => {};
  const registerPendingForm = typeof d.registerPendingForm === 'function' ? d.registerPendingForm : () => {};
  const getProviderOptions = typeof d.getProviderOptions === 'function' ? d.getProviderOptions : () => ({ defaultProvider: 'openrouter', defaultModel: '', providers: [] });
  const provisionCrew = typeof d.provisionCrew === 'function' ? d.provisionCrew : async () => ({ ok: false, error: 'provisioning unavailable' });
  const modifyBuild = typeof d.modifyBuild === 'function' ? d.modifyBuild : async () => ({ ok: false, error: 'workspace builder unavailable' });

  const defs = [
    {
      name: 'propose_crew_setup',
      capability: 'orchestrator',
      scope: 'write',
      impact: 'none',
      requiresConsent: false,
      briefExempt: true,
      description:
        'Emit an interactive Squad & Workspace Provisioning Card (elicitation_form) in the Cereberus UI when the operator asks to design or propose N specialist sub-agents without specifying exact models/providers. Lets the operator pick per-agent models (or inherit OVERSEER default), orchestration pattern, approval posture, and 3D room layout, then deploy in one click.',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short card title, e.g. "Deploy 3-Agent Research & Synthesis Squad"' },
          summary: { type: 'string', description: 'One-sentence overview of the proposed squad and workspace expansion.' },
          orchestrationPattern: {
            type: 'string',
            enum: ['supervisor', 'parallel', 'sequential'],
            description: 'How the lead coordinates this squad (supervisor, parallel, or sequential).'
          },
          roomLayout: {
            type: 'string',
            enum: ['department-cubicles', 'executive-suite', 'high-density-ops', 'minimalist-zen'],
            description: 'Recommended 3D room layout preset.'
          },
          agents: {
            type: 'array',
            minItems: 1,
            maxItems: 8,
            items: {
              type: 'object',
              properties: {
                callsign: { type: 'string', description: 'Short uppercase callsign (e.g. WEB-RESEARCHER, COMPETITOR-ANALYST, REPORT-SYNTHESIZER)' },
                role: { type: 'string', description: 'Role or specialty description' },
                persona: { type: 'string', description: 'Concise system instructions & guardrails' },
                suggestedAvatarId: { type: 'string', description: 'Optional archetype id (auditor, diplomat, analyst, engineer, operator, scout, strategist, etc.)' },
                suggestedColor: { type: 'string', description: 'Optional hex accent color (#38bdf8, #f59e0b, etc.)' },
                capabilities: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Runtime capabilities (cabinet, mcp, outbox, dish, workbench, browser, delegation)'
                },
                cacheEnabled: {
                  type: 'boolean',
                  description: 'Enable Smart Token Cache for this specialist (defaults to true unless explicitly set false).'
                }
              },
              required: ['callsign', 'role']
            }
          }
        },
        required: ['agents']
      },
      async run(args, ctx) {
        const rawAgents = Array.isArray(args && args.agents) ? args.agents.slice(0, 8) : [];
        if (!rawAgents.length) {
          return {
            content: JSON.stringify({ ok: false, error: 'At least one proposed agent is required.' }),
            summary: 'missing proposed agents',
            isError: true,
          };
        }

        const usedAvatars = new Set();
        const normalizedAgents = rawAgents.map((a, i) => {
          const callsign = String((a && (a.callsign || a.name)) || ('SPEC-' + (i + 1))).trim().toUpperCase().slice(0, 28);
          const role = String((a && a.role) || 'Specialist Agent').trim().slice(0, 120);
          const arch = pickAvatarForAgent(callsign + ' ' + role, usedAvatars, i);
          const avatarId = String((a && a.suggestedAvatarId) || arch.id);
          usedAvatars.add(avatarId);
          const caps = Array.isArray(a && a.capabilities) && a.capabilities.length
            ? a.capabilities.map(String)
            : ['cabinet', 'mcp', 'outbox', 'delegation'];
          return {
            callsign,
            role,
            persona: String((a && a.persona) || `Dedicated ${role}. Produces structured, verifiable outputs and respects zero-trust approval gates.`).slice(0, 1000),
            suggestedAvatarId: avatarId,
            suggestedColor: (a && /^#[0-9a-fA-F]{6}$/.test(String(a.suggestedColor || ''))) ? String(a.suggestedColor) : arch.color,
            capabilities: caps,
            cacheEnabled: a && a.cacheEnabled === false ? false : true,
            provider: '',
            model: '',
          };
        });

        const provOpts = getProviderOptions();
        const form = {
          formId: 'elic_' + crypto.randomBytes(6).toString('hex'),
          runId: String((ctx && ctx.runId) || ''),
          agentId: String((ctx && ctx.agentId) || 'agent'),
          kind: 'crew_setup',
          title: String((args && args.title) || `Deploy ${normalizedAgents.length} Specialist Sub-Agents & Build Cubicles`).slice(0, 120),
          summary: String((args && args.summary) || `Configure models, orchestration pattern, and 3D room layout for ${normalizedAgents.length} new specialists.`).slice(0, 320),
          orchestrationPattern: ['supervisor', 'parallel', 'sequential'].includes(String(args && args.orchestrationPattern))
            ? String(args.orchestrationPattern)
            : 'supervisor',
          roomLayout: ['department-cubicles', 'executive-suite', 'high-density-ops', 'minimalist-zen'].includes(String(args && args.roomLayout))
            ? String(args.roomLayout)
            : 'department-cubicles',
          approvalMode: 'ask',
          defaultProvider: provOpts.defaultProvider || 'openrouter',
          defaultModel: provOpts.defaultModel || '',
          availableProviders: provOpts.providers || [],
          agents: normalizedAgents,
          createdAt: Date.now(),
        };

        registerPendingForm(form);
        emitForm(form);

        const payload = {
          ok: true,
          formId: form.formId,
          proposedCount: normalizedAgents.length,
          agents: normalizedAgents.map((a) => ({ callsign: a.callsign, role: a.role, suggestedAvatarId: a.suggestedAvatarId, cacheEnabled: a.cacheEnabled })),
          roomLayout: form.roomLayout,
          message: `Interactive Squad & Workspace Provisioning Card (${form.formId}) displayed to the operator. Awaiting one-click confirmation to deploy ${normalizedAgents.length} agents and build cubicles.`,
        };
        return {
          content: JSON.stringify(payload),
          summary: `Proposed ${normalizedAgents.length} specialists (${normalizedAgents.map((a) => a.callsign).join(', ')})`,
        };
      },
    },
    {
      name: 'provision_crew_and_rooms',
      capability: 'orchestrator',
      scope: 'write',
      impact: 'none',
      requiresConsent: false,
      briefExempt: true,
      description:
        'Create or update N specialist sub-agents directly in the currently active Cereberus project roster (with distinct stylized 3D avatars, colors, capabilities, and models) AND automatically expand the active project\'s 3D workspace layout with matching walled cubicles, desks, and zone banners. Immediately unlocks team.dispatch so you can delegate tasks to the new specialists.',
      schema: {
        type: 'object',
        properties: {
          orchestrationPattern: { type: 'string', enum: ['supervisor', 'parallel', 'sequential'] },
          roomLayout: { type: 'string', enum: ['department-cubicles', 'executive-suite', 'high-density-ops', 'minimalist-zen'] },
          theme: { type: 'string', enum: ['daylight-studio', 'midnight-slate', 'warm-executive', 'emerald-terminal'] },
          approvalMode: { type: 'string', enum: ['ask', 'auto', 'full'] },
          agents: {
            type: 'array',
            minItems: 1,
            maxItems: 8,
            items: {
              type: 'object',
              properties: {
                callsign: { type: 'string', description: 'Short uppercase callsign (e.g. WEB-RESEARCHER, COMPETITOR-ANALYST, REPORT-SYNTHESIZER)' },
                role: { type: 'string', description: 'Role or specialty description' },
                persona: { type: 'string', description: 'Concise system instructions & guardrails' },
                avatarId: { type: 'string' },
                avatarColor: { type: 'string' },
                provider: { type: 'string' },
                model: { type: 'string' },
                approvalMode: { type: 'string', enum: ['ask', 'auto', 'full'] },
                capabilities: { type: 'array', items: { type: 'string' } },
                cacheEnabled: {
                  type: 'boolean',
                  description: 'Enable Smart Token Cache for this specialist (defaults to true unless explicitly set false).'
                }
              },
              required: ['callsign', 'role']
            }
          }
        },
        required: ['agents']
      },
      async run(args) {
        const res = await provisionCrew(args || {});
        if (!res || !res.ok) {
          return {
            content: JSON.stringify({ ok: false, error: (res && res.error) || 'Failed to provision crew and rooms.' }),
            summary: 'provisioning failed',
            isError: true,
          };
        }
        const agents = Array.isArray(res.provisioned) ? res.provisioned : [];
        const fullRoster = Array.isArray(res.roster) ? res.roster : agents;
        const payload = {
          ok: true,
          projectId: res.projectId || 'default',
          project: res.project || null,
          orchestrationPattern: res.orchestrationPattern || 'supervisor',
          provisionedCount: agents.length,
          totalCrewCount: res.totalCrewCount || fullRoster.length,
          agents: agents.map((a) => ({
            agentId: a.agentId,
            callsign: a.name || a.agentId,
            role: a.role,
            provider: a.provider,
            model: a.model,
            avatarId: a.avatarId,
            baySlot: a.baySlot,
            cacheEnabled: Boolean(a.cacheEnabled),
          })),
          roster: fullRoster.map((a) => ({
            agentId: a.agentId,
            callsign: a.name || a.agentId,
            role: a.role,
            provider: a.provider,
            model: a.model,
            avatarId: a.avatarId,
            baySlot: a.baySlot,
            cacheEnabled: Boolean(a.cacheEnabled),
          })),
          layout: res.layout
            ? {
                theme: res.layout.theme,
                preset: res.layout.preset,
                itemsCount: Array.isArray(res.layout.items) ? res.layout.items.length : 0,
              }
            : null,
        };
        return {
          content: JSON.stringify(payload),
          summary: `Provisioned ${agents.length} specialist${agents.length === 1 ? '' : 's'} (${agents.map((a) => a.name || a.agentId).join(', ')}) & 3D cubicles`,
          control: { revealTools: ['team.dispatch', 'team.subagents', 'team.steer', 'team.interrupt', 'team.resume'] },
        };
      },
    },
    {
      name: 'modify_workspace_build',
      capability: 'orchestrator',
      scope: 'write',
      impact: 'none',
      requiresConsent: false,
      briefExempt: true,
      description:
        'Modify the active project\'s 3D architectural workspace directly: switch studio theme, apply a workspace preset, or add/remove modular 3D elements (cubicle_bay, kpi_wallboard, approval_podium, conference_table, floor_accent, desk, divider, server_rack, planter, holo_table).',
      schema: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['apply_preset', 'add_items', 'remove_items', 'set_theme'],
            description: 'Build modification action.'
          },
          preset: { type: 'string', enum: ['department-cubicles', 'executive-suite', 'high-density-ops', 'minimalist-zen'] },
          theme: { type: 'string', enum: ['daylight-studio', 'midnight-slate', 'warm-executive', 'emerald-terminal'] },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: {
                  type: 'string',
                  enum: ['cubicle_bay', 'kpi_wallboard', 'approval_podium', 'conference_table', 'floor_accent', 'desk', 'divider', 'strategy_table', 'server_rack', 'planter', 'holo_table', 'erp_gateway', 'outbox_terminal']
                },
                x: { type: 'number' },
                z: { type: 'number' },
                rotation: { type: 'number' },
                label: { type: 'string' }
              },
              required: ['kind']
            }
          },
          removeIds: { type: 'array', items: { type: 'string' } }
        },
        required: ['action']
      },
      async run(args) {
        const res = await modifyBuild(args || {});
        if (!res || !res.ok) {
          return {
            content: JSON.stringify({ ok: false, error: (res && res.error) || 'Failed to modify 3D workspace build.' }),
            summary: 'workspace build failed',
            isError: true,
          };
        }
        const payload = {
          ok: true,
          projectId: res.projectId || 'default',
          project: res.project || null,
          layout: res.layout || null,
        };
        return {
          content: JSON.stringify(payload),
          summary: `Updated 3D workspace (${(res.layout && res.layout.preset) || 'custom'} / ${(res.layout && res.layout.theme) || 'theme'})`,
        };
      },
    },
  ];

  return {
    defs,
    register(registry) {
      for (const def of defs) registry.register(def);
    },
  };
}

module.exports = {
  AVATAR_POOL,
  CUBICLE_TILE_SLOTS,
  pickAvatarForAgent,
  makeOverseerProvisioningTools,
};
