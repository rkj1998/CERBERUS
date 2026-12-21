# Cerberus AI Handoff Guide (Copy-Pasteable Briefing for Your AI)

Give this entire document to your own AI assistant (ChatGPT, Claude, Gemini, etc.) whenever you want it to help you design a crew, configure engines, or write a ready-to-run directive for **Cerberus**.

---

## 1. What Cerberus Is

Cerberus is a **local-first 3D multi-agent command center**. You give directives to a central orchestrator called **`OVERSEER`**, which coordinates a roster of specialist agents inside an isolated local project workspace.

- Each project lives in its own isolated folder:
  ```text
  ~/.cerberus/projects/<projectId>/
  ├── workspace/        # Working code, data, reports, PROJECT-GOAL.md
  ├── OUTBOX/           # Protected final deliverables (banked best outputs)
  ├── sessions/         # Transcripts, spend/savings logs, handoffs
  ├── roster.json       # Crew definitions, models, tools, timeouts, budgets
  └── workspace-layout.json
  ```
- New projects start **100% clean** with only **`OVERSEER`** and `workspace/PROJECT-GOAL.md` (no pre-baked ERP or auditor templates).
- Users can add specialists manually in the **Crew** modal or let `OVERSEER` provision them on demand.

---

## 2. How Agents, Tools & Delegation Work

Cerberus is unopinionated — you can run a solo `OVERSEER`, a simple builder/reviewer pair, a research squad, or a larger multi-round team. Tailor roles, tools, and models to whatever the user is building.

One **example pattern** for iterative engineering or research problems separates roles like this:

1. **`OVERSEER` (Thin Orchestrator)**
   - Runs the multi-round loop, calls `team_dispatch`, enforces verification gates, logs results to `reports/`, and feeds exact metrics back to thinkers.
   - Keep `OVERSEER` focused on orchestration and verification — avoid doing heavy coding inside the orchestrator turn.
2. **Toolless Thinkers / Critics (Parallel, concise)**
   - Configured with **NO tools** (`<350` words per turn).
   - Run in parallel so they debate independently without echoing each other.
   - Can optionally span **multiple model providers** (e.g., Vertex + OpenRouter Anthropic + OpenRouter OpenAI) for diverse perspectives.
3. **Toolless Lead Architect / Moderator**
   - Configured with **NO tools** (`<250` words per turn).
   - Receives all thinker responses, resolves conflicts, and outputs **one crisp build spec + exact go/no-go threshold** for the round.
4. **Full-Access Implementation & Verification Worker (e.g., `CODER_WORKER`)**
   - Has full workspace file access and `shell_exec`.
   - Implements **only** the Moderator's approved spec in a **new versioned file per round**.
   - Runs a fast 1-item smoke test first, then runs the full gate and deterministic verifier.

---

## 3. Providers & Exact Model Slugs

Cerberus routes each agent independently by `(provider, model)` — pick whichever models the user has configured:

- **`vertex`** (Google Cloud Vertex AI via local Application Default Credentials, `global` endpoint — **never hardcode a GCP project ID**; uses `GOOGLE_CLOUD_PROJECT` or `quota_project_id`):
  - `gemini-helium`
  - `gemini-4-neon`
  - `gemini-4-hydrogen`
  - `gemini-4-carbon`
- **`gemini`** (Direct Google AI Studio API key)
- **`openrouter`** (400+ models via `<vendor>/<model>`, e.g., `anthropic/...`, `openai/...`)
- **`ollama`** (Local offline models)

**Tips:**
- Each agent can have an optional **`fallbackProvider` + `fallbackModel`** (auto-retries once on HTTP `503`, `429`, or stream connect timeout).
- If you want distinct cross-provider critics, explicitly warn `OVERSEER` **not** to fall back to the same model family for those critic agents.
- Gemini / Vertex AI stream live thinking traces (`includeThoughts: true`).

---

## 4. Runtime Rules You MUST Design Prompts Around

When writing a prompt for Cerberus, follow these runtime behaviors:

1. **Permission Mode**: Recommend the user select **`Full Access`** (`full`) in the prompt bar dropdown for autonomous loops. This grants `OVERSEER` and all delegated workers immediate workspace read/write, `shell_exec`, and `team_dispatch` execution with zero approval prompts or 120s approval timeouts.
2. **`shell_exec` Dual Timeouts**:
   - **`idle_timeout` = `180s` (default)** — resets on **every `stdout` / `stderr` chunk**. Long-running commands **must** print unbuffered progress (e.g., `python -u`) so live compute never triggers `idle_timeout`.
   - **`max_timeout` = `60m` (`3600s`)** — hard wall-clock ceiling.
3. **Dispatch Timeouts (`team_dispatch`)**:
   - Default per-agent `dispatchTimeoutSec` is `480s` (configurable `60s–1800s` per agent in **Crew**, or per call via `timeoutSec`).
   - Give heavy coding/benchmark workers `dispatchTimeoutSec: 1200` (20 min).
   - If a worker times out or errors, Cerberus automatically returns a **`[PARTIAL PROGRESS / LAST THOUGHTS]`** block (stop reason, files touched, tool calls completed, and tail of `thinkingTrace`) so `OVERSEER` can resume cleanly without losing progress.
4. **Budgets & Max Turns**:
   - Per-agent `maxRunUsd` and `maxTurns` default to **`0` (uncapped)**.
   - Cost tracking reports provider-reported USD when present and falls back to estimated token pricing when omitted.
5. **Mid-Run Steering**:
   - The user can send follow-up directives **while `OVERSEER` is running** without stopping the run (`queued` → `applied` on the next turn boundary).

---

## 5. Ready-to-Use Autonomous Multi-Agent Loop Template

Adapt the placeholders in brackets (`[...]`) and paste the finished directive into Cerberus with **`Full Access`** enabled:

```text
AUTONOMOUS MULTI-AGENT LOOP (STRICT GATES & GOOD PRACTICES):
- Banked best: `OUTBOX/[primary_deliverable]` ([baseline_score], [verification_status]). Do NOT overwrite it until a full run beats it and passes `[verifier_command]`.
- Gate baseline ([subset_description]): `[baseline_metric]` = [value]
  - [breakdown_line_1]
  - [breakdown_line_2]
- Target trajectory: Gate `[<= target_value]`.
- Hard rules & constraints: [rules_and_limits].
- Local compute: [runtime_and_libraries].

ROLES (USE EXISTING LIVE MODELS — DO NOT FALL BACK TO SAME FAMILY FOR CROSS-PROVIDER CRITICS):
- `OVERSEER` (`vertex` / `gemini-helium`, `Full Access`): Thin orchestrator. Runs the loop, enforces verification gates, logs every round in `reports/loop_log.md`, and feeds exact numbers back to thinkers.
- `ARCHITECT` (`vertex` / `gemini-4-neon`, NO tools): Lead Architect & Moderator. Resolves conflicts between thinkers and outputs ONE crisp `<250`-word build spec + exact go/no-go threshold per round.
- 3 Thinkers (parallel, NO tools, `<350` words each):
  1. `DOMAIN_THINKER` (`vertex` / `gemini-4-neon`): [domain_specialty].
  2. `CRITIC_A` (`openrouter` / `[vendor/model_a]`): Adversarial blind-spot hunter.
  3. `CRITIC_B` (`openrouter` / `[vendor/model_b]`): Highest-ROI jump / alternative approach.
- `CODER_WORKER` (`vertex` / `gemini-4-neon`, `Full Access`, `dispatchTimeoutSec: 1200`): Implements ONLY `ARCHITECT`'s approved spec in `src/[prefix]_v{k}.py`, runs the fast smoke test + gate benchmark, and verifies with `[verifier_command]`.

GOOD PRACTICES (ALWAYS ENFORCE):
- One new versioned file per round (`src/[prefix]_v1.py`, `v2.py`, ...); never overwrite prior working baselines or `OUTBOX/[primary_deliverable]`.
- Write code/notes early and use unbuffered progress prints (`python -u`) so `shell_exec` stays alive.
- Always run a fast 1-case smoke test before launching the full gate benchmark.
- Every gate output must pass `[verifier_command]`.
- Keep thinker prompts compact (metrics + failure diagnostics only; no huge file dumps).

EXECUTION LOOP (RUN `k = 1, 2, 3, 4`; STOP EARLY IF GATE <= [target_value]):
- For `k >= 1`: Send the latest exact numbers (total, breakdown, wall time, hit rates / failure diagnostics) to all 3 thinkers in parallel for 1-turn debate, then send all 3 responses to `ARCHITECT` for the next `<250`-word build spec.
- Every round:
  1. Dispatch `CODER_WORKER` (`timeoutSec: 1200`) to build `src/[prefix]_v{k}.py`, run the smoke test, run the gate benchmark (`reports/v{k}_gate.csv`), and verify with `[verifier_command]`.
  2. Log the exact comparison table (baseline, `v{k}`, delta, breakdown, elapsed time, verifier output) to `reports/loop_log.md`.
  3. If Gate <= `[target_value]`, STOP immediately and report ready for full evaluation.

FINAL REPORT:
- Round-by-round summary table (`Round | Idea | Gate | Delta | Breakdown | Verdict`).
- Winning file path, verification output, and recommended next action.
- Do NOT run the full final sweep or overwrite `OUTBOX/[primary_deliverable]` automatically.
```
