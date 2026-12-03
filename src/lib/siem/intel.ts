import type { Intel, MitreTechnique, SourceKind } from "./types.ts";

export const LAB_START = "2026-10-01T00:00:00.000Z";
export const LAB_END = "2026-10-02T17:00:00.000Z";
export const COMPANY = "Meridian Capital";

export const HASHES = {
  ledgerlock: "a3f2c8e91b4d7e6a0c5f1d8b2e9a4c7d0f3b6e9a2c5d8f1b4e7a0c3d6f9b2e5",
  updater: "b7e4d1a0c3f6b9e2d5a8c1f4b7e0a3d6c9f2b5e8a1d4c7f0b3e6a9d2c5f8b1",
} as const;

export const INTEL: Intel[] = [
  {
    id: "ioc-tor-1",
    type: "ip",
    value: "185.220.101.47",
    tags: ["tor", "ssh-bruteforce"],
    context: "Primary TOR exit observed in Night Latch",
    relatedIncidents: ["night-latch"],
  },
  {
    id: "ioc-tor-2",
    type: "ip",
    value: "185.220.102.8",
    tags: ["tor", "ssh-bruteforce"],
    context: "Secondary TOR exit",
    relatedIncidents: ["night-latch"],
  },
  {
    id: "ioc-c2",
    type: "ip",
    value: "91.215.85.22",
    tags: ["c2", "payload"],
    context: "Ledgerlock payload and C2",
    relatedIncidents: ["ledgerlock"],
  },
  {
    id: "ioc-hash-ledger",
    type: "hash",
    value: HASHES.ledgerlock,
    tags: ["ransomware"],
    context: "upd.exe Ledgerlock payload",
    relatedIncidents: ["ledgerlock"],
  },
  {
    id: "ioc-hash-updater",
    type: "hash",
    value: HASHES.updater,
    tags: ["dns-tunnel"],
    context: "updater.exe DNS tunnel binary",
    relatedIncidents: ["silent-siphon"],
  },
  {
    id: "ioc-domain",
    type: "domain",
    value: "upd-cdn.services",
    tags: ["dns-tunnel", "exfil"],
    context: "Silent Siphon DNS parent",
    relatedIncidents: ["silent-siphon"],
  },
  {
    id: "ioc-vpn",
    type: "ip",
    value: "45.142.150.19",
    tags: ["vpn", "impossible-travel"],
    context: "Moldova VPS for Ticket Forge",
    relatedIncidents: ["ticket-forge"],
  },
];

export const MITRE: MitreTechnique[] = [
  { id: "T1110.001", name: "Password Guessing", tactic: "Credential Access" },
  { id: "T1078", name: "Valid Accounts", tactic: "Defense Evasion" },
  { id: "T1046", name: "Network Service Discovery", tactic: "Discovery" },
  { id: "T1059.004", name: "Unix Shell", tactic: "Execution" },
  { id: "T1566.001", name: "Spearphishing Attachment", tactic: "Initial Access" },
  { id: "T1204.002", name: "Malicious File", tactic: "Execution" },
  { id: "T1059.001", name: "PowerShell", tactic: "Execution" },
  { id: "T1105", name: "Ingress Tool Transfer", tactic: "Command and Control" },
  { id: "T1490", name: "Inhibit System Recovery", tactic: "Impact" },
  { id: "T1486", name: "Data Encrypted for Impact", tactic: "Impact" },
  { id: "T1080", name: "Taint Shared Content", tactic: "Lateral Movement" },
  { id: "T1036.005", name: "Match Legitimate Name or Location", tactic: "Defense Evasion" },
  { id: "T1071.004", name: "DNS", tactic: "Command and Control" },
  { id: "T1048.003", name: "Exfiltration Over Unencrypted Non-C2 Protocol", tactic: "Exfiltration" },
  { id: "T1567.002", name: "Exfiltration to Cloud Storage", tactic: "Exfiltration" },
  { id: "T1020", name: "Automated Exfiltration", tactic: "Exfiltration" },
  { id: "T1078.002", name: "Domain Accounts", tactic: "Defense Evasion" },
  { id: "T1558.003", name: "Kerberoasting", tactic: "Credential Access" },
  { id: "T1003.006", name: "DCSync", tactic: "Credential Access" },
  { id: "T1136.002", name: "Domain Account", tactic: "Persistence" },
  { id: "T1021.001", name: "Remote Desktop Protocol", tactic: "Lateral Movement" },
  { id: "T1021.002", name: "SMB/Windows Admin Shares", tactic: "Lateral Movement" },
];

export function intelByValue(value: string): Intel | undefined {
  return INTEL.find((i) => i.value.toLowerCase() === value.toLowerCase());
}

export function mitreById(id: string): MitreTechnique | undefined {
  return MITRE.find((m) => m.id === id);
}
