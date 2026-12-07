# Cerberus

**Local-First 3D Multi-Agent Command Center & Enterprise ERP Automation Platform**

[![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)](LICENSE)

Cerberus is an MIT-licensed, local-first desktop and browser harness for orchestrating real AI agent teams across corporate ERP systems (**Odoo, NetSuite, SAP, QuickBooks, PostgreSQL**) with zero-trust human-in-the-loop approval gates, OS keychain secret isolation, and cryptographic compliance auditing.

---

## Core Capabilities

### 1. Cinematic 3D Topological Command Center
- **Obsidian-and-Titanium 3D Floor:** Built with React 19, TypeScript, Vite, React Three Fiber, Three.js post-processing, and `motion/react`.
- **Truthful Spatial Telemetry:**
  - **Central Core:** Displays live spend ledger, policy grant/bypass status, and sidecar health.
  - **Agent Pods:** Reflect real-time SSE/NDJSON agent state via emissive materials — idle slate, pulsing cyan when streaming, amber beacon on `permission.prompt` / `connector_required`, crimson on `agent.run.error`.
  - **Event-Driven Data Conduits:** Smoked-glass fiber-optic casings connect pods to Workspace FS, Shell, Web, Browser, MCP Connectors, and Outbox pylons; high-energy light pulses animate **strictly** when real `agent.tool_call`, `crew.tool_step`, or `workitem.*` events fire.
  - **Interactive Pylons & Camera Presets:** Click any 3D pylon to open its corresponding drawer/modal, or switch camera presets via `1` (Overview), `2` (Focus Agent), and `3` (Top-Down).

### 2. Zero-Trust Governance & Secret Isolation
- **Human-in-the-Loop Approval Gates:** High-stakes tool calls and mutating ERP commits halt and emit a live `permission.prompt` card in the 3D HUD (`Allow Once`, `Session`, `Always`, `Deny`) wired to `POST /api/consent`.
- **OS Keychain & Loopback Security:** Provider API keys live in the OS keychain (Tauri desktop) or sidecar credential store — never in browser `localStorage`. Every `/api/*` call requires loopback Host/Origin checks and a per-launch `X-Cerberus-Token` (or short-lived HMAC-SHA256 `ApiTicket` for SSE/file URLs).
- **Configurable Policies & Workspace Branding:** Tune auto-approval variance thresholds (`$` and `%`), daily spend caps, Night Shift autonomous schedules, workspace display titles, and accent theme presets (`Obsidian Cyan`, `Emerald Ops`, `Titanium Amber`) directly in the UI (`GET/POST /api/erp/policies`).

### 3. Governance-Tiered Enterprise ERP Skill Packs (`erp-skills/`)
Every ERP workflow declares an explicit governance tier:
- `read_only` — Non-mutating SQL/API queries and contract/ledger audits.
- `stage_draft` — Drafts purchase orders, collection notices, or vendor records strictly into `erp-outbox/` for human review.
- `commit_write_requires_approval` — Mutating ERP ledger writes gated by variance policy thresholds and interactive `permission.prompt` approval cards.

**8 Built-In Runnable ERP Skills** (plus a **+ Create Custom Skill** builder in the UI):
1. `invoice-po-reconcile` (`commit_write_requires_approval`) — Vendor invoice CSV/PDF vs. PO ledger variance reconciliation.
2. `three-way-match-ap` (`commit_write_requires_approval`) — Invoice + PO + Warehouse Receiving Slip 3-way AP match.
3. `gl-month-end-reconcile` (`commit_write_requires_approval`) — Bank statement CSV vs. ERP GL cash reconciliation & JE drafts.
4. `inventory-exception-guard` (`stage_draft`) — Night Shift low-stock & stalled order scan drafting supplier restock POs to `OUTBOX`.
5. `ar-collections-guard` (`stage_draft`) — Overdue AR aging & credit-limit exposure check staging collection reminders.
6. `vendor-kyc-onboarding` (`stage_draft`) — Tax ID (EIN/GST/VAT), ACH/IBAN, and COI validation before staging vendor master records.
7. `contract-clause-auditor` (`read_only`) — Extracts auto-renewal deadlines, Net terms, and liability caps from vendor contracts.
8. `erp-ledger-audit` (`read_only`) — Non-mutating AP/AR subledger and GL trial balance checks.

### 4. Deep Process Timeline & Signed SHA-256 Compliance Exports
- Switch between **3D Floor** and **Graph & Ledger** to inspect multi-step execution timelines in **Business View** (matched vs. flagged diff tables, plain-English summaries, approval history) or **Developer Logs** (raw tool JSON inputs/outputs, timestamps, latency, searchable SSE feed).
- Export complete compliance reports (`GET /api/audit/export?format=json|csv`) with a deterministic **SHA-256 integrity digest** (`X-Cerberus-Digest`).

---

## Quick Start

### Prerequisites
- **Node.js** `>= 18` (Node 22 LTS recommended)
- Optional for desktop packaging: **Rust / Cargo** toolchain (`tauri build`)
- Optional for 100% local inference: **Ollama** running at `http://127.0.0.1:11434`

### Run Locally (Browser Command Center + Node Sidecar)
```bash
# 1. Install sidecar & frontend dependencies
npm install
npm --prefix frontend install

# 2. Build the 3D Command Center bundle
npm run build:frontend

# 3. Start the Cerberus sidecar + UI on http://127.0.0.1:8787
npm start
```

Open `http://127.0.0.1:8787` in your browser. Click **Engines** to configure OpenRouter, Anthropic, OpenAI, Google/Gemini, or scan local **Ollama** models, or click any **Quick-Start** chip to test an ERP workflow immediately.

### Headless CLI (`cerberus`)
```bash
node bin/cerberus.js --version
node bin/cerberus.js -p "Audit open purchase order variances"
```

### Desktop Packaging (Tauri v2)
```bash
# Development desktop shell (auto-builds frontend/dist first)
npm run desktop:dev

# Production desktop installer (Windows NSIS / macOS DMG)
npm run desktop:build
```

---

## Enterprise Integration, Deployment & Support Services

Cerberus is open-core under the MIT License so engineering and finance teams can inspect, audit, and self-host the entire runtime on-premise or in air-gapped VPCs.

For organizations deploying Cerberus into production ERP environments, we offer commercial services including:
- **Custom ERP Connector Engineering:** Production-hardened, read/write MCP connectors for SAP S/4HANA, NetSuite SuiteTalk, Odoo XML-RPC/JSON-RPC, QuickBooks Online/Enterprise, and custom PostgreSQL/Snowflake warehouses.
- **On-Premise & Air-Gapped Deployment:** Signed enterprise desktop installers, SSO/IdP integration, private Ollama/vLLM model routing, and SOC 2 / SOX audit pipeline integration.
- **Dedicated Support & Governance Tuning:** Custom skill pack authoring, approval workflow design, SLA-backed support, and security architecture reviews.

See [ARCHITECTURE.md](ARCHITECTURE.md) for deep technical documentation on extending Cerberus with custom ERP connectors and skills.

---

## License & Attribution

Cerberus is released under the **MIT License** (see [LICENSE](LICENSE)). All required upstream third-party notices and credits are preserved in [NOTICE.md](NOTICE.md).
