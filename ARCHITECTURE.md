# Cerberus Architecture Guide

This document describes the internal runtime architecture of **Cerberus**: the Node sidecar harness, frozen event bus, loopback `ApiTicket` security model, React Three Fiber 3D state projection contract, and how to author custom governance-tiered ERP connectors and skills.

---

## 1. High-Level Process Model

Cerberus runs as a single local Node.js sidecar process (`sidecar/index.js`, default port `127.0.0.1:8787`) that serves the compiled 3D Command Center (`frontend/dist/`), executes the stateless multi-turn agent loop (`sidecar/loop.js`), enforces permissions and spend caps, and streams real-time telemetry over HTTP NDJSON and Server-Sent Events (SSE).

In desktop builds (`src-tauri/`), Tauri v2 embeds the Node binary + sidecar, manages OS keychain credentials (`ai.cerberus.harness`), and renders the Vite bundle inside a CSP-hardened WebView.

```mermaid
flowchart LR
  subgraph UI["Frontend (React 19 + Vite + R3F)"]
    Scene["3D Command Floor\n(CentralCore, AgentPods, Conduits)"]
    HUD["Floating Glassmorphic HUD\n(CrewRail, Inspector, Graph & Ledger)"]
    Store["commandStore.ts\n(SSE + NDJSON + Polling)"]
  end

  subgraph Sidecar["Node Sidecar (127.0.0.1:8787)"]
    Gate["Loopback Auth Gate\n(X-Cerberus-Token / ApiTicket)"]
    Loop["Agent Loop + Tools\n(sidecar/loop.js)"]
    ERP["ERP Runtime & Policies\n(sidecar/erp/index.js)"]
    Bus["Frozen U.bus Contract\n(shared/events.js)"]
    SSE["SSE Hub\n(sidecar/channels/sse.js)"]
    Audit["SHA-256 Compliance Export\n(sidecar/audit-export.js)"]
  end

  Store -- "POST /api/run (NDJSON)\nPOST /api/consent\nPOST /api/erp/run" --> Gate
  Gate --> Loop
  Gate --> ERP
  Gate --> Audit
  Loop --> Bus
  ERP --> Bus
  Bus --> SSE
  SSE -- "GET /api/channels/events?ticket=..." --> Store
  Store --> Scene
  Store --> HUD
```

---

## 2. Shared Module Boundary (`frontend/app/`)

The sidecar directly `require()`s 44 pure-logic CommonJS modules located in `frontend/app/` and `frontend/app/recipe-catalog/` (such as `runoutcome.js`, `pipeline.js`, `worldmodel.js`, `turnkinds.js`, `apiticket.js`).

To let `frontend/` run as modern ESM (`"type": "module"` for Vite 6 + React 19) without breaking Node's CommonJS `require()` in `sidecar/`:
- `frontend/app/package.json` explicitly declares `{ "type": "commonjs" }`.
- `sidecar/index.js` `serveStatic()` serves `frontend/dist/` when built, falling back to `frontend/` for any shared path.
- `scripts/stage-frontend-dist.mjs` copies `frontend/dist/` into `src-tauri/frontend-embed/` (Tauri WebView) and stages both `frontend/dist/` and `frontend/app/` into `src-tauri/frontend-dist/` (sidecar resource mirror).

---

## 3. Event Contract: NDJSON & SSE

### Frozen Schema (`shared/events.js`)
Every cross-boundary event is validated against `shared/events.js` (`SCHEMA_VERSION = 1`) via `shared/schema.js`. Key event families:
- **Agent Runtime:** `agent.run.start`, `agent.token`, `agent.reasoning`, `agent.tool_call`, `agent.tool_result`, `agent.waiting`, `agent.cost`, `agent.run.end`, `agent.run.error`.
- **Governance & Consent:** `permission.prompt`, `permission.response`, `connector_required`, `capdenied`, `budget.threshold`.
- **Logistics & Outbox:** `crew.tool_step`, `workitem.placed`, `workitem.delivered`, `channel.delivery`.

### Interactive Streaming (`POST /api/run`)
Interactive prompts from `CommandBar.tsx` stream newline-delimited JSON (`application/x-ndjson`), carrying token deltas (`agent.token`), tool calls, cost updates, and terminal `agent.run.end` / `agent.run.error` events.

### Live SSE Bridge (`GET /api/channels/events`)
- Authenticated via short-lived `?ticket=` query parameter (or `X-Cerberus-Token` header for CLI/Node clients).
- Emits an initial control frame `{"stream":"ready","cursor":"<epoch>:<seq>","reset":<bool>}` and 25 s JSON keepalives (`{}`).
- Autonomous runs (Night Shift cron, channel ingress) pass through `runTeeView()` in `sidecar/channels/sse.js`, which structurally strips `agent.tool_call` args and `agent.tool_result` summaries before broadcast.

---

## 4. Loopback Security, `ApiTicket` & CSP

Cerberus defends against cross-origin browser attacks and DNS rebinding using three layers (`sidecar/apiauth.js`):
1. **Host & Origin Pinning:** Only `127.0.0.1`, `localhost`, `::1`, and Tauri custom origins are admitted.
2. **Per-Launch Secret Token:** `sidecar/index.js` generates a cryptographically random `API_TOKEN` per launch and injects `window.__CERBERUS_API_TOKEN__` into `index.html` inside a per-response CSP-nonced `<script nonce="...">` tag. Every `fetch()` attaches `X-Cerberus-Token`.
3. **Scoped URL Tickets (`ApiTicket`):** Surfaces that cannot attach custom HTTP headers (`EventSource`, `/api/file` links) mint synchronous HMAC-SHA256 tickets (`st1.<exp36>.<nonce>.<sig>`) bound to a single method, resource scope, and short TTL (2–5 minutes). The master token is refused in query strings everywhere.
4. **CSP Enforcement:** Both `sidecar/index.js` and `src-tauri/tauri.conf.json` enforce strict `script-src`, `object-src 'none'`, `base-uri 'none'`, and loopback-pinned `connect-src`.

---

## 5. React Three Fiber 3D State Projection Contract

The 3D Command Center (`frontend/src/scene/`) is a pure visual projection of `commandStore.ts` — it never fabricates telemetry:

| 3D Element | Source Data | Visual Behavior |
| --- | --- | --- |
| **Central Core** (`CentralCore.tsx`) | `/api/health`, `/api/budget/status`, `/api/permissions` | Obsidian-titanium gyroscopic plinth; halo reflects system health, pending approvals (amber), active runs (cyan), or standby. |
| **Agent Pods** (`AgentPod.tsx`) | `/api/overseer` + SSE `agent.*` + `permission.prompt` | Emissive state machine: `idle` (slate), `streaming` (pulsing cyan), `approval` (amber beacon + vertical light column), `error` (crimson). |
| **Data Conduits** (`DataConduits.tsx`) | `agent.tool_call`, `crew.tool_step`, `workitem.*` | Smoked-glass spline casings remain readable at rest; bright light pulse orbs travel along the exact spline **only** when a real event fires (zero idle pulses). |
| **Peripheral Pylons** (`DataConduits.tsx`) | Interactive `onClick` / `onPointerOver` | Clicking routes to Files/Outbox (`WORKSPACE FS`, `OUTBOX`), ERP Workflows (`MCP CONNECTORS`), or Deep Process Logs (`SHELL`, `WEB`, `BROWSER`). |
| **Camera Rig** (`CameraRig.tsx`) | `cameraPreset` (`overview` / `focus` / `topdown`) | Initial skippable orbital fly-in settling into Overview; damped `OrbitControls` + keyboard shortcuts `1`, `2`, `3`. |

---

## 6. Authoring Custom ERP Skills & Connectors

### Option A: Declarative Custom Skills via UI or API
Admins can register custom skills via **ERP → + Create Custom Skill** or `POST /api/erp/skills`:
```json
{
  "name": "Freight Surcharge Auditor",
  "description": "Checks carrier fuel surcharges against contracted rate cards",
  "systems": ["SAP", "PostgreSQL"],
  "governanceTier": "read_only",
  "instructions": "Query carrier_invoices and flag any fuel surcharge > 14%."
}
```
Custom skills are persisted in `<WORKSPACES>/erp-data/custom-skills.json`.

### Option B: Built-In Skill Packs & Connectors (`erp-skills/` + `sidecar/erp/index.js`)
1. Add a folder `erp-skills/<slug>/SKILL.md` with YAML frontmatter (`name`, `slug`, `version`, `governanceTier`, `systems`, `requires`).
2. Register the skill metadata in `erp-skills/catalog.json` with one of the three governance tiers:
   - `read_only`
   - `stage_draft`
   - `commit_write_requires_approval`
3. Implement its connector handler in `sidecar/erp/index.js`:
   - Emit `agent.run.start`, `agent.tool_call`, and `agent.tool_result` for each real step.
   - Populate `steps[]` (for the Execution Timeline & Developer Logs) and `diffRows[]` (for the Business View diff table).
   - For `commit_write_requires_approval` skills, delegate to `runCommitGatedWorkflow()` so workspace variance policies (`erp-data/policies.json`) and live `permission.prompt` human approval gates are enforced automatically.
   - For `stage_draft` skills, write reviewable JSON/CSV artifacts to `<WORKSPACES>/erp-outbox/` and emit `workitem.delivered` with `finalQueueId: 'outbox'`.

### Signed Compliance Exports (`sidecar/audit-export.js`)
`GET /api/audit/export?format=json|csv` merges durable `runStore` history with enriched ERP `toolCalls`, `approvals`, `steps`, and `diffRows`, computes a canonical `SHA-256` digest over the serialized payload, and returns it in both `X-Cerberus-Digest` and the export body (`integrity.digest` for JSON; `# cerberus-compliance-export/v1 ... sha256=<hex>` for CSV).
