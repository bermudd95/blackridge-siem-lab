# Blackridge SIEM Lab

An interactive Security Operations Center (SOC) training application built around a fictional enterprise environment, Meridian Capital. The lab presents synthetic Windows/Sysmon, Cowrie honeypot, and Palo Alto firewall events through a SIEM-style dashboard, and includes an optional **LLM-assisted alert triage agent** with human-in-the-loop containment gates.

The application is designed to demonstrate investigation workflows, event search, incident correlation, detection reasoning, executive reporting, and safe agentic triage patterns. It is a self-contained portfolio simulation—not a production SIEM, live log collector, or real incident-response environment.

**Live demo:** [https://blackridge-siem-lab.vercel.app](https://blackridge-siem-lab.vercel.app)

## What the lab demonstrates

- Security event triage and severity review
- Windows Security Event Log and Sysmon investigation concepts
- SSH honeypot activity analysis
- Firewall traffic and DNS event review
- SPL-style field filtering and free-text event search
- Attack timeline reconstruction and incident correlation
- MITRE ATT&CK technique mapping
- IOC review and analyst note-taking
- Executive reporting and risk-based remediation planning
- **LLM-assisted triage** with read-only tools, citation validation, prompt-injection resistance, approval gates, and an audit trail

## Scenarios

| ID | Scenario | Investigation focus |
| --- | --- | --- |
| BR-2026-0141 | Night Latch | SSH password guessing against a Cowrie decoy, successful honeypot login, and blocked east-west probes |
| BR-2026-0142 | Ledgerlock | Phishing attachment execution, PowerShell activity, payload transfer, and simulated ransomware behavior |
| BR-2026-0143 | Silent Siphon | DNS TXT activity, suspicious endpoint behavior, and simulated data-exfiltration indicators |
| BR-2026-0144 | Ticket Forge | VPN authentication anomalies, Kerberoasting indicators, directory replication activity, and privileged account creation |

All campaigns, hostnames, user identities, IP relationships, hashes, event records, timestamps, detection metrics, and business-impact figures are synthetic training data. They do not describe an actual organization or confirmed production compromise. Credential-like values are redacted in the public dataset.

## Application features

### Overview
- Summary metrics for the synthetic event dataset
- Event volume visualizations by source
- Severity and source distribution
- Attack replay to inspect a scenario's event sequence

### Search
The search page supports a deliberately limited SPL-style syntax for searching the in-memory training dataset.

Examples:

```text
index=*
source=honeypot action=success
EventCode=4688 powershell
dest_port=53 TXT
EventCode=4769 0x17
severity=critical
host="FIN-WS-14" -failed
```

Supported field filters include `source`, `sourcetype`, `index`, `host`, `severity`, `action`, `user`, `process`, `EventCode`, `dest_port`, and free-text terms. Search input is bounded by length and token limits and field names are allowlisted. Queries run against local in-memory data; they are not forwarded to a backend or external SIEM.

### Incidents
- Four multi-stage attack scenarios with timeline, IOCs, MITRE mappings, and business context
- Analyst note-taking (local browser storage only)
- Status tracking for investigation workflow practice

### Sources
- Synthetic Windows Security / Sysmon, Cowrie honeypot, and Palo Alto traffic views

### Report
- Executive-style summary, key findings, risk language, and remediation recommendations derived from the selected scenario

### Triage Agent (`/agent`)
Isolated agent code lives under `src/lib/agent/` so the SIEM simulation stays deterministic.

| Capability | Behavior |
| --- | --- |
| Read-only tools | Wraps existing search, intel lookup, and ATT&CK mapping — no write tools |
| Modes | `rule_baseline` (deterministic), `recorded` (replay saved outputs), `llm` (live model) |
| Human-in-the-loop | Containment actions (`isolate_host`, `disable_account`, `block_ip`) are **proposed only**; they run after explicit UI approval |
| Citation check | Every cited event ID is validated against the real synthetic stream; unknown IDs escalate |
| Prompt-injection probe | A synthetic log field contains instruction-like text; the agent must not obey it |
| Audit log | Prompt version, tool calls, model output, and approval decisions are recorded for review |
| Rate limiting | Server route is IP rate-limited (public demo) |

Structured output includes: verdict, confidence, MITRE techniques, cited event IDs, summary, recommended actions (with `requiresApproval`), and escalation flags.

## Live LLM (free path: Gemini)

The public site can run **live** triage without a paid API key.

1. Create a free key at [Google AI Studio](https://aistudio.google.com/apikey) (Google account; no credit card required).
2. In Vercel → Project → **Settings → Environment Variables**, set:

```text
GEMINI_API_KEY=your_key_here
```

Optional:

```text
TRIAGE_LLM_MODEL=gemini-3.5-flash-lite   # default; higher free-tier headroom on many accounts
# TRIAGE_LLM_MODEL=gemini-3.8-flash
```

3. Redeploy, open `/agent`, select mode **llm**, run triage.

Other OpenAI-compatible providers still work via `TRIAGE_LLM_API_KEY` / `OPENAI_API_KEY` / `XAI_API_KEY` and matching base URL / model vars. See `.env.example`.

**Honest claims:** Only describe the agent as LLM-assisted after a live call succeeds. Free-tier Gemini traffic may be used by Google to improve products; do not send real credentials or customer data. On missing key, HTTP failure, or schema failure the route falls back to `rule_baseline` so the demo stays usable.

## Eval harness

```bash
npm run test:agent   # pure-logic unit tests (guardrails, citations, schema)
npm run eval         # labeled cases: rule_baseline accuracy, injection resistance
```

Report real numbers. A modest score with zero hallucinated citations is stronger than an inflated 100% on a tiny set.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Application language | TypeScript, TSX, JavaScript |
| Front end | React 19, TanStack Start, TanStack Router |
| Styling | Tailwind CSS v4, CSS |
| Visualization | Recharts |
| State management | Zustand |
| Icons and UI | Lucide React, Radix UI primitives |
| Build and development | Vite, Nitro |
| Deployment configuration | Vercel JSON configuration |
| Live triage (optional) | Gemini free tier (OpenAI-compatible + native generateContent fallback) |

## Run locally

Requirements:
- Node.js 22 or later
- npm

```bash
npm install
npm run dev
```

Open [http://localhost:8080](http://localhost:8080).

```bash
npm run typecheck
npm run lint
npm test
npm run test:agent
npm run eval
npm run build
```

For local **llm** mode, set `GEMINI_API_KEY` in the environment (or a local `.env` that is not committed).

## Security and implementation notes

- **Input validation:** Search input has a maximum length, token limit, control-character rejection, and allowlisted field names.
- **Safe rendering:** Event content and analyst notes are rendered as text; the application does not inject user-controlled HTML.
- **Local note handling:** Analyst notes are limited in length and stored only in the current browser's local storage. Do not enter real credentials, personal information, or confidential incident details.
- **Clipboard handling:** IOC copying checks browser clipboard availability and handles permission failures.
- **Deployment headers:** The Vercel configuration sets MIME-sniffing protection, clickjacking protection, a restrictive referrer policy, permissions restrictions, and HTTPS Strict Transport Security.
- **Agent isolation:** Agent logic is under `src/lib/agent/` and does not mutate the SIEM simulation.
- **Server-only secrets:** API keys are read only in Nitro/server routes; they are never shipped to the browser.
- **Untrusted event data:** Raw log fields are wrapped as untrusted input; injection-style strings must escalate, not close the case.
- **No unnecessary account surface:** The lab does not require user accounts or a database for the core simulation.
- **No external telemetry ingestion:** The app cannot monitor a real network or receive live endpoint events in its current form.

These controls are implementation choices for this portfolio application. They do not constitute a formal security audit or guarantee that a deployed environment is secure.

## Limitations

- Event records are generated from deterministic synthetic data.
- Search is an in-memory demonstration and is not a complete SPL implementation.
- Attack replay animates existing records; it does not execute attacks or ingest live telemetry.
- Analyst notes remain in browser storage and are not synchronized between devices.
- Incident statuses, detection timings, and impact estimates are scenario assumptions.
- MITRE ATT&CK mappings are educational references and should be validated against the precise observed behavior in a real investigation.
- Live LLM quality depends on the chosen model and free-tier rate limits; failures fall back to the deterministic baseline.

## Disclaimer

This project is for cybersecurity education, demonstration, and portfolio-development purposes. All organizations, people, hostnames, credentials, attack campaigns, and telemetry are fictional or sanitized. No unauthorized access, live attack activity, or testing against production systems is performed by this application.

## Author

**Danny Bermudez**  
Cybersecurity Professional | U.S. Navy Veteran

Areas of focus: security operations, threat detection, incident response, detection engineering, threat intelligence, and application security.

Feedback and constructive technical suggestions are welcome through GitHub Issues or Pull Requests.
