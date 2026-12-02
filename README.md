# Blackridge SIEM Lab

An interactive Security Operations Center (SOC) training application built around a fictional enterprise environment, Meridian Capital. The lab presents synthetic Windows/Sysmon, Cowrie honeypot, and Palo Alto firewall events through a SIEM-style dashboard.

The application is designed to demonstrate investigation workflows, event search, incident correlation, detection reasoning, and executive reporting. It is a self-contained portfolio simulation—not a production SIEM, live log collector, or real incident-response environment.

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

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:8080

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Security and safety notes

- **Input validation:** Search input has a maximum length, token limit, control-character rejection, and allowlisted field names.
- **Safe rendering:** Event content and analyst notes are rendered as text; the application does not inject user-controlled HTML.
- **Local note handling:** Analyst notes are limited in length and stored only in the current browser's local storage. Do not enter real credentials, personal information, or confidential incident details.
- **Clipboard handling:** IOC copying checks browser clipboard availability and handles permission failures.
- **Deployment headers:** The Vercel configuration sets MIME-sniffing protection, clickjacking protection, a restrictive referrer policy, permissions restrictions, and HTTPS Strict Transport Security.
- **No unnecessary account surface:** The current lab does not require user accounts, authentication, or a database because it stores no private user records and uses a fixed synthetic dataset.
- **No external telemetry ingestion:** The app cannot be used to monitor a real network or receive live endpoint events in its current form.

These controls are implementation choices for this portfolio application. They do not constitute a formal security audit or guarantee that a deployed environment is secure.

## Limitations

- Event records are generated from deterministic synthetic data.
- Search is an in-memory demonstration and is not a complete SPL implementation.
- Attack replay animates existing records; it does not execute attacks or ingest live telemetry.
- Analyst notes remain in browser storage and are not synchronized between devices.
- Incident statuses, detection timings, and impact estimates are scenario assumptions.
- MITRE ATT&CK mappings are educational references and should be validated against the precise observed behavior in a real investigation.

## Disclaimer

This project is for cybersecurity education, demonstration, and portfolio-development purposes. All organizations, people, hostnames, credentials, attack campaigns, and telemetry are fictional or sanitized. No unauthorized access, live attack activity, or testing against production systems is performed by this application.

## Author

**Danny Bermudez**  
Cybersecurity Professional | U.S. Navy Veteran

Areas of focus: security operations, threat detection, incident response, detection engineering, threat intelligence, and application security.

Feedback and constructive technical suggestions are welcome through GitHub Issues or Pull Requests.
