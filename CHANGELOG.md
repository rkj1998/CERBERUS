# Changelog

All notable changes to **Cerberus** are documented in this file.

## [Unreleased]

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
