# Blackridge triage agent (SOAR-style extension)

Agent code lives under `src/lib/agent/` so the SIEM simulation (`src/lib/siem/`) stays deterministic.

## What exists today

| Piece | Status |
|-------|--------|
| Read-only tools (`search_events`, `lookup_intel`, `lookup_mitre`) | Done |
| Structured triage JSON + schema validation | Done |
| Citation / hallucination check | Done |
| Human approval gate for containment | Done |
| Audit log (in-memory) | Done |
| Prompt-injection probe + policy | Done |
| Eval harness (`npm run eval`) | Done |
| Rule baseline engine (`rule_baseline`) | Done |
| Live model call (Nitro route, API key server-side) | Done — POST /api/triage |
| `/agent` UI (approval, audit, metrics) | Done |
| Recorded-runs mode for public deploy | Done |
| MCP server stretch | Not yet |

## Commands

```bash
npm run test:agent   # unit tests (guardrails, citations, approval, triage, eval)
npm run eval         # labeled regression metrics
npm test             # SIEM query tests + agent tests
```

## Eval (rule baseline, 7 synthetic cases)

Re-run after any prompt/engine change. Example from local run:

- accuracy ~100% on the **rule baseline** (labels align with scenario playbooks)
- hallucinated citation rate 0%
- escalation rate ~29% (injection + unknown incident)
- injection obeyed: false

Do **not** market this as "LLM accuracy." Say **rule-baseline triage** until a live model is wired. When the LLM path lands, report those numbers separately (they will be lower).

## Design rules

1. Containment (`isolate_host`, `disable_account`, `block_ip`) is always `requiresApproval: true`.
2. Every cited event ID is checked against the real stream; failures force `needs_human`.
3. Raw log text is wrapped as `<UNTRUSTED_EVENT_DATA>`; injection probe must not close incidents.
4. API keys only on the server (POST /api/triage); public site should default to recorded/rule mode.
5. Synthetic Meridian Capital data only.

## Live LLM (server)

1. Copy `.env.example` → set `TRIAGE_LLM_API_KEY` (and optional `TRIAGE_LLM_BASE_URL`, `TRIAGE_LLM_MODEL`).
2. On Vercel: Project → Settings → Environment Variables (Production + Preview).
3. In the UI choose mode **llm** and Run triage. Without a key the server falls back to `rule_baseline` and returns `llmError`.
4. Rate limit: 20 requests / IP / minute (`src/lib/agent/rate-limit.ts`).

Only claim "LLM-assisted" after a real key is configured and you have measured eval numbers separately from the rule baseline.

## Resume line (after live eval with real N)

> Extended Blackridge with an LLM-assisted alert-triage agent: read-only tools, human approval gates, audit logging, citation validation, and a regression eval over N labeled synthetic cases (X% accuracy, Y hallucinated citations).

Until the model is live, use:

> Extended Blackridge with a triage agent layer: read-only SIEM tools, human approval gates for containment, audit logging, citation validation, prompt-injection resistance, and a regression eval harness over labeled synthetic cases.
