# Blackridge SIEM Lab

An interactive Security Operations Center (SOC) training application built around a fictional enterprise environment, **Meridian Capital**. The lab presents synthetic Windows/Sysmon, Cowrie honeypot, and Palo Alto firewall events through a SIEM-style dashboard, adds a **converged loss-prevention** case module (physical, transactional, and logical telemetry), and includes an optional **LLM-assisted alert triage agent** with human-in-the-loop containment gates.

The application is designed to demonstrate investigation workflows, event search, incident correlation, detection reasoning, executive and formal investigation reporting, and safe agentic triage patterns. It is a self-contained portfolio simulation—not a production SIEM, live log collector, or real incident-response environment.

**Live demo:** [https://blackridge-siem-lab.vercel.app](https://blackridge-siem-lab.vercel.app)

> **Note:** Deployments may lag GitHub `main` if the Vercel project hits rate limits. Prefer the latest commit on this repository when verifying behavior.

## Contents

1. [What the lab demonstrates](#what-the-lab-demonstrates)
2. [SIEM scenarios](#siem-scenarios)
3. [Converged loss-prevention module](#converged-loss-prevention-module-converged)
4. [Application features](#application-features)
5. [Live LLM (Gemini)](#live-llm-free-path-gemini)
6. [Eval harness](#eval-harness)
7. [Technology stack](#technology-stack)
8. [Run locally](#run-locally)
9. [Security notes](#security-and-implementation-notes)
10. [Limitations](#limitations)

## What the lab demonstrates

- Security event triage and severity review
- Windows Security Event Log and Sysmon investigation concepts
- SSH honeypot activity analysis
- Firewall traffic and DNS event review
- SPL-style field filtering and free-text event search
- Attack timeline reconstruction and incident correlation
- MITRE ATT&CK technique mapping
- IOC review and analyst note-taking
- Executive briefing and formal investigation reporting
- **Converged LP cases** correlating badge/camera, POS, and VPN/system logins
- **LLM-assisted triage** with read-only tools, citation validation, prompt-injection resistance, approval gates, and an audit trail
- Display of lab timestamps in **Pacific Time** (`America/Los_Angeles`); storage remains UTC ISO

## SIEM scenarios

| ID | Scenario | Investigation focus |
| --- | --- | --- |
| BR-2026-0141 | Night Latch | SSH password guessing against a Cowrie decoy, successful honeypot login, and blocked east-west probes |
| BR-2026-0142 | Ledgerlock | Phishing attachment execution, PowerShell activity, payload transfer, and simulated ransomware behavior |
| BR-2026-0143 | Silent Siphon | DNS TXT activity, suspicious endpoint behavior, and simulated data-exfiltration indicators |
| BR-2026-0144 | Ticket Forge | VPN authentication anomalies, Kerberoasting indicators, directory replication activity, and privileged account creation |

All campaigns, hostnames, user identities, IP relationships, hashes, event records, timestamps, detection metrics, and business-impact figures are synthetic training data. They do not describe an actual organization or confirmed production compromise. Credential-like values are redacted in the public dataset. Benign background activity is mixed into the stream so volume and search views are not limited to attack-only traffic.

## Converged loss-prevention module (`/converged`)

Meridian Capital’s retail and branch side is modeled as a **converged security** workspace. Physical controls (badge readers, cash room, cameras), transactional systems (POS refunds, voids, no-sales), and logical access (VPN and system logins) are correlated in one case file so an analyst can practice cross-domain investigation without treating any single stream as proof of misconduct.

### How to open it

1. Open the live demo or run the app locally.
2. Navigate to **`/converged`** (Converged LP in the app nav).
3. Select a case from the list to open the case workspace: workflow state, reported indicators, recommendations, evidence panel, and chain-of-custody table.
4. Use **Hash & preserve export** before treating any row as verified evidence.
5. Use **Download report (Word)** for a Meridian-header formal investigation report.

### Seeded scenarios

| Scenario | Focus |
| --- | --- |
| Quiet Refunds | Repeated no-receipt refunds to recurring card last-fours on a shift pattern |
| Dark Window | Camera offline overlapping a void spike and cash-room badge access |
| Borrowed Badge | Badge use at a store while the identity shows remote VPN activity; after-hours POS admin login |
| Legitimate Night | Off-hours access and voids explained by overnight inventory (benign / false-positive control) |

Each case mixes **normal background activity** with detection hits so triage is not a pure attack-only feed.

### Investigation hygiene (intentional design)

| Concept | Behavior in the lab |
| --- | --- |
| Reported indicators (leads) | Detection outputs and case associations only—not verified facts |
| Verified evidence | Appears only after **Hash & preserve export** (SHA-256 via Web Crypto) and is listed under chain of custody |
| Timeline rows | Unexported leads until the hash step |
| Word reports | Separate **hypotheses** from **established findings**; empty evidence inventory ⇒ no established misconduct findings |
| Fairness language | Indicators are not accusations; referral to HR/Legal is a process step, not a conclusion |
| Frameworks | Illustrative mapping to ACFE Fraud Tree categories, MITRE insider / ATT&CK where relevant, NIST SP 800-61 style response framing |

### Formal Word investigation report

From a case page, **Download report (Word)** produces a Meridian-header `.docx` (client-side OOXML; no external report service) with:

1. Executive summary  
2. Case overview  
3. Reported indicators (leads)  
4. Preliminary assessment  
5. Verified evidence  
6. Evidence inventory  
7. Chain of custody  
8. Recommended investigative actions (badge / VPN / POS / camera as applicable)  
9. Hypotheses vs established findings  
10. Data integrity notices (e.g. `openedAt` vs custody timestamp mismatches are **flagged**, not silently fixed)  
11. Scenario narrative labeled as training context only  
12–13. Case-file recommendations, limitations, and synthetic-data disclaimer  

Timestamps in the UI and Word export are shown in **Pacific Time**; underlying values remain UTC ISO where stored.

### Implementation notes (portfolio honesty)

- Cases and detection hits are **seeded synthetic data** under `src/lib/converged/` (not extracts from real retail systems).
- Evidence hashing and custody rows are browser-side (Web Crypto); suitable for demonstrating process, not for production legal holds.
- The module is intentionally separate from the four SIEM campaign incidents so LP and cyber IR skills can be evaluated independently.

## Application features

### Overview
- Summary metrics for the synthetic event dataset
- Event volume visualizations by source (system / honeypot / firewall)
- Severity and source distribution
- Attack replay to inspect a scenario’s event sequence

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
- Scenario windows displayed in Pacific Time

### Sources
- Synthetic Windows Security / Sysmon, Cowrie honeypot, and Palo Alto traffic views

### Briefing (`/report`)
- Executive-style simulated incident assessment for the SIEM campaigns
- Print-oriented layout with light, opaque styles for PDF export
- Scenario findings labeled as **training narrative**, not production forensic conclusions

### Converged LP (`/converged`)
- Case list and per-case workspace (workflow states, leads, recommendations, evidence, custody)
- Seeded detection hits and cited event IDs from the lab detection modules
- Formal Word report download as described above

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
TRIAGE_LLM_MODEL=gemini-2.0-flash   # or the model id your account supports
```

3. Redeploy when allowed, open `/agent`, select mode **llm**, run triage.

Other OpenAI-compatible providers still work via `TRIAGE_LLM_API_KEY` / `OPENAI_API_KEY` / `XAI_API_KEY` and matching base URL / model vars. See `.env.example` if present.

**Honest claims:** Only describe the agent as LLM-assisted after a live call succeeds. Free-tier Gemini traffic may be used by Google to improve products; do not send real credentials or customer data. On missing key, HTTP failure, or schema failure the route falls back to `rule_baseline` so the demo stays usable.

## Eval harness

```bash
npm run test:agent   # pure-logic unit tests (guardrails, citations, schema)
npm run eval         # labeled cases: rule_baseline accuracy, injection resistance
npm run test:converged   # when present — converged detection / evidence helpers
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
| Reports | Client-side minimal OOXML (`.docx`) builder |
| Time display | `Intl` / `America/Los_Angeles` (Pacific) |
| Live triage (optional) | Gemini free tier (OpenAI-compatible + native generateContent fallback) |

## Run locally

Requirements:
- Node.js 22 or later
- npm

```bash
npm install
npm run dev
```

Open [http://localhost:8080](http://localhost:8080) (or the port Vite prints).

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
- **Local note handling:** Analyst notes are limited in length and stored only in the current browser’s local storage. Do not enter real credentials, personal information, or confidential incident details.
- **Clipboard handling:** IOC copying checks browser clipboard availability and handles permission failures.
- **Deployment headers:** The Vercel configuration sets MIME-sniffing protection, clickjacking protection, a restrictive referrer policy, permissions restrictions, and HTTPS Strict Transport Security.
- **Agent isolation:** Agent logic is under `src/lib/agent/` and does not mutate the SIEM simulation.
- **Server-only secrets:** API keys are read only in Nitro/server routes; they are never shipped to the browser.
- **Untrusted event data:** Raw log fields are wrapped as untrusted input; injection-style strings must escalate, not close the case.
- **Evidence hashing:** Case exports use Web Crypto SHA-256 and append custody rows; digests are displayable in the UI and Word report.
- **No unnecessary account surface:** The lab does not require user accounts or a database for the core simulation.
- **No external telemetry ingestion:** The app cannot monitor a real network or receive live endpoint events in its current form.

These controls are implementation choices for this portfolio application. They do not constitute a formal security audit or guarantee that a deployed environment is secure.

## Limitations

- Event records are generated from deterministic synthetic data (including a compact production subset suitable for deploy size limits).
- Search is an in-memory demonstration and is not a complete SPL implementation.
- Attack replay animates existing records; it does not execute attacks or ingest live telemetry.
- Analyst notes remain in browser storage and are not synchronized between devices.
- Incident statuses, detection timings, and impact estimates are scenario assumptions.
- MITRE ATT&CK and fraud-framework mappings are educational references and should be validated against precise observed behavior in a real investigation.
- Converged POS/badge/VPN rows are lab seeds; they are not extracts from real retail systems.
- Live LLM quality depends on the chosen model and free-tier rate limits; failures fall back to the deterministic baseline.
- Hosted deploys depend on the Vercel plan and project rate limits.

## Disclaimer

This project is for cybersecurity education, demonstration, and portfolio-development purposes. All organizations, people, hostnames, credentials, attack campaigns, stores, employees, and telemetry are fictional or sanitized. No unauthorized access, live attack activity, or testing against production systems is performed by this application.

## Author

**Danny Bermudez**  
Cybersecurity Professional | U.S. Navy Veteran

Areas of focus: security operations, threat detection, incident response, detection engineering, threat intelligence, and application security.

Feedback and constructive technical suggestions are welcome through GitHub Issues or Pull Requests.
