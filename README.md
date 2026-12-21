# Cerberus — Local-First 3D Multi-Agent Command Center

Cerberus is a local-first, visual multi-agent orchestration studio. It pairs a **Node.js orchestration sidecar** (`sidecar/`) with an interactive **3D React + Three.js Command Center** (`frontend/`) and optional **Tauri desktop shell**, giving you full control over custom isolated workspaces, multi-provider model routing, parallel subagent debates, permissions, live steering, timeouts, cost tracking, and deterministic verification loops.

> **Using an external AI assistant (ChatGPT, Claude, Gemini, etc.) to design your crew or write prompts?**
> Give it a copy of [`docs/AI_HANDOFF_GUIDE.md`](docs/AI_HANDOFF_GUIDE.md) so it immediately understands how Cerberus works and how to write high-leverage multi-agent loop directives.

---

## Architecture Overview

| Layer | Location | Responsibility |
| --- | --- | --- |
| **3D Command Center UI** | `frontend/` | React, Vite, Tailwind, React Three Fiber (`@react-three/fiber`), post-processing (`EffectComposer`, `N8AO`, `Bloom`), Zustand-style command store, HUD, inspector, crew & engine modals. |
| **Orchestration Sidecar** | `sidecar/` | HTTP + SSE runtime managing isolated projects, multi-provider LLM streaming, tool execution (`shell_exec`, workspace FS, `team.dispatch`), steering queue, ephemeral checkpoints, pricing/budgets, and persistence. |
| **Isolated Project Storage** | `~/.cerberus/projects/<projectId>/` | Self-contained directory per project containing `workspace/`, `OUTBOX/`, `sessions/`, `roster.json`, `workspace-layout.json`, and `agent-cache.json`. |

---

## Quick Start

### 1. Start the Sidecar & Frontend

```powershell
# Terminal 1 — Start the sidecar runtime
cd sidecar
node index.js

# Terminal 2 — Start the frontend dev server
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 2. Configure Your Model Providers (`Engines` Modal)

Cerberus supports multiple providers simultaneously so you can mix fast orchestrators, deep reasoning models, and cross-provider adversarial critics in the same workspace:

- **Vertex AI (ADC)** (`vertex`):
  - Uses local Application Default Credentials (`gcloud auth application-default login`).
  - Resolves your GCP project strictly from `process.env.GOOGLE_CLOUD_PROJECT` or `quota_project_id` in your local `application_default_credentials.json` (never hardcoded in the repo — set `<your-gcp-project-id>` in your environment).
  - Runs on the verified **`global`** endpoint with the 4 supported models:
    - `gemini-helium`
    - `gemini-4-neon`
    - `gemini-4-hydrogen`
    - `gemini-4-carbon`
- **Google Gemini Direct** (`gemini`): Direct AI Studio API key (`GEMINI_API_KEY`).
- **OpenRouter** (`openrouter`): Access 400+ models across Anthropic, OpenAI, Google, DeepSeek, and more from one searchable catalog.
- **Anthropic / OpenAI / Local Ollama**: Configurable directly inside **Engines** for direct API or offline local inference.

---

## Complete Feature Guide

### 1. 3D Command Center & Studio Floor Plan
- **Structured Single-Plane Zoning**:
  - **Central Hub (`OVERSEER`)**: Primary orchestrator command desk in the center of the floor.
  - **Specialist Bays**: Dedicated, labeled workstations arranged around the hub with clean walkway runners.
  - **Glass-Walled Idle Lounge**: Semi-enclosed seating area with sofas, coffee table, espresso station, and warm ambient lighting where idle agents rest.
  - **Outbox / Delivery Zone**: Illuminated terminal console representing final deliverables in `OUTBOX/`.
- **Strict State-Driven Movement (Zero Random Roaming)**:
  - `idle`: Agent walks along the defined walkway grid to their assigned seat in the Idle Lounge.
  - `streaming` / `working`: Agent walks directly to their workstation bay and types.
  - `handoff`: Agent transits briefly along corridors to the recipient/hub during dossier transfers.
  - `awaiting_approval` / `error`: Agent holds at their station while the bay signals status.
- **Dynamic Activation Lighting**: Emissive overhead lamps, monitor textures, and floor strips shift cleanly per state (muted off-state when `idle`, cool-white/cyan when `streaming`, warm amber pulse when `awaiting_approval`, red accent on `error`).
- **Camera Presets & Navigation**:
  - `1 Overview` — Full architectural view of the floor.
  - `2 Focus` — Front-facing framing of the central hub and active specialist bays.
  - `3 Top-Down` — Overhead tactical layout view (ceiling light trusses automatically fade out).
- **Click-to-Focus & Floating Badges**:
  - Click any 3D avatar or bay to select that agent, open their live transcript, and glide the camera smoothly to their desk or lounge seat.
  - Toggle translucent floating status badges above active agents from the HUD.
- **Themes & Audio SFX**:
  - Switch between studio themes (e.g., *Midnight Slate*, *Warm Executive*, *Emerald Terminal*, *Daylight Studio*) from the top bar or during project creation.
  - Procedural Web Audio micro-SFX (bay activation chime, handoff whoosh, approval alert) bound to the HUD mute toggle.

### 2. Custom Isolated Workspaces & Local Files
- **100% Custom Workspace Setup**: New workspaces start clean with **only `OVERSEER`** and `workspace/PROJECT-GOAL.md` — no pre-baked ERP, auditor, or legal templates. Pick your project name, paste your mission brief, choose a 3D theme, and optionally select a default engine.
- **Direct Explorer Integration**:
  - Click **`Open Folder`** in the top project bar (or Quick Actions bar) to open `~/.cerberus/projects/<projectId>/` directly in Windows Explorer.
  - Inside the **`Files`** tab and **`OUTBOX`** drawer, use the copyable path breadcrumb bar with **`Copy Path`** and **`Open in Explorer`** buttons.
- **Project-Scoped Subagents**:
  - Ephemeral `sub-*` workers spawned during a run are strictly scoped to their owning project/session so they never leak across projects.
  - Permanent crew stay visible in **Active Crew**; finished/errored `sub-*` workers are tucked into a collapsed **`Subagents (N)`** section with a one-click **`Clear Finished`** button that permanently removes them from disk and state.

### 3. Multi-Provider Routing, Fallbacks & Thinking Traces
- **Project Default vs. Per-Agent Overrides**: Set the default provider/model per project in **Engines** (or during creation). Override any individual agent inside **Crew** (`Use Project Default`, `Vertex AI`, `Google Direct`, `OpenRouter`, etc.).
- **Automatic Provider Fallback**: Optionally configure `fallbackProvider` + `fallbackModel` per agent. If the primary provider returns `503` ("high demand"), `429`, or hits a stream connect timeout, Cerberus retries automatically on the fallback and logs a badge in the transcript.
- **Live Thinking Traces**: Gemini and Vertex AI requests send `thinkingConfig: { includeThoughts: true }` so streamed `part.thought` reasoning traces appear live in the transcript (`thinkingTrace` / `thinkingStreaming`).
- **Stream Connect Retries**: Automatic fast retries with backoff (`2s → 5s`) handle transient connect timeouts cleanly before failing a dispatch.

### 4. Permissions & Live Mid-Run Steering
- **Prompt Bar Permission Dropdown** (persisted per project):
  - **`Ask` (`ask`)**: Prompts for approval before sensitive workspace writes, shell execution, or delegation.
  - **`Auto-Edit` (`auto_edit`)**: Auto-approves workspace file reads/writes; asks before shell/risky operations.
  - **`Full Access` (`full`)**: Immediately executes workspace reads/writes, `shell_exec`, `team_spawn`, `provision_crew_and_rooms`, and `team_dispatch` with **zero approval prompts** and **no 120s approval timeouts**. Delegated workers inherit `full` automatically.
- **Mid-Run Steering (`Steer` Queue)**:
  - The prompt composer stays **enabled while `OVERSEER` is running**.
  - Submit follow-up instructions, corrections, or pivots mid-run via `Enter` / **Send** (`POST /api/projects/:id/steer`). Directives appear immediately in the transcript as **`queued` → `applied`** and are injected on the very next turn boundary without killing the run.
  - A dedicated **`Stop`** button remains available at all times to abort immediately.

### 5. Dispatch Timeouts, Ephemeral Failure Handoffs & `shell_exec`
- **Per-Agent & Per-Dispatch Timeouts**:
  - Set `dispatchTimeoutSec` per agent inside **Crew** (`60s–1800s`, default `480s`, quick presets: `2m`, `5m`, `8m`, `15m`, `25m`).
  - Override per call via `team_dispatch(..., timeoutSec: 1200)`.
  - A soft idle timer (`240s`) resets while thinking or tool output streams, while the configured `dispatchTimeoutSec` acts as the hard ceiling.
- **Ephemeral Worker Failure Handoff**:
  - If a dispatched worker times out or errors before finishing, Cerberus passes a structured **`[PARTIAL PROGRESS / LAST THOUGHTS]`** block back to `OVERSEER` containing the stop reason, files touched, tool calls completed, and the tail of the worker's `thinkingTrace` so `OVERSEER` can resume instead of starting over.
  - On success, the ephemeral checkpoint is deleted automatically so context stays clean.
- **`shell_exec` Dual Timeouts**:
  - **`idle_timeout`** (default `180s`): resets on every `stdout` / `stderr` chunk. Always use unbuffered progress prints (e.g., `python -u`) for long-running scripts so live jobs never trigger `idle_timeout`.
  - **`max_timeout`** (hard ceiling `60m` / `3600s`): prevents runaway infinite loops.
  - Timeout errors explicitly distinguish `idle_timeout` vs `max_timeout`.

### 6. Budgets, Max Turns & Live Cost Breakdown
- **Uncapped-by-Default Run Controls**:
  - Per-agent `maxRunUsd` and `maxTurns` both default to **`0` (uncapped)** and are editable per agent inside **Crew** (up to `500` turns when capped).
  - Global safety defaults: `DEFAULT_PER_DAY_USD = 250`, `maxUnpricedTokens = 20,000,000`, `ORCH_WORKER_MAX_ITERS = 40`.
- **Accurate Cost Tracking**:
  - Uses provider-reported costs when available (e.g., OpenRouter) and falls back to `sidecar/model-pricing.js` for providers that return `usd: 0` with non-zero tokens (e.g., direct Gemini/Vertex).
  - Clearly tags costs as **`provider-reported`** vs **`estimated`** with input/output token and dollar breakdowns in the HUD Burn Rate panel and Active Crew cards.

---

## Configuring Multi-Agent Crews & Example Pattern

Cerberus is intentionally **unopinionated** about how you structure your team. Depending on your task, you can run:
- A single `OVERSEER` working solo on a focused objective.
- A lightweight 2-agent pair (e.g., builder + reviewer).
- A research, writing, or analysis squad.
- A multi-round debate, synthesis, and verification loop using **any** combination of configured providers and models (`vertex`, `gemini`, `openrouter`, `anthropic`, `openai`, or `ollama`).

### Example Setup: Iterative Debate & Verification Loop

Below is one example setup showing how roles, tool access, and engines can be split for iterative problem-solving — swap in whichever roles, providers, and models fit your project:

| Role | Example Engine | Tools | Timeout / Mode | Responsibility |
| --- | --- | --- | --- | --- |
| **`OVERSEER`** | `vertex / gemini-helium` (or any fast model) | Orchestration, FS, Shell | `Full Access` | Thin orchestrator. Runs the loop, enforces verification gates, logs exact metrics to `reports/`, and feeds numbers back to thinkers. |
| **Lead Architect & Moderator** | `vertex / gemini-4-neon` (or any strong reasoner) | **NO tools** | Fast text turn | Resolves conflicts between thinkers and outputs **one crisp `<250`-word build spec** + exact go/no-go threshold per round. |
| **Thinker 1 (Domain Specialist)** | `vertex / gemini-4-neon` | **NO tools** | Parallel, `<350` words | Deep structural/algorithmic ideas, performance, and architecture. |
| **Thinker 2 (Adversarial Critic)** | `openrouter / anthropic/...` | **NO tools** | Parallel, `<350` words | Blind-spot hunter. Challenges assumptions and finds failure modes. |
| **Thinker 3 (Out-of-Box Strategist)** | `openrouter / openai/...` | **NO tools** | Parallel, `<350` words | Searches for alternative approaches or high-ROI improvements. |
| **`CODER_WORKER`** | `vertex / gemini-4-neon` | Full FS + `shell_exec` | `Full Access`, `dispatchTimeoutSec: 1200` | Implements **only** the Moderator's approved spec in a new versioned file per round, runs a fast 1-case smoke test, then runs the full gate & deterministic verifier. |

### General Tips for Long-Running Loops
1. **Protect your banked baseline**: Keep verified outputs in `OUTBOX/` and avoid overwriting them until a full run beats the baseline and passes your verifier.
2. **Version each iteration**: Write `src/solver_v1.py`, `src/solver_v2.py`, etc., instead of mutating prior working baselines in place.
3. **Keep `shell_exec` alive with unbuffered output**: Use `python -u` (or equivalent flush) and periodic progress logs so active compute doesn't hit the `180s` `idle_timeout`.
4. **Fail fast with smoke tests**: Run a quick 1-item smoke test before spending time on a full evaluation suite.
5. **Keep thinker prompts compact**: Send exact metrics, deltas, wall times, and failure diagnostics rather than dumping entire large files into every prompt.
6. **Be explicit about fallbacks**: If you want diverse perspectives from different model families, specify exact provider/model choices and note whether fallback to another family is allowed.
7. **Set explicit stop conditions**: Define the round cap, target threshold for early exit, and any final steps you want held for your review.

### Example Directive Template

Adapt the placeholders (`[...]`) to match your own roles, models, and goals:

```text
AUTONOMOUS MULTI-AGENT LOOP (STRICT GATES & GOOD PRACTICES):
- Banked best: `OUTBOX/[primary_deliverable]` ([baseline_score], [verification_status]). Do NOT overwrite it until a full run beats it and passes `[verifier_command]`.
- Gate baseline ([subset_description]): `[baseline_metric]` = [value]
  - [breakdown_line_1]
  - [breakdown_line_2]
- Target trajectory: Gate `[<= target_value]`.
- Hard rules & constraints: [rules_and_limits].
- Local compute: [runtime_and_libraries].

ROLES (SWAP IN YOUR OWN MODELS & PROVIDERS):
- `OVERSEER` (`[provider]` / `[model]`, `Full Access`): Thin orchestrator. Runs the loop, enforces verification gates, logs every round in `reports/loop_log.md`, and feeds exact numbers back to thinkers.
- `ARCHITECT` (`[provider]` / `[model]`, NO tools): Lead Architect & Moderator. Resolves conflicts between thinkers and outputs ONE crisp `<250`-word build spec + exact go/no-go threshold per round.
- 3 Thinkers (parallel, NO tools, `<350` words each):
  1. `DOMAIN_THINKER` (`[provider]` / `[model]`): [domain_specialty].
  2. `CRITIC_A` (`[provider]` / `[model]`): Adversarial blind-spot hunter.
  3. `CRITIC_B` (`[provider]` / `[model]`): Highest-ROI alternative approach.
- `CODER_WORKER` (`[provider]` / `[model]`, `Full Access`, `dispatchTimeoutSec: 1200`): Implements ONLY `ARCHITECT`'s approved spec in `src/[prefix]_v{k}.py`, runs the fast smoke test + gate benchmark, and verifies with `[verifier_command]`.

GOOD PRACTICES:
- One new versioned file per round (`src/[prefix]_v1.py`, `v2.py`, ...); never overwrite prior working baselines or `OUTBOX/[primary_deliverable]`.
- Write code/notes early and use unbuffered progress prints (`python -u`) so `shell_exec` stays alive.
- Always run a fast 1-case smoke test before launching the full gate benchmark.
- Keep thinker prompts compact (metrics + failure diagnostics only; no huge file dumps).

EXECUTION LOOP (RUN `k = 1..N`; STOP EARLY IF GATE <= [target_value]):
- Send the latest exact numbers (total, breakdown, wall time, failure diagnostics) to the thinkers in parallel for 1-turn debate, then send responses to `ARCHITECT` for the next `<250`-word build spec.
- Dispatch `CODER_WORKER` (`timeoutSec: 1200`) to build `src/[prefix]_v{k}.py`, run the smoke test + gate benchmark (`reports/v{k}_gate.csv`), and verify with `[verifier_command]`.
- Log the exact comparison table to `reports/loop_log.md`.
- If Gate <= `[target_value]`, STOP immediately and report ready for full evaluation.

FINAL REPORT:
- Round-by-round summary table (`Round | Idea | Gate | Delta | Breakdown | Verdict`).
- Winning file path, verification output, and recommended next action.
- Do NOT run the full final sweep or overwrite `OUTBOX/[primary_deliverable]` automatically.
```

---

## Development & Verification Commands

```powershell
# Syntax-check sidecar JavaScript modules
node --check sidecar/project-manager.js
node --check sidecar/index.js

# Typecheck & build frontend
cd frontend
npm run typecheck
npm run build
```

For an AI-ready, copy-pasteable briefing you can hand to your own AI assistant, see [`docs/AI_HANDOFF_GUIDE.md`](docs/AI_HANDOFF_GUIDE.md).
