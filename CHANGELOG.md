# Changelog

All notable changes to **Cerberus** are documented in this file.

## [Unreleased]

### Phase 2 — Cinematic 3D Command Center (2026-12-06)
- **React 19 + TypeScript + Vite + Tailwind CSS + R3F Frontend (`frontend/`):**
  - Scaffolded Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing` + `motion/react` while preserving all 44 shared CommonJS `frontend/app/` modules and `recipe-catalog/` via `frontend/app/package.json` (`"type": "commonjs"`).
  - Updated `sidecar/index.js` `serveStatic()` to serve `frontend/dist/` when built with `window.__CERBERUS_API_TOKEN__`, `window.__CERBERUS_DEV__`, and CSP script nonces intact.
  - Added `npm run build:frontend` and `npm run dev:frontend` scripts in root `package.json`.
- **Obsidian-and-Titanium 3D Spatial Architecture (`frontend/src/scene/`):**
  - **Central Core (`CentralCore.tsx`):** Gyroscopic obsidian-and-titanium orchestrator reflecting live spend ledger, policy grants/bypass mode, and sidecar health.
  - **Agent Pods (`AgentPod.tsx`):** Faceted radial nodes reflecting live SSE/NDJSON agent state via emissive materials (idle slate, pulsing cyan when streaming, amber beacon on `permission.prompt` / `connector_required`, crimson on `agent.run.error`).
  - **Event-Driven Data Conduits (`DataConduits.tsx`):** Spline tubes connecting pods to peripheral Workspace FS, Shell, Web, Browser, MCP, and Outbox pylons; light pulses animate strictly on real `agent.tool_call`, `crew.tool_step`, and `workitem.*` events (zero idle pulses).
  - **Camera & Post-Processing (`CameraRig.tsx`, `CommandScene.tsx`):** Damped `OrbitControls` with smooth presets (`1` Overview, `2` Focus Agent, `3` Topology Top-Down), selective Bloom, and Vignette.
- **Floating Glassmorphic HUD (`frontend/src/components/`):**
  - **Top Bar (`TopBar.tsx`):** Live SSE/health telemetry, camera preset pills, spend/policy ledger, and reconnect controls.
  - **Left Collapsible Crew Rail (`CrewRail.tsx`):** Live `/api/overseer` crew list with status LEDs, model info, and live token/cost burn rate.
  - **Right Slide-Over Inspector (`InspectorDrawer.tsx`):** Live streaming transcript (`POST /api/run` NDJSON + SSE), signed `/api/file` workspace file links, and one-click `Allow Once` / `Session` / `Always` / `Deny` approval cards wired to `POST /api/consent`.
  - **Bottom Command Bar (`CommandBar.tsx`):** Omni-prompt input with run cancellation (`POST /api/cancel`) and push-to-talk voice capture (`POST /api/stt`).

### Phase 1 — Audit, Rebrand & Strip Pixel Art (2026-12-06)
- **Rebranded codebase from StarNet to Cerberus:**
  - Updated `package.json` (`cerberus-harness`), CLI binary (`cerberus` via `bin/cerberus.js`, `bin/cerberus`, `bin/cerberus.cmd`), and `sidecar/cli-link.js`.
  - Updated Tauri desktop identifiers (`ai.cerberus.harness`, `productName: "Cerberus"`, `cerberus-desktop`), window title (`Cerberus`), keychain service, and local data/workspace paths across `src-tauri/` and `sidecar/`.
  - Added canonical `CERBERUS_*` environment variable support and `X-Cerberus-Token` header handling while preserving backward-compatible fallbacks.
  - Preserved all required upstream MIT, Apache-2.0, SIL OFL, and LGPL notices in `LICENSE` and `NOTICE.md`.
- **Stripped pixel-art assets & legacy station UI:**
  - Removed `gal/`, `maps-catalog/`, `frontend/assets/`, `frontend/agent-demo/`, `frontend/dev/`, `frontend/js/`, `frontend/css/`, and all pixel-art renderers and station skins in `frontend/app/`.
  - Preserved the 44 pure-logic `frontend/app/` modules and `frontend/app/recipe-catalog/` required by `sidecar/`.
- **Minimal Diagnostic Shell:**
  - Replaced `frontend/index.html` with a zero-asset, CSP-compliant diagnostic shell (`frontend/diagnostic.css`, `frontend/diagnostic.js`) connected to `/api/channels/events` via scoped SSE tickets (`ApiTicket`), displaying live agent states, active tool calls, pending approvals (`POST /api/consent`), and the raw SSE event stream.
