# Changelog

All notable changes to **Cerberus** are documented in this file.

## [Unreleased]

### Milestone L — Architectural Studio Themes, PBR Floor Detail, Overhead Pendant Lamps & Dossier Corridor Handoffs (2026-12-18)
- **4 New Architectural Studio Themes & Preset Pairings (`frontend/src/scene/themes.ts`, `frontend/src/scene/workspacePresets.ts`):**
  - Added **Nordic Oak** (`nordic-oak`), **Obsidian Gold** (`obsidian-gold`), **Blueprint Studio** (`blueprint-studio`), and **Cyber Foundry** (`cyber-foundry`) alongside the existing 4 studio themes in `ENVIRONMENT_THEMES` and `THEME_LIST`.
  - Added `recommendedTheme` pairings and corridor `floor_accent` channels across `WORKSPACE_PRESETS`.
- **Upgraded Procedural PBR Floor Textures (`frontend/src/scene/textures.ts`):**
  - Upgraded `buildFloorMaps()` to `1024x1024` color and roughness maps with beveled tile/plank seams, deterministic per-tile roughness/tone micro-variation, and inlaid metallic corridor runner strips.
- **Overhead Pendant Bar Lamps, Refined Trim & Grounded Cubicle Props (`frontend/src/scene/AgentPod.tsx`, `frontend/src/scene/OperationsComplex.tsx`):**
  - Added `CubicleOverheadLamp` above the central Executive Cubicle and each specialist cubicle, casting a downward light pool that brightens during `streaming`, softens when `idle`, and shifts to warm amber during `approval`.
  - Toned down side partition rim strips into refined architectural accent trim so the overhead lamp and desk glow lead visually.
  - Enriched cubicle interiors and `ErgonomicDeskMesh` with dual 3-segment curved monitors with subtle animated screen glow, desk task lamps, coffee mugs, under-desk cable trays, articulated 5-star office chairs, and corner planters.
- **Corridor-Only Transit & 3D Dossier Handoff Animation (`frontend/src/scene/AgentPod.tsx`, `frontend/src/scene/DataConduits.tsx`):**
  - Filtered legacy capability/pylon waypoints via `isMeaningfulCorridorTransit` so agents remain seated at their dual-monitor desks during local work and walk corridor paths only for task handoffs, Overseer reporting, or Outbox deliveries.
  - Added `DossierHandoffRunner` to carry a glowing 3D dossier/file-folder along the corridor path to the target cubicle doorway with an expanding transfer ring pulse, paired with `ActiveFloorPathIndicator` in `DataConduits.tsx`.

### Milestone K — Native `render_pdf` Publisher, Clean Math/Table Typesetting & Auto-Trigger Center Decision Stage (2026-12-16)
- **Built-In `render_pdf` Tool (`sidecar/tools/builtin/render-pdf.js`, `sidecar/capability/registry.js`, `sidecar/index.js`):**
  - Added native `render_pdf` under the `cabinet` capability grant so both **OVERSEER** and specialist document/editor agents (`LATEX-EDITOR`, `REPORT-SYNTHESIZER`) can convert Markdown, HTML, or existing workspace files directly into styled multi-page PDFs inside `<activeProject>/OUTBOX/<filename>.pdf` via headless Microsoft Edge/Google Chrome (`--print-to-pdf`, with Python `weasyprint`/`reportlab` fallback).
  - Automatically normalizes raw `$...$` and `$$...$$` LaTeX math delimiters into clean Unicode typography (`p = .8`, `≥`, `≤`, `×`, `±`, Greek letters, superscripts/subscripts) while preserving currency figures (`$1,250`), and adapts table typography + auto-landscape page orientation (`>= 7` columns) with `word-break: normal; overflow-wrap: break-word` so wide tables never break mid-word.
  - Updated `GET /api/outbox/:filename` to serve clean PDF metadata (`Size` + `Pages`) in the Staged Deliverables preview while preserving binary PDF downloads.
- **Auto-Trigger Center Decision Stage via `approval.requested` (`shared/events.js`, `sidecar/observer.js`, `sidecar/index.js`, `frontend/src/types/cerberus.ts`, `frontend/src/store/commandStore.ts`, `frontend/src/components/DecisionStageModal.tsx`):**
  - Added structured `approval.requested` SSE events emitted over `/api/channels/events` (`chanEmit`) and `/api/observe` whenever OVERSEER pauses with an Outbox/deliverable approval summary, hits an Outbox/PDF `permission.prompt`, or pauses at an ERP ledger approval gate (and mirrored `browser.activity` onto `chanEmit` for real-time Live Browser updates).
  - Wired `DecisionStageModal.tsx` and `commandStore.ts` to auto-open on `approval.requested` displaying the full-width summary table, extracted target Outbox file pills, and a one-click **`Approve & Commit to Outbox`** button.

### Milestone J — RFC-4180 CSV Auto-Sanitization, Provisioned Smart Cache & Sub-Agent Reasoning Trace Capture (2026-12-16)
- **RFC-4180 `.csv` Auto-Validation & Sanitization on `fs_write` (`sidecar/tools/builtin/csv-sanitizer.js`, `sidecar/tools/builtin/fs.js`):**
  - Added `sanitizeCsvRfc4180()` wired automatically into `fs.write` whenever the target path ends with `.csv` (including all `OUTBOX/*.csv` deliverables).
  - Repairs stray unescaped inner double quotes (`"` → `""` inside quoted fields, including tricky edge cases like `"Title "Alpha"",2024` and `"She said "yes", then left",ok`), normalizes inconsistent row column counts to match the header row (padding short rows and merging trailing overflow cells cleanly), and serializes strictly per RFC-4180 so Excel and `pandas.read_csv()` open every Outbox CSV cleanly.
- **`cacheEnabled` Support in Overseer Provisioning & `SquadSetupCard.tsx` (`sidecar/tools/builtin/overseer-provisioning.js`, `sidecar/index.js`, `frontend/src/components/SquadSetupCard.tsx`, `types/cerberus.ts`, `lib/api.ts`, `store/commandStore.ts`):**
  - Added `cacheEnabled` (boolean, defaulting to `true` for specialist workers unless explicitly set `false`) across `propose_crew_setup`, `provision_crew_and_rooms`, `executeProvisionCrewAndRooms`, and `POST /api/elicitation/submit`.
  - Added a per-agent **Cache / No Cache** toggle pill inside `SquadSetupCard.tsx` so operators can inspect or override Smart Token Cache per specialist during one-click deployment.
- **Sub-Agent `include_reasoning: true` & `thinkingTrace` Capture (`sidecar/providers/openrouter.js`, `sidecar/providers/openai-compatible.js`, `sidecar/loop.js`, `sidecar/tools/builtin/orchestration.js`, `sidecar/index.js`):**
  - Enabled `include_reasoning: true` on OpenRouter and delegated `team.dispatch` requests (with automatic 400 self-heal/drop if an upstream rejects the parameter) and fixed `openrouter.js` to stream every `reasoning_content`, `reasoning`, and `reasoning_details` delta continuously instead of dropping delta text.
  - Enhanced `team.dispatch` worker finalization to merge streamed `agent.thinking` deltas, message `reasoning_content`, and inline `<think>...</think>` blocks into `thinkingTrace` (and strip raw `<think>` tags from `findings`), populating both the Thinking Process accordion and exported JSON transcripts.

### Milestone I — Central Executive Cubicle, LED Edge Status Lighting & Live Agent Web Browser Viewport (2026-12-16)
- **Architectural Studio Overhaul — Zero Glowing Cylinders (`frontend/src/scene/AgentPod.tsx`, `CommandScene.tsx`, `OperationsComplex.tsx`, `DataConduits.tsx`, `CrewAvatar.tsx`, `PlacementSlots.tsx`, `layout.ts`, `workspacePresets.ts`):**
  - Completely removed the central glowing energy cylinder (`CentralCore` tube), glowing floor concentric rings, and all glowing capability pylons (`WEB / SEARCH`, `HEADLESS BROWSER`, `WORKSPACE FS`, `SHELL EXEC`, `OUTBOX`, `MCP`) from the 3D scene.
  - Built a spacious **Central Executive Command Cubicle** at `[0, 0, 0]` for the primary **OVERSEER** featuring frosted-glass & brushed-slate partition walls, wide open front entrance, L-shaped dual-monitor executive command desk, and the **CEREBERUS** hound crest inlaid cleanly on the cubicle floor.
  - Replaced specialist cylindrical pods with 3-sided frosted-glass & slate architectural cubicles facing the central hub, and added live **Cubicle Rim & Partition Edge Accent Lighting** to every cubicle (subtle ambient trim when idle, smooth pulsing cyan/emerald LED trim when working/streaming, warm amber trim when awaiting approval, and crimson alert on error).
- **Live Agent Web Browser & Search Stream (`sidecar/index.js`, `sidecar/observer.js`, `shared/events.js`, `frontend/src/components/LiveBrowserModal.tsx`, `TopBar.tsx`, `commandStore.ts`, `api.ts`):**
  - Added structured `browser.activity` SSE events (`action: search | visit | extract`, `query`, `url`, `title`, `status`, `durationMs`, `extractedPreview`, extracted `links`, and optional `screenshotDataUrl`) whenever any lead or sub-agent invokes `web_search`, `web_fetch`, or `browser_*` tools.
  - Added `GET /api/browser/session`, `POST /api/browser/live-capture` (toggle for optional background Playwright/Chromium page screenshots on `web_fetch`), and `POST /api/browser/session/clear`.
  - Built `LiveBrowserModal.tsx` and a **Web View** TopBar button (with live pulsing activity badge) supporting full modal and compact Picture-in-Picture (PiP) auto-pop modes, address bar, clickable session history strip, live Chromium frame or formatted Live Reader Preview, and an **Extracted Links & Sources** side strip.

### Milestone G.2 — Streaming Chunked Capture Upload & 14-Step Sub-Agent Wrap-Up Cap (2026-12-16)
- **Streaming Chunked Capture Upload (`sidecar/index.js`, `sidecar/observer.js`, `shared/events.js`, `frontend/src/lib/api.ts`, `frontend/src/components/CaptureControls.tsx`):**
  - Added `POST /api/captures/chunk` accepting raw `application/octet-stream` chunks with `X-Upload-Id`, `X-Filename`, and `X-Final: 1` headers, appending each chunk directly to `<activeProject>/OUTBOX/captures/<filename>` via `fs.appendFileSync` without buffering entire videos in memory, and triggering optional `ffmpeg` `.mp4` transcoding + `captures.updated` and `outbox.updated` SSE events on finalization.
  - Updated `CaptureControls.tsx` and `api.ts` (`uploadCaptureChunk`) to record at **30 fps** and **2.5 Mbps** with a **3000ms** `MediaRecorder` timeslice (`recorder.start(3000)`), uploading each chunk sequentially as an `ArrayBuffer` (with transient retry) in real time so recordings of arbitrary length save reliably without `Failed to fetch` or browser memory bloat.
- **Prevent Long Sub-Agent Dispatch Timeouts (`sidecar/index.js`, `sidecar/loop.js`):**
  - Defaulted `ORCH_WORKER_MAX_ITERS` to **14 steps** (overridable via `WORKER_MAX_ITERS`) and added a proactive `<wrap_up_synthesis>` system prompt on step **13** (`turns === maxIters - 2`) in `sidecar/loop.js` so parallel `team.dispatch` workers synthesize and return verified findings cleanly well before the 480s wall-clock timeout.

### Milestone H — Resizable Transcript Drawer, Auto-Expanding Prompt Composer, Rich Multi-Agent Thinking/Delegation Cards & Transcript Export (2026-12-16)
- **Live Reasoning & Enriched Multi-Agent Delegation Telemetry (`sidecar/providers/openai-compatible.js`, `anthropic.js`, `gemini.js`, `sidecar/loop.js`, `sidecar/tools/builtin/orchestration.js`, `sidecar/observer.js`, `shared/events.js`, `sidecar/index.js`):**
  - Added streaming `agent.thinking` emission capturing `reasoning_content`, `reasoning`, `reasoning_details`, Anthropic `thinking_delta`, Gemini `thought` parts, and incremental inline `<think>...</think>` tag splitting (stripping `<think>` blocks cleanly out of visible answer tokens).
  - Emitted enriched per-worker `team.dispatch` SSE events (`phase: 'start' | 'end'`) carrying `targetAgent`, `targetLabel`, `model`, `assignedTask`, `thinkingTrace`, `toolCallsSummary`, `findings`, `tokens`, `costUsd`, and `durationMs`.
  - Added `POST /api/transcripts/export` saving `.md` and `.json` exports directly into `<activeProject>/OUTBOX/transcripts/` and emitting `outbox.updated`.
- **Resizable Transcript Drawer, Auto-Expanding Composer, Rich Cards & Export (`frontend/src/components/InspectorDrawer.tsx`, `CommandBar.tsx`, `TranscriptCards.tsx`, `commandStore.ts`, `api.ts`, `cerberus.ts`):**
  - Added a left-edge drag-to-resize handle (`340px`–`65vw`, persisted in `localStorage`) and a **Wide / Compact** header toggle on `InspectorDrawer.tsx`.
  - Upgraded `CommandBar.tsx` from a single-line input to an auto-expanding `<textarea>` (`44px`–`220px`, growing smoothly upward) with `Enter` to submit, `Shift + Enter` for newlines, and a quick Clear (`×`) button.
  - Added `ThinkingAccordion` (live streaming + collapsible) on both Overseer responses and sub-agent delegation cards, plus rich `AgentHandoffCard` rendering **Assigned Directive**, **Thinking Process**, **Tools Invoked**, and expandable formatted Markdown **Sub-Agent Findings & Output** with token/cost/duration pills.
  - Added an **Export** header menu (`Export Markdown (.md)` and `Export Full JSON (.json)`) triggering instant browser downloads while persisting copies into `<activeProject>/OUTBOX/transcripts/`.

### Milestone G.1 — Project-Scoped Outbox, Active Project Files & WebView2 Recording Reliability (2026-12-16)
- **Project-Scoped Outbox, `fs.write` `OUTBOX/` Resolution & `/api/files` (`sidecar/index.js`, `sidecar/tools/builtin/fs.js`, `sidecar/observer.js`, `shared/events.js`):**
  - Updated `GET /api/outbox`, `GET /api/outbox/:filename`, and `GET /api/outbox/file` to read strictly from the currently active project's isolated `OUTBOX/` directory (`activeProject.outboxDir`) while automatically migrating/surfacing any files written into `<activeProject>/workspace/OUTBOX/`.
  - Updated `fs.js` and `runOnce` so relative `OUTBOX/...` tool paths resolve directly into `activeProject.outboxDir`, relative workspace paths default to `activeProject.workspaceDir`, and writes into `OUTBOX/` emit `outbox.updated` over SSE (`observer.js` + `shared/events.js`) so the TopBar badge and drawers refresh live.
  - Added `GET /api/files` and `GET /api/files/raw` to list and serve active project `OUTBOX/` and `workspace/` files directly in the Inspector `Files` tab.
- **Tauri WebView2 Screen Recording Fallback & 512 MB Binary Captures (`src-tauri/src/main.rs`, `frontend/src/components/CaptureControls.tsx`, `frontend/src/lib/api.ts`, `frontend/src/store/commandStore.ts`, `frontend/src/components/InspectorDrawer.tsx`, `sidecar/index.js`):**
  - Enabled `--enable-features=GetDisplayMediaSet` on Windows WebView2 in `src-tauri/src/main.rs` and updated `CaptureControls.tsx` to seamlessly fall back to 60fps 3D Studio Canvas Recording (`canvas.captureStream(60)` / offscreen composite canvas with supported WebM VP9/VP8/default `MediaRecorder`) whenever `getDisplayMedia` is unavailable or rejected in Tauri WebView2—eliminating `"not available"` errors.
  - Raised `POST /api/captures` binary payload limit to 512 MB using raw `application/octet-stream` uploads with `X-Filename` headers, and added HTTP `Range` (`206 Partial Content`) playback on `GET /api/captures/:filename`.
  - Wired `outbox.updated` SSE hydration and `projectFiles` rendering inside `commandStore.ts` and `InspectorDrawer.tsx`.

### Milestone F.2 — Purge User-Facing StarNet Leaks & Fix Native Cereberus Project Provisioning (2026-12-16)
- **Full User-Facing & LLM-Facing StarNet Purge (`sidecar/`, `shared/`, `frontend/app/`, `frontend/src/components/InspectorDrawer.tsx`, `sidecar/manual.js`):**
  - Replaced all user-facing and LLM-facing `"StarNet"` / `"STARNET"` prose strings across 225 files (system prompts, tool descriptions, personas, refusal/error messages, diagnostics, and Inspector workspace import copy) with **Cereberus**, while preserving internal legacy env/header compatibility and `workspace-candidates.js` migration paths.
  - Rewrote `sidecar/manual.js` into the native `<cereberus_operator_manual>` describing the 3D Command Center, isolated projects, zero-trust approvals, and native provisioning tools.
- **Native Provisioning Serialization, Project-Scoped Persistence & Legacy Bridge Removal (`sidecar/tools/builtin/overseer-provisioning.js`, `sidecar/capability/registry.js`, `sidecar/tools/builtin/orchestration.js`, `sidecar/index.js`):**
  - Fixed `propose_crew_setup`, `provision_crew_and_rooms`, and `modify_workspace_build` to declare `schema` (instead of `parameters`), set `briefExempt: true`, and return structured `{ content: JSON.stringify(...), summary, control }` tool results instead of raw objects (`[object Object]`).
  - Guaranteed `saveAgentRoster()`, `executeProvisionCrewAndRooms()`, `executeModifyWorkspaceBuild()`, and `POST /api/elicitation/submit` persist new specialists and 3D cubicles directly into the active project's isolated `roster.json` and `workspace-layout.json` and broadcast both `roster.updated` and `workspace.updated` SSE events.
  - Removed broken legacy browser-station bridge tools (`team.summon`, `station.status`, `team.config`, `station.layout`, etc.) from `CAP_REGISTRY.orchestrator` and rewrote the `[ORCHESTRATION]` system prompt so OVERSEER always uses Cereberus's native `propose_crew_setup`, `provision_crew_and_rooms`, `modify_workspace_build`, and `team.dispatch` tools.
- **Explicit Worker Callsigns on Delegation Rows & Live Zero-Refresh Provisioning Hydration (`shared/events.js`, `sidecar/observer.js`, `sidecar/index.js`, `frontend/src/lib/api.ts`, `frontend/src/store/commandStore.ts`, `frontend/src/components/TranscriptCards.tsx`):**
  - Added full active-project `roster`, `layout`, and `project` payloads to `roster.updated` and `workspace.updated` SSE events (and `POST /api/elicitation/submit` HTTP responses), wiring `roster.updated` through `sidecar/observer.js` and `shared/events.js`.
  - Updated `commandStore.ts` (`submitElicitation` and SSE `EventSource` / NDJSON `ingestEvent`) to hydrate `agents`, `furnitureItems`, `environmentTheme`, `workspacePreset`, and project crew counts immediately on response and SSE arrival (with `refreshWorkspaceState()` fallback) so newly provisioned agents and 3D cubicles appear instantaneously with zero manual browser refresh.
  - Upgraded `team_dispatch` / `AgentHandoffCard` / `ToolCallCard` target extraction (supporting multi-worker arrays and truncated JSON summaries) to render explicit worker callsigns (e.g., `Delegated to WEB-RESEARCHER, COMPETITOR-ANALYST`).

### Milestone G — Built-In Screen Recorder & HD Screenshot Capture for Demo & Pitch Decks (2026-12-16)
- **Automatic Project Outbox Capture Storage & Optional FFmpeg Transcoding (`sidecar/index.js`):**
  - Added `GET /api/captures`, `POST /api/captures` (raw binary up to 150 MB + base64 JSON fallback), `GET /api/captures/file`, and `POST /api/captures/open-folder`, saving timestamped `.png` screenshots and `.webm` recordings (plus automatic `.mp4` H.264/yuv420p conversion when `ffmpeg` is present on `PATH`) directly into the active project's `OUTBOX/captures/` folder with project & session metadata (`captures-index.json`).
- **TopBar Studio Recorder, HD Screenshot & Recent Captures Popover (`frontend/src/components/CaptureControls.tsx`, `TopBar.tsx`, `CommandScene.tsx`, `api.ts`, `cerberus.ts`):**
  - Enabled `preserveDrawingBuffer: true` on the Three.js WebGL `<Canvas>` in `CommandScene.tsx` for lossless full-resolution PNG screenshots and 60fps `canvas.captureStream(60)` stage capture.
  - Added compact **Screenshot (`Camera`)** and **Record (`Video` / pulsing red `REC MM:SS` timer)** controls in `TopBar.tsx` supporting two 60fps / 8 Mbps recording modes: **Full Workspace** (`getDisplayMedia` with `preferCurrentTab: true`) and **Clean 3D Stage** (`canvas.captureStream(60)` without HUD overlays).
  - Built the **Studio Recorder & Captures** popover with authenticated inline `<video>` / `<img>` playback previews, 1-click download, and native **Open Folder** action.

### Milestone F.1 — Delete Projects & Sessions From TopBar Dropdown (2026-12-16)
- **Sidecar Project & Session Deletion (`sidecar/project-manager.js`, `sidecar/index.js`):**
  - Added `deleteProject(projectId)` and `DELETE /api/projects/:projectId`, refusing deletion of the sole remaining project (`400`), cleaning up `<projectsRoot>/<projectId>/` and its cache instance, and automatically activating the next available project + emitting `project.switched` over SSE when the active project is deleted.
  - Added `deleteSession(projectId, sessionId)` and `DELETE /api/projects/:projectId/sessions/:sessionId`, removing the session JSON file and seamlessly switching to the most recent remaining session (or auto-creating a clean `Session #1` if the last session was removed).
- **TopBar Dropdown Trash Icons & Inline Confirmation (`frontend/src/components/TopBar.tsx`, `api.ts`, `commandStore.ts`):**
  - Added `deleteProjectApi` / `deleteSessionApi` and store actions (`commandActions.deleteProject`, `commandActions.deleteSession`).
  - Rendered crisp `Trash2` bin buttons on every project row (hidden when only 1 project exists) and every session row inside the TopBar Project & Session Switcher dropdown, revealing an inline `Delete? [Confirm] [×]` confirmation without triggering row selection.

### Milestone F — Multi-Project Workspaces, Guided Overseer Onboarding & Per-Agent Context Window Handoffs (2026-12-16)
- **Isolated Multi-Project & Multi-Session Storage (`sidecar/project-manager.js`, `sidecar/index.js`, `sidecar/agent-cache.js`, `shared/events.js`, `sidecar/observer.js`):**
  - Implemented isolated per-project workspaces under `~/.cerberus/projects/<projectId>/` (or `<CERBERUS_WORKSPACES>/projects/<projectId>/` when overridden) where every project maintains its own `workspace/`, `OUTBOX/`, `roster.json`, `workspace-layout.json`, `agent-cache.json`, and `sessions/` transcripts, spend/savings ledger, and context snapshots.
  - Added REST routes: `GET /api/projects`, `POST /api/projects` (provision from blueprint or custom goal), `POST /api/projects/:projectId/activate` (hot-switches active project, roster, 3D layout, and cache, broadcasting `project.switched`), `GET /api/projects/:projectId/sessions`, `POST /api/projects/:projectId/sessions`, `POST /api/projects/:projectId/sessions/:sessionId/activate`, `GET /api/agents/:agentId/context`, and `POST /api/agents/:agentId/context/reset`.
- **Guided Overseer New-Project Wizard & Single-Row Project Switcher (`frontend/src/components/NewProjectWizardModal.tsx`, `TopBar.tsx`, `commandStore.ts`, `api.ts`):**
  - Added a **Project & Session Switcher** dropdown in `TopBar.tsx` with 1-click project hot-switching, session thread switching, `+ New Session`, and `+ New Project`, while keeping TopBar cleanly single-row across laptop and desktop viewports.
  - Built `NewProjectWizardModal.tsx` with 5 one-click guided blueprints (**AP & Invoice Audit**, **Legal & Contract Review**, **Engineering & QA Sprint**, **Research & Intel Desk**, **Custom — Ask Overseer**), live crew/theme/layout/starter-file previews, optional engine/model override, and 1-click **Create & Provision Workspace**.
- **Per-Agent Context Window Meters & Smart Handoff Compaction (`frontend/src/components/ContextHandoffModal.tsx`, `CrewRail.tsx`, `AgentPod.tsx`, `App.tsx`):**
  - Tracked `contextTokensUsed`, `modelMaxContext` (resolved from `provider-catalog.js`), and `recommendedContextLimit` (`75%`) per agent in the active session, broadcasting live `agent.context.updated` events.
  - Rendered live color-coded Context Window Progress Bars (`cyan < 65%`, `amber 65–85%`, `rose > 85%` with `Reset Recommended` badge) on every agent card in the left Active Crew rail and on every 3D Workstation Nameplate.
  - Built `ContextHandoffModal.tsx` letting operators review/edit the generated structured **Handoff Directive** and run **Compact & Continue (~2% ctx)** (pinning the directive for subsequent runs and archiving prior transcript snapshots) or **Blank Reset (0% ctx)**.

### Milestone E — Per-Agent Smart Token Cache & Live Dollar/Token Savings Meter (2026-12-16)
- **Per-Agent Cache Engine & File-Fingerprint Invalidation (`sidecar/agent-cache.js`, `sidecar/index.js`, `shared/events.js`, `sidecar/observer.js`, `sidecar/tools/builtin/overseer-provisioning.js`):**
  - Added `sidecar/agent-cache.js` persisting per-agent responses, touched file paths/fingerprints (`mtimeMs` + `size`), token counts, cost, and latency to `<workspace>/.cerberus/agent-cache.json`. Any edit to a workspace file touched during the original run automatically invalidates the stale cache entry.
  - Added per-agent cache settings (`cacheEnabled`, `cacheTtlMs` defaulting to 24h with `0` for "Until Files Change", `cacheMode`: `exact_and_normalized` | `strict`) persisted via `POST /api/roster` and `PATCH /api/roster/:agentId`.
  - Wired `handleRun` to check the agent's cache prior to calling any LLM provider (unless `forceFresh: true`), streaming hits in `<20ms` (`1ms` verified live vs `55.9s` cold local LLM run), emitting `cache.hit` (`tokensSaved`, `usdSaved`, `timeSavedMs`, `hitCount`) over NDJSON + SSE, and exposing `GET /api/cache/stats` and `POST /api/cache/clear`.
  - Declared `impact: 'none'` on the three Overseer host provisioning tools (`propose_crew_setup`, `provision_crew_and_rooms`, `modify_workspace_build`) so live LLM tool turns register cleanly.
- **Crew Builder Smart Cache Controls (`frontend/src/components/CrewBuilderModal.tsx`):**
  - Added a per-agent **Save Tokens (Smart Cache)** toggle switch, **Cache TTL** selector (`1 Hour`, `24 Hours`, `7 Days`, `Until Files Change`), **Prompt Matching** mode (`Exact & Normalized` / `Strict Match`), live per-agent savings readout (`$ Saved`, `Tokens`, `Hits`, `Cached Entries`), and one-click **Clear Cache** button.
- **Live Savings Meters & Cache Hit Transcript Banner (`CrewRail.tsx`, `TopBar.tsx`, `TranscriptCards.tsx`, `InspectorDrawer.tsx`, `MissionHomeModal.tsx`, `commandStore.ts`, `api.ts`, `types/cerberus.ts`):**
  - Added live green/cyan **`Saved: $X.XXXX · Xk tok`** efficiency meters in the left Active Crew rail, per-agent Crew cards (`Smart Cache Armed` / `Saved $... · ... tok`), and TopBar.
  - Rendered **`⚡ CACHE HIT — Saved $X.XXXX (X,XXX tokens)`** headers with a one-click **`Re-run Fresh`** (`forceFresh: true`) button on cached transcript responses, plus a live **Cache Savings** executive KPI card (`hitRatePct`, total tokens saved, total USD saved) inside `MissionHomeModal.tsx`.

### Custom Brand Identity Integration — CEREBERUS Neon Hound Emblem & Startup Splash (2026-12-16)
- **Automated Brand Asset & Tauri Icon Pipeline (`scripts/build-brand-assets.mjs`, `frontend/public/brand/`, `src-tauri/icons/`):**
  - Added reproducible Sharp-based asset builder (`scripts/build-brand-assets.mjs`) that keys the pure-black background of `frontend/public/cereberus-logo-raw.jpeg` to clean luminance/chroma alpha transparency with un-premultiplied cyan-to-violet neon glow.
  - Generated high-DPI transparent `frontend/public/brand/cereberus-full.png` (full lockup), cropped 512×512 square `frontend/public/brand/cereberus-mark.png` (three-headed circuit hound emblem), `frontend/public/favicon.png`, and complete Tauri desktop icons (`32x32.png`, `64x64.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, and multi-frame Windows `icon.ico`).
- **UI Brand Placement & Startup Splash Screen (`TopBar.tsx`, `StartupSplash.tsx`, `MissionHomeModal.tsx`, `App.tsx`, `frontend/index.html`, `src-tauri/tauri.conf.json`, `src-tauri/src/main.rs`):**
  - Replaced plain text brand labels in `TopBar.tsx` and `MissionHomeModal.tsx` with the `cereberus-mark.png` emblem + cyan-to-violet gradient **CEREBERUS** wordmark lockup, and updated browser `<title>`, favicon, and Tauri window/product titles to **CEREBERUS**.
  - Added `StartupSplash.tsx` displaying `cereberus-full.png` with an ambient cyan/violet radial aura, live sidecar health & SSE connection progress bar, smooth auto-dismiss once telemetry connects, and instant click-to-skip.
- **3D Command Hub Floor Crest & Core Hologram (`OperationsComplex.tsx`, `CentralCore.tsx`, `textures.ts`):**
  - Rendered `cereberus-mark.png` as a glowing architectural floor medallion inlay in the **COMMAND HUB** and as a floating translucent hologram emblem inside the **CEREBERUS CORE** containment shroud alongside an emblem-accented core telemetry badge.

### Milestone D — Center Decision Stage, Human-Readable Activity Feed & Executive Overview (2026-12-16)
- **Human-Readable Tool Feed & Dev Logs Toggle (`frontend/src/components/TranscriptCards.tsx`, `InspectorDrawer.tsx`, `store/commandStore.ts`):**
  - Replaced raw JSON tool dumps (`TODO {"todos":...}`, `FS READ {"path":...}`, `SUB-AGENT HANDOFF {"workers":...}`) in the default Transcript view with clean, plain-English activity rows (`Read INV-2026-8841.csv`, `Updated task checklist (3 items)`, `Queried ERP purchase orders (PO-4019)`, `Delegated verification to AUDITOR`) featuring action icons, duration pills, and status badges.
  - Added a **Dev Logs** toggle in the Inspector Drawer header (off by default); raw tool slugs, call IDs, run IDs, and expandable JSON parameters/output payloads are shown only when Dev Logs is enabled.
- **Center Decision & Deliverable Review Stage (`frontend/src/components/DecisionStageModal.tsx`, `ApprovalBanner.tsx`, `App.tsx`, `sidecar/erp/index.js`, `sidecar/index.js`):**
  - Built a full-width glassmorphic **Center Decision Stage** modal that opens automatically whenever an agent pauses at a zero-trust approval gate or presents a structured financial/audit summary, featuring extracted **KPI Metric Cards** (`Total Billed`, `Approved`, `Held Back`, `Flagged`), a comfortable full-width multi-column Markdown table & breakdown renderer, a **Staged Deliverables** Outbox preview/download tab, inline steering input for **Request Changes**, one-click **Approve & Continue**, and **Minimize to 3D View** with a clean top-center reopen pill.
  - Upgraded `invoice-po-reconcile` in `sidecar/erp/index.js` to emit a structured Markdown reconciliation summary and stage `reconcile-<invoice>.md` into `erp-outbox/` before pausing at the approval gate, and fixed `runId` propagation on ERP `permission.prompt` / `permission.response` SSE events in `sidecar/index.js` so post-approval ledger commits settle cleanly to `succeeded` and record into run history.
- **Executive Mission Control Overview (`frontend/src/components/MissionHomeModal.tsx`, `TopBar.tsx`, `App.tsx`):**
  - Added an **Overview** button in `TopBar.tsx` launching a full executive dashboard with live **Active Crew & Models**, **Cumulative Spend & Token Burn**, **Pending Approvals**, **Scheduled Jobs & Night Shift**, **1-Click Enterprise Workflow Starters**, **Stationed Crew**, and **Recent Run History**.

### Milestone C.3 — Overseer Auto-Provisioning, Interactive Config Cards & Modular 3D Build Expansion (2026-12-16)
- **Overseer Native Provisioning & Build Tools (`sidecar/tools/builtin/overseer-provisioning.js`, `sidecar/index.js`, `shared/events.js`, `sidecar/observer.js`, `sidecar/capability/registry.js`, `sidecar/tools/catalog.js`):**
  - Added three lead/Overseer built-in tools: `propose_crew_setup` (emits an interactive `elicitation_form` SSE event with proposed specialists, distinct avatar archetypes, connected providers + local Ollama quick-picks, orchestration pattern, and room style), `provision_crew_and_rooms` (creates/updates N sub-agents in `agentRoster` with distinct avatars/colors/capabilities/models and tiles non-overlapping walled `cubicle_bay` rooms + `kpi_wallboard` into `workspace-layout.json`, broadcasting `workspace.updated`), and `modify_workspace_build` (switches themes/presets or adds/removes modular 3D items directly from natural language).
  - Added `POST /api/elicitation/submit` and deterministic natural-language squad detection in `handleRun` so prompting `@OVERSEER` to spin up N specialist sub-agents immediately surfaces the interactive provisioning card.
- **Interactive Squad & Workspace Provisioning Card (`frontend/src/components/SquadSetupCard.tsx`, `InspectorDrawer.tsx`, `store/commandStore.ts`, `lib/api.ts`, `types/cerberus.ts`):**
  - Rendered `elicitation_form` events as an interactive **Squad & Workspace Provisioning Card** directly inside the Transcript tab (with an optional expand-to-center modal overlay toggle), editable agent callsigns, per-agent Engine/Model selectors defaulting to `Use Overseer Default` plus live connected provider & local Ollama models, Orchestration Pattern (`Supervisor` / `Parallel Fan-Out` / `Sequential`), 3D Room Style, Approval Gate (`Ask Human` / `Auto`), and one-click **Deploy N Agents & Build Cubicles**.
  - Wired `workspace.updated` SSE events to live-refresh the crew roster and 3D workspace layout without page reload.
- **Expanded Modular 3D Architectural Build Kit (`frontend/src/scene/OperationsComplex.tsx`, `CommandScene.tsx`, `workspacePresets.ts`, `layout.ts`, `PlacementSlots.tsx`, `BuildModeDrawer.tsx`):**
  - Added 5 new placeable & preset architectural modules: **Cubicle Bay** (`cubicle_bay`: 3-sided glass/slate partition + glowing overhead zone bar + inward-facing dual-monitor desk), **Live KPI Wallboard** (`kpi_wallboard`: real-time Crew, Active, Spend, Gates & status wall display bound to live `commandStore` telemetry), **Approval Podium** (`approval_podium`), **Conference Table** (`conference_table`, 6 seats), and **Floor Accent** (`floor_accent`).
  - Expanded `CUBICLE_BAY_SLOTS` to 8 non-overlapping modular tiling slots so auto-provisioned squads cleanly tile into dedicated cubicles with zero furniture overlap.

### Milestone C.2 — Compartmentalized Cubicle Presets & Workstation Nameplates (2026-12-16)
- **Compartmentalized `Department Cubicles` Default Preset & Zone Headers (`frontend/src/scene/workspacePresets.ts`, `OperationsComplex.tsx`, `sidecar/index.js`):**
  - Added featured default preset **Department Cubicles** organizing the 3D floor into 5 distinct architectural zones (**COMMAND HUB**, **AUDIT CUBICLE**, **ENGINEERING BAY**, **RESEARCH BAY**, **OUTBOX VAULT**) with glass-partitioned cubicle walls, clear doorway openings, subtle colored floor zone trim, entrance zone header placards, and inward-facing ergonomic desks with zero wall overlap.
  - Upgraded `executive-suite`, `high-density-ops`, and `minimalist-zen` presets with clean desk orientations and zone overlays, and tuned `CameraRig.tsx` Overview & Top-Down framing to showcase all 4 corner cubicles cleanly between the left Crew Rail and right Inspector Drawer.
- **Floating Workstation Nameplates & Click-to-Assign Empty Desks (`frontend/src/scene/AgentPod.tsx`, `PlacementSlots.tsx`, `layout.ts`, `CrewBuilderModal.tsx`, `store/commandStore.ts`):**
  - Upgraded agent pods with crisp, theme-aware floating **Workstation Nameplates** displaying Agent Callsign, Role/Archetype pill, live status dot (`IDLE` / `WORKING` / `APPROVAL` / `ERROR`), assigned model short-name, and run count (`zIndexRange` strictly beneath HUD drawers).
  - Rendered **OPEN WORKSTATION · Click to Station Agent** floating nameplates above every unassigned cubicle; clicking an open cubicle opens `CrewBuilderModal.tsx` pre-targeted to that exact bay (`Target Bay: ... (Slot #...)`) with auto-suggested department role/archetype and one-click **Station Here** reassignment for existing crew.

### Milestone B + C — Stylized 3D Characters, Studio Lighting, Environment Themes & Interactive Build Mode (2026-12-16)
- **Stylized 3D Crew Avatars & Live Character Creator (`frontend/src/scene/CrewAvatar.tsx`, `avatarCatalog.ts`, `AgentPod.tsx`, `CrewBuilderModal.tsx`, `sidecar/index.js`):**
  - Replaced geometric placeholder units with articulated, stylized 3D humanoid characters seated in ergonomic swivel chairs featuring smooth procedural animations: seated dual-arm typing when running, gentle idle breathing, completion head-nods, alert raised-hand posture when awaiting approval, and floor transit walking during live tool handoffs.
  - Defined 12 distinct character archetypes (varying hair, headset, visor, goggles, glasses, jackets, coats, and props) plus 8 accent color swatches, persisted via `avatarId` and `avatarColor` on `POST /api/roster` and `PATCH /api/roster/:agentId`.
  - Embedded a live rotating 3D mini-Canvas `<AvatarPreviewCanvas />` Character Creator inside `CrewBuilderModal.tsx`.
- **Studio Lighting, 4 Environment Themes & Zero Permanent Spiderweb Lines (`frontend/src/scene/themes.ts`, `CommandScene.tsx`, `DataConduits.tsx`, `TopBar.tsx`):**
  - Added a TopBar Environment Theme selector with 4 persisted architectural studio themes: **Daylight Studio**, **Midnight Slate**, **Warm Executive**, and **Emerald Terminal**, complete with hemisphere sky/ground lighting, soft directional sun shadows, and theme-calibrated bloom/vignette.
  - Eliminated permanent spiderweb lines across the floor; `DataConduits.tsx` now renders clean floor-level animated energy pulses strictly along active paths during live tool calls and `team.dispatch` handoffs.
- **1-Click Workspace Presets & Snap-to-Grid Build Mode (`frontend/src/scene/workspacePresets.ts`, `OperationsComplex.tsx`, `BuildModeDrawer.tsx`, `sidecar/index.js`):**
  - Added 3 instant architectural workspace presets (**Executive Command Suite**, **High-Density Ops Pod**, **Minimalist Zen Studio**) featuring ergonomic dual-monitor desks, executive strategy tables, frameless glass dividers, telemetry server racks, holo map tables, and indoor planters.
  - Upgraded Build Mode into a snap-to-1m grid builder with live placement preview ghosts, `R` key / button 90° rotation, and click-to-remove mode, persisted durably via `GET/POST /api/workspace/layout`.

### Milestone A — Live Provider Model Catalog & Searchable Model Picker (2026-12-16)
- **Live Provider Model Catalog (`sidecar/provider-catalog.js`, `sidecar/index.js`):**
  - Added `GET /api/providers/:provider/models` (with 5-minute in-memory TTL cache and `?refresh=1` cache bypass) querying live upstream APIs for **OpenRouter** (`473` live models with per-1M prompt/completion pricing, `free`, `supportsTools`, `supportsReasoning`), **Ollama** (`127.0.0.1:11434/api/tags` with `parameterSize`, `quantization`, `local: true`), **Google Gemini** (`generateContent` filter + `inputTokenLimit`), **OpenAI** (chat/reasoning model filter sorted flagship-first), and **Anthropic** (`anthropic-version: 2026-10-21` with graceful fallback), returning `requiresKey: true` + curated preview lists when a cloud key is not yet saved.
  - Upgraded `POST /api/providers/save`, `GET /api/providers`, `PATCH /api/roster/:agentId`, and `handleRun` to persist and apply both default `model` and `reasoningEffort` (`low` | `medium` | `high` | `max`).
- **Searchable `ModelCatalogPicker` UI (`frontend/src/components/ModelCatalogPicker.tsx`, `ProviderModal.tsx`, `CrewBuilderModal.tsx`):**
  - Built a fast searchable model browser with instant text search, filter chips (**All**, **Tool-Ready**, **Reasoning**, **Free / Local**), refresh button, context-window pills, per-1M pricing / **FREE** / **LOCAL** badges, Tools/Reasoning badges, and a **Reasoning Effort** segmented control (`Low` / `Medium` / `High` / `Max`) when a reasoning-capable model is selected.
  - Embedded `ModelCatalogPicker` inside `ProviderModal.tsx` across all 5 provider tabs and inside `CrewBuilderModal.tsx` with a per-agent Engine/Provider selector so specialists can pick any live model in two clicks.

### Phase 7 — Flagship UI/UX Polish, Interactive Decision Cards & Cinematic 3D Lighting (2026-12-14)
- **Interactive Decision & Approval Cards (`frontend/src/components/TranscriptCards.tsx`, `ApprovalBanner.tsx`, `InspectorDrawer.tsx`):**
  - Added floating glassmorphic `ApprovalBanner.tsx` for instant one-click **Approve & Continue**, **Session**, and **Deny** actions wired directly to `POST /api/consent`, with parsed file/command/dispatch previews instead of raw JSON.
  - Upgraded assistant messages in `InspectorDrawer.tsx` into rich `AssistantDecisionCard` views with formatted Markdown tables, headings, lists, automatically extracted KPI summary pills (Approved vs. Held Back totals, matched/flagged counts), and one-click **Approve & Continue** + **Request Changes** footer buttons.
  - Upgraded tool invocations (`fs.read`, `fs.write`, `shell.exec`, `web_search`, etc.) into collapsible `ToolCallCard` chips displaying clean file-path/target badges, live status spinners, and duration badges.
- **Live Sub-Agent Handoff Cards (`TranscriptCards.tsx`, `store/commandStore.ts`):**
  - Added dedicated `AgentHandoffCard` (`LEAD → WORKER`, e.g. `OVERSEER / GEMINI → AUDITOR`) rendering for `team.dispatch` / `team.spawn` showing target specialist, assigned model, dispatched context summary, live status badge (`Dispatching` / `Verified` / `Failed`), duration badge, and collapsible verification output.
- **Cinematic 3D Lighting, Selective Bloom & Surface Craft (`frontend/src/scene/`):**
  - Added procedural canvas textures (`frontend/src/scene/textures.ts`) for tiled obsidian floor albedo/roughness and brushed-titanium roughness/bump maps across `CommandScene.tsx`, `OperationsComplex.tsx`, and `AgentPod.tsx`.
  - Tuned `@react-three/postprocessing` (`EffectComposer`, selective `Bloom` at `luminanceThreshold={1.08}` with `mipmapBlur`, and `Vignette`) + dual-tone cyan (`#38BDF8`) and amber (`#F59E0B`) architectural rim lighting so emissive conduits, rings, and monitors glow cleanly without washing out the UI.
  - Added counter-rotating holographic telemetry rings above active agents in `AgentPod.tsx` and smoother critically-damped camera transitions in `CameraRig.tsx`.
- **Clean Cerberus Workspace Isolation (`sidecar/workspace-candidates.js`, `sidecar/workspace-safety.js`, `sidecar/index.js`):**
  - Prioritized `~/.cerberus/workspace` (and `CERBERUS_WORKSPACES` / `CERBERUS_HOME`) ahead of any upstream StarNet folder and scoped automatic startup recovery strictly to Cerberus roots so fresh boots never auto-import StarNet files or agents.
  - Added `GET /api/workspace/status` and 1-click `POST /api/workspace/import-starnet` wired into the Inspector Drawer Files tab when an upstream StarNet workspace is detected on disk.

### Security — Resolve GitHub Secret Scanning Alerts (2026-12-14)
- **Removed Hardcoded Google OAuth Client Credentials (`sidecar/providers/google-oauth.js`, `test/provider.gemini-oauth.test.js`):**
  - Removed the upstream Gemini CLI Google OAuth Client ID and `GOCSPX-*` Client Secret literals (GitHub alerts #1 and #2); `makeGoogleOAuth()` now reads `CERBERUS_GOOGLE_OAUTH_CLIENT_ID` / `CERBERUS_GOOGLE_OAUTH_CLIENT_SECRET` (or explicit `config`) and refuses cleanly with `google_oauth_not_configured` when unset.
- **Eliminated Static Secret-Shaped Test Literals (`test/context.test.js`, `test/diagnostics.test.js`, `test/redact.known-values.test.js`, `test/live-doctor.test.js`):**
  - Dynamically assembled all synthetic redaction test fixtures (Telegram, Discord, Slack, Google API, GitHub, AWS, Stripe, JWT, PEM) at runtime to resolve GitHub Secret Scanning alerts #3–#8 with zero reduction in test assertions (`502` total assertions passing).

### Live Testing Fixes — Click-to-Edit Crew & Active Runtime Tool Grants (2026-12-14)
- **Click-to-Edit Stationed Crew (`CrewBuilderModal.tsx`, `lib/api.ts`, `store/commandStore.ts`, `sidecar/index.js`):**
  - Made every agent card in `STATIONED CREW` clickable so selecting any agent (`OVERSEER`, `GEMINI`, `AUDITOR`, etc.) populates the left form (`Agent Callsign`, `Model Override`, `Role / Specialty`, `Persona & Guardrails`, `Approval Mode`, `Workspace Isolation`, and `Capability Loadout` including `Task Delegation`) and switches the submit button to **Save Agent Changes**.
  - Added `PATCH /api/roster/:agentId` in `sidecar/index.js` (and `patchRosterAgent` / `commandActions.updateAgent` in the frontend) to update an existing agent's config, persist its `capabilities`, `persona`, `model`, `approvalMode`, and `executionProfile`, and return live attached runtime tools.
- **Active Runtime Tool Grants for Primary & Specialist Agents (`sidecar/index.js`, `lib/api.ts`, `store/commandStore.ts`):**
  - Preserved `capabilities`, `persona`, and `baySlot` in `replaceAgentRoster()` / `saveAgentRoster()` and mapped friendly isolation profiles (`standard` → `trusted-project`, `full-access` → `this-computer`).
  - Added `objectsForAgentCapabilities()` merged into both `POST /api/run` and `GET /api/toolsets`, defaulted non-internal `/api/run` turns to `isTask: true` (and sent `isTask: true` + `placed` from `streamAgentRun`), and hydrated agent `persona`/`role` into the run's system prompt so primary leads (`OVERSEER` / `GEMINI`) and specialists with `Workspace FS` or `Outbox Staging` always have active file-reading (`fs.read`, `fs.list`), file-writing (`fs.write`), shell (`shell.exec`), and inter-agent delegation (`team.dispatch`) tools attached.

### OpenRouter Default Model & `/api/providers/save` Fix (2026-12-14)
- **OpenRouter Default Model Selector (`ProviderModal.tsx`, `lib/api.ts`, `store/commandStore.ts`):**
  - Added a Default OpenRouter Model dropdown + custom model input defaulting to `google/gemini-4-hydrogen` (with presets for Claude Sonnet 4, GPT-4.1, and DeepSeek R1), allowing operators to save key + default model together or update the model without re-entering a saved key.
  - Updated `commandStore.sendPrompt()` to fall back to the active configured provider's saved model when dispatching `POST /api/run`.
- **Sidecar Provider Model Persistence (`sidecar/index.js`):**
  - Added `POST /api/providers/save` (persisting credentials and per-provider default model in `provider-models.json`, defaulting OpenRouter to `google/gemini-4-hydrogen`), exposed `model` on `GET /api/providers`, and updated `handleRun` to resolve the saved provider/roster default model before rejecting with `no model selected`.

### Phase 6 — Full Feature Parity & High-Detail 3D Isometric Operations Complex (2026-12-06)
- **Full Backend-to-UI Feature Parity (`frontend/src/components/`, `sidecar/index.js`):**
  - Added `GET /api/roster`, `GET /api/outbox`, and `GET /api/outbox/file` in `sidecar/index.js`.
  - **Crew & Specialist Agent Builder (`CrewBuilderModal.tsx`):** Summon/decommission specialist agents with custom callsigns, role presets, persona guardrails, model overrides, workspace isolation (`safe-cell`/`standard`/`full-access`), approval mode, and capability loadouts synced via `GET/POST /api/roster`.
  - **MCP Connectors & Messaging Channels (`ConnectorsChannelsModal.tsx`):** Attach/remove HTTP & stdio MCP servers (`GET/POST /api/connectors`) and manage Telegram, Discord, Slack, Signal, and Matrix bridges (`GET /api/channels/status`, `POST /api/channels/*/connect|disconnect`).
  - **Cron Schedules & Night Shift Control (`SchedulesModal.tsx`):** Create, toggle, run-now, and delete recurring cron jobs (`/api/cron*`) plus Night Shift away-mode beats and autonomy posture/daily spend leashes (`/api/nightshift/*`, `/api/autonomy/posture`).
  - **Task Brief Interactive Cards & Outbox Front Door (`InspectorDrawer.tsx`, `OutboxModal.tsx`):** Structured multiple-choice Task Brief clarification cards (`taskbrief.settled` → `/api/run/steer`) and a split-pane Outbox viewer previewing staged PO drafts, AR notices, and deliverables with one-click download.
  - **Station Voice Output (TTS) (`CommandBar.tsx`):** Added spoken voice playback toggle (`POST /api/tts` with Web Speech API fallback) alongside push-to-talk dictation.
- **High-Detail 3D Isometric Operations Complex (`frontend/src/scene/`):**
  - **Architectural Operations Diorama (`OperationsComplex.tsx`):** Multi-level chamfered obsidian base slab, open-front cutaway north/west perimeter bulkheads with cool cyan (`#38BDF8`) and warm amber (`#F59E0B`) architectural cove strips, server rack data vault with live blinking LED telemetry, translucent glass partition walls, holographic tactical map table, and illuminated floor walkways.
  - **Living 3D Agent Units & Amber Workstations (`AgentUnit.tsx`, `AgentPod.tsx`):** Upgraded bays with warm amber dual-monitor workstation consoles and distinct 3D architectural agent units that stay stationed at rest and physically traverse illuminated floor pathways during real `agent.tool_call`, `crew.tool_step`, and `workitem.*` events.
  - **Interactive Spatial Bay Placement (`PlacementSlots.tsx`, `TopBar.tsx`):** Toggle **Place Bay** to highlight floor expansion slots and deploy new Specialist Bays or 3D Capability Modules (`ERP Gateway`, `Compute Rack`, `Outbox Terminal`) directly onto the operations floor.
- **Git Workflow Discipline (`.agent/rules/cerberus.md`):** Updated workspace rules to automatically push verified atomic commits to `origin`.

### Phase 5 — Security Hardening, Tauri Packaging & Open-Core Documentation (2026-12-06)
- **Security & CSP Hardening (`src-tauri/tauri.conf.json`, `sidecar/index.js`, `.gitignore`):**
  - Audited and tightened CSP rules across Tauri desktop and sidecar HTTP headers to support loopback sidecar/Ollama (`127.0.0.1:*` / `localhost:*`), WebGL shaders, and `ApiTicket` SSE streams with zero `'unsafe-eval'` or inline script exposure.
  - Added `../erp-skills` to Tauri `bundle.resources` so packaged desktop builds ship all 8 enterprise ERP skill packs.
  - Updated `.gitignore` to exclude runtime ERP directories (`erp-inbox/`, `erp-outbox/`, `erp-data/`) and `.env*` secrets.
- **Tauri Packaging & CLI Readiness (`package.json`, `scripts/stage-frontend-dist.mjs`):**
  - Wired `npm run build:frontend` automatically into `desktop:stage-frontend`, `desktop:dev`, and `desktop:build`.
  - Modernized `scripts/stage-frontend-dist.mjs` to stage `frontend/dist/` (1.52 MB embedded WebView bundle) and `frontend/app/` (shared sidecar CommonJS modules) cleanly for Tauri.
- **Enterprise Open-Core Documentation (`README.md`, `ARCHITECTURE.md`):**
  - Rewrote `README.md` positioning Cerberus as an MIT-licensed, local-first 3D multi-agent command center and ERP automation platform, including an Enterprise Integration, Deployment & Support Services section.
  - Authored `ARCHITECTURE.md` documenting the sidecar event bus, `ApiTicket` loopback security, React Three Fiber 3D state projection contract, and how to author custom ERP connectors and skills.

### Phase 4.5 — Enterprise Skill Library Expansion, Policy Customization & Deep Process UX (2026-12-06)
- **Expanded ERP Skill Library (`erp-skills/`, `sidecar/erp/index.js`):**
  - Added 5 production-structured ERP skills (8 built-in skills total), each with `SKILL.md` and runnable connector handlers emitting step-by-step deep traces (`steps` + `diffRows`):
    - `three-way-match-ap` (`commit_write_requires_approval`)
    - `gl-month-end-reconcile` (`commit_write_requires_approval`)
    - `ar-collections-guard` (`stage_draft`)
    - `vendor-kyc-onboarding` (`stage_draft`)
    - `contract-clause-auditor` (`read_only`)
  - Added `POST /api/erp/skills` and a **+ Create Custom Skill** tab in `ErpWorkflowsModal.tsx` to register and run custom ERP skills (`erp-data/custom-skills.json`).
- **Governance Policies & Workspace Branding (`GET/POST /api/erp/policies`, `ErpWorkflowsModal.tsx`, `TopBar.tsx`):**
  - Persisted configurable auto-approval variance thresholds (USD & %), daily spend ceiling, Night Shift toggle, workspace display title, and accent theme preset (`Obsidian Cyan`, `Emerald Ops`, `Titanium Amber`) in `erp-data/policies.json`.
  - Wired commit-tier ERP workflows to enforce live auto-approval thresholds before staging `permission.prompt`.
- **Deep Process Dive & Human-Friendly UX (`DataConduits.tsx`, `QuickStartBar.tsx`, `ExecutionGraphView.tsx`):**
  - Made all 3D peripheral pylons interactive with plain-English hover tooltips and click-to-open drawer/modal routing.
  - Added a collapsible **Quick-Start Action Strip** (`QuickStartBar.tsx`) above `CommandBar.tsx` with 1-click workflow chips and a live plain-English status summary pill.
  - Upgraded `ExecutionGraphView.tsx` to a true multi-step horizontal execution timeline with a **Business View** (matched vs. flagged diff table, plain-English summaries) and **Developer Logs View** (raw step JSON inputs/outputs + searchable live SSE event log).

### Phase 4 — Enterprise & ERP Automation Layer (2026-12-06)
- **3D Overview Polish (`frontend/src/scene/`):**
  - Offset the initial radial agent pod angle (`+π/4`) and Overview camera azimuth (`[2.8, 10.2, 14.8]`) in `layout.ts` and `CameraRig.tsx` so `OVERSEER` never overlaps behind the `CERBERUS CORE` badge.
- **Enterprise ERP Skill Pack Architecture (`erp-skills/`, `sidecar/erp/index.js`):**
  - Created `erp-skills/catalog.json` and `SKILL.md` definitions with explicit governance tiers (`read_only`, `stage_draft`, `commit_write_requires_approval`) targeting Odoo, NetSuite, SAP, QuickBooks, and PostgreSQL ledgers.
  - Built two complete runnable reference ERP connectors wired to `GET /api/erp/skills` and `POST /api/erp/run`:
    - `invoice-po-reconcile` (`commit_write_requires_approval`): reads vendor CSV invoices from `erp-inbox/`, cross-checks line items against the PO ledger via read-only queries, flags price/quantity variances, and stages a live `permission.prompt` card in the 3D HUD (`POST /api/consent`) before committing to `erp-data/ledger-commits.jsonl`.
    - `inventory-exception-guard` (`stage_draft`): Night Shift autonomous scan of low-stock SKUs and stalled orders, staging supplier restock PO drafts into `erp-outbox/` and emitting `workitem.delivered` (`finalQueueId: 'outbox'`) pulses.
  - Added [ErpWorkflowsModal.tsx](frontend/src/components/ErpWorkflowsModal.tsx) and an `ERP` trigger in `TopBar.tsx` displaying governance tier badges, ERP targets, and one-click demo workflow runners.
- **Signed Enterprise Compliance Export (`sidecar/audit-export.js`, `ExecutionGraphView.tsx`):**
  - Added `GET /api/audit/export?format=json|csv` (token-protected) exporting all recorded runs, tool invocations, human approval decisions, and USD spend with a deterministic SHA-256 integrity digest (`X-Cerberus-Digest` header + embedded `integrity.digest` / CSV header digest).
  - Added `Export JSON` and `Export CSV` compliance report buttons with live SHA-256 digest confirmation in `ExecutionGraphView.tsx`.

### Phase 3 — Cinematic Polish, Provider Onboarding & Live Execution Graph (2026-12-06)
- **3D Visual & Material Overhaul (`frontend/src/scene/`):**
  - Added procedural studio `<Environment resolution={256}>` with overhead and rim `<Lightformer>` strips, directional rim lighting, `<ContactShadows>`, and radial floor circuit markings in `CommandScene.tsx`.
  - Upgraded `CentralCore.tsx`, `AgentPod.tsx`, and peripheral relay pylons in `DataConduits.tsx` into multi-tiered architectural obsidian-and-titanium assemblies with beveled bases, recessed glowing light wells, counter-rotating gyroscopic rings, and translucent `MeshPhysicalMaterial` glass containment shrouds.
  - Added visible smoked-glass/titanium fiber-optic conduit casings across all topology paths at rest while keeping bright high-energy data pulses strictly bound to live `agent.tool_call`, `crew.tool_step`, and `workitem.*` events.
  - Added a smooth, skippable initial WebGL camera fly-in in `CameraRig.tsx` settling into the Overview preset.
- **Provider & Engine Setup Modal (`frontend/src/components/ProviderModal.tsx`):**
  - Added `Engines` trigger in `TopBar.tsx` with gentle first-boot auto-prompt when no provider key or local Ollama model is configured.
  - Wired OpenRouter BYOK, Anthropic, OpenAI, Google/Gemini (+ Google Workspace OAuth), and local Ollama (`127.0.0.1:11434` probe + model list) directly to sidecar `/api/providers*` and `/api/models/ollama` endpoints with zero browser credential storage.
- **2D Live Execution Graph & Audit Ledger (`frontend/src/components/ExecutionGraphView.tsx`):**
  - Added `3D Floor` / `Graph & Ledger` switcher pill in `TopBar.tsx` animated via `motion/react` `layoutId`.
  - Built an interactive node-based Execution DAG and filterable Audit Ledger reading live `/api/runs` history and real-time SSE/NDJSON steps (prompts, tool args, approvals, latency, USD cost).
- **Opt-In Web Audio UI Feedback (`frontend/src/lib/audio.ts`):**
  - Added a zero-asset Web Audio synthesizer with subtle low-frequency chimes for `permission.prompt`, `agent.run.end`, and `agent.run.error`, toggled via a mute/unmute button in `TopBar.tsx`.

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
