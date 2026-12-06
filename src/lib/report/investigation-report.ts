import type { InvestigationCase, ConvergedScenario } from "@/lib/converged/types";
import { INDICATOR_DISCLAIMER } from "@/lib/converged/evidence";
import { formatTsPT } from "@/lib/time";
import { buildDocx, downloadBlob, type DocParagraph } from "./docx-builder";

function fmtTs(iso: string): string {
  return formatTsPT(iso);
}

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

/**
 * Formal security investigation report (Word).
 * Structure aligned with professional incident-report practice
 * (report details → chronology with basis → people → impact → evidence
 * references → notifications → unknowns → owned follow-ups → lessons → closure).
 * Distinguishes leads from verified evidence; does not invent facts.
 */
export function downloadInvestigationDocx(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
) {
  const hasVerifiedEvidence = c.evidence.length > 0;
  const custodyCreated = c.custody.find((x) => x.action === "created");
  const openedDay = c.openedAt.slice(0, 10);
  const custodyDay = custodyCreated?.ts.slice(0, 10);
  const timestampMismatch =
    Boolean(custodyDay) && custodyDay !== openedDay
      ? {
          openedAt: c.openedAt,
          custodyCreatedAt: custodyCreated!.ts,
        }
      : null;

  const reportGenerated = formatTsPT(new Date().toISOString());
  const classification = mapSeverityClassification(c, scenario);

  const paragraphs: DocParagraph[] = [
    {
      type: "body",
      text: "CLASSIFICATION: Internal — Training / Lab Use Only",
      muted: true,
    },
    {
      type: "body",
      text:
        "How to read this report. Chronology entries identify the basis for each row. " +
        "Unknowns are left visible. Follow-up actions have owners. " +
        "Leads are not treated as verified findings until evidence is preserved.",
      muted: true,
    },
    {
      type: "body",
      text:
        "Important boundary. This is a Meridian Capital training case in Blackridge SIEM Lab. " +
        "It is not a statutory, regulatory, or client-required filing. " +
        "Identity, intent, and misconduct are not asserted beyond what verified evidence supports.",
      muted: true,
    },
    { type: "spacer" },

    // —— 1. Report details ——
    { type: "heading", level: 2, text: "1. Report details" },
    kv("Organisation / site", "Meridian Capital (synthetic lab environment)"),
    kv("Incident / case reference", c.id),
    kv("Report status", mapReportStatus(c.status)),
    kv("Report generated", reportGenerated),
    kv("Assignee / reporter on record", c.assignee),
    kv("Incident classification / severity", classification),
    { type: "spacer" },

    // —— 2. Incident details ——
    { type: "heading", level: 2, text: "2. Incident details" },
    kv("Case opened (record)", fmtTs(c.openedAt)),
    kv("Last updated (record)", fmtTs(c.updatedAt)),
    kv("Location / store scope", c.storeIds.join(", ") || "Not recorded"),
    kv("Incident type", scenario?.name ?? c.title),
    kv(
      "People / subjects associated",
      c.subjectEmployeeIds.length
        ? c.subjectEmployeeIds.join(", ") + " (case association only — not attribution of intent)"
        : "None recorded",
    ),
    kv("Short summary", c.summary),
    { type: "spacer" },

    // —— 3. Factual chronology ——
    { type: "heading", level: 2, text: "3. Factual chronology" },
    {
      type: "body",
      text:
        "Record events in time order where known. Each row states the basis. " +
        "Approximate times are labeled. Do not infer motive in this section.",
      muted: true,
    },
    {
      type: "body",
      text: "Date / time (PT) | What happened | Basis / source",
      bold: true,
    },
    ...buildChronology(c, scenario).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.when} | ${row.what} | ${row.basis}`,
      }),
    ),
    { type: "spacer" },

    // —— 4. People involved ——
    { type: "heading", level: 2, text: "4. People involved" },
    {
      type: "body",
      text:
        "Record only information needed for the incident record. " +
        "Subject employee IDs are investigation-scope associations, not findings of misconduct.",
      muted: true,
    },
    {
      type: "body",
      text: "Name / ID | Role or relationship | Involvement / relevant information",
      bold: true,
    },
    ...buildPeopleRows(c).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.name} | ${row.role} | ${row.involvement}`,
      }),
    ),
    { type: "spacer" },

    // —— 5. Impact and immediate response ——
    { type: "heading", level: 2, text: "5. Impact and immediate response" },
    {
      type: "body",
      text: "Immediate impact / consequences",
      bold: true,
    },
    {
      type: "body",
      text: buildImpactText(c, scenario, hasVerifiedEvidence),
    },
    {
      type: "body",
      text: "Immediate actions taken",
      bold: true,
    },
    {
      type: "body",
      text:
        `Case ${c.id} opened and assigned to ${c.assignee}. ` +
        `Working status: ${statusLabel(c.status)}. ` +
        (hasVerifiedEvidence
          ? `${c.evidence.length} evidence item(s) preserved under chain of custody.`
          : "No evidence packages exported or hashed at the time of this report."),
    },
    {
      type: "body",
      text: "Current position",
      bold: true,
    },
    {
      type: "body",
      text:
        hasVerifiedEvidence
          ? "Some material is preserved; correlation against systems of record should continue before any referral language is finalized."
          : "No verified evidence inventory exists yet. Timeline rows and subject associations remain leads until source records are exported, hashed, and reviewed.",
    },
    { type: "spacer" },

    // —— 6. Evidence and references ——
    { type: "heading", level: 2, text: "6. Evidence and references" },
    {
      type: "body",
      text:
        "Identify and reference relevant evidence. Prefer linking controlled material in its authorised location rather than copying it into the report body.",
      muted: true,
    },
    {
      type: "body",
      text: "Reference | Type | Where held / detail | Preservation",
      bold: true,
    },
    ...buildEvidenceRows(c, hasVerifiedEvidence).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.ref} | ${row.type} | ${row.where} | ${row.preservation}`,
      }),
    ),
    { type: "spacer" },

    // —— 7. Notifications and escalation ——
    { type: "heading", level: 2, text: "7. Notifications and escalation" },
    {
      type: "body",
      text:
        "Record internal notifications. External (police, regulator, client) reporting is a separate decision and is not assumed by this lab report.",
      muted: true,
    },
    {
      type: "body",
      text: "Date / time (PT) | Person / role | Reason / type | Action or reference",
      bold: true,
    },
    ...buildNotificationRows(c).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.when} | ${row.who} | ${row.reason} | ${row.action}`,
      }),
    ),
    { type: "spacer" },

    // —— 8. Outstanding questions / unknowns ——
    { type: "heading", level: 2, text: "8. Outstanding questions / unknowns" },
    {
      type: "body",
      text:
        "Do not fill gaps with assumptions. Record material questions that remain unanswered and who owns the check.",
      muted: true,
    },
    {
      type: "body",
      text: "Question / unknown | Owner | Status / outcome",
      bold: true,
    },
    ...buildUnknowns(c, scenario, hasVerifiedEvidence).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.q} | ${row.owner} | ${row.status}`,
      }),
    ),
    { type: "spacer" },

    // —— 9. Follow-up actions ——
    { type: "heading", level: 2, text: "9. Follow-up actions" },
    {
      type: "body",
      text: "Action | Owner | Status guidance",
      bold: true,
    },
    ...buildFollowUps(c, scenario).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.action} | ${row.owner} | ${row.status}`,
      }),
    ),
    { type: "spacer" },

    // —— 10. Review, lessons and recommendations ——
    { type: "heading", level: 2, text: "10. Review, lessons and recommendations" },
    {
      type: "body",
      text: "Hypotheses (unproven)",
      bold: true,
    },
    ...buildHypotheses(c, scenario).map(
      (t): DocParagraph => ({ type: "bullet", text: t }),
    ),
    {
      type: "body",
      text: "Established findings (supported by verified evidence only)",
      bold: true,
    },
    ...(hasVerifiedEvidence
      ? ([
          {
            type: "bullet" as const,
            text: `Evidence custody exists for ${c.evidence.length} artifact(s); digests appear in section 6.`,
          },
          {
            type: "bullet" as const,
            text: "No determination of employee misconduct, policy violation, or criminal conduct is established by this lab report.",
          },
        ] as DocParagraph[])
      : ([
          {
            type: "bullet" as const,
            text: "None. With an empty evidence inventory, this report records no established findings beyond case metadata.",
          },
        ] as DocParagraph[])),
    {
      type: "body",
      text: "Case-file recommendations on record",
      bold: true,
    },
    ...(c.recommendations.length
      ? c.recommendations.map(
          (r): DocParagraph => ({ type: "bullet", text: r }),
        )
      : [
          {
            type: "body",
            text: "None recorded on the case object.",
            muted: true,
          },
        ]),
    {
      type: "body",
      text: "Lessons to retain",
      bold: true,
    },
    {
      type: "bullet",
      text: "Keep observed fact, system-derived leads, and unknown motive separate.",
    },
    {
      type: "bullet",
      text: "Reference evidence in place; hash and preserve before treating an item as verified.",
    },
    {
      type: "bullet",
      text: "Empty evidence inventory means no established misconduct findings — even if indicators exist.",
    },
    { type: "spacer" },

    // —— 11. Data integrity ——
    { type: "heading", level: 2, text: "11. Data integrity notices" },
    ...(timestampMismatch
      ? ([
          {
            type: "body" as const,
            text:
              `Timestamp discrepancy: case openedAt is ${fmtTs(timestampMismatch.openedAt)}, while the earliest custody “created” entry is ${fmtTs(timestampMismatch.custodyCreatedAt)}. ` +
              "These values were not silently reconciled.",
          },
        ] as DocParagraph[])
      : ([
          {
            type: "body" as const,
            text: "No openedAt vs custody-created date mismatch was detected at generation time.",
            muted: true,
          },
        ] as DocParagraph[])),
    {
      type: "body",
      text:
        "Detection thresholds in this lab are illustrative. Cited event IDs refer to the lab event store, not production SIEM or POS certificates of authenticity.",
      muted: true,
    },
    { type: "spacer" },

    // —— Scenario narrative (training only) ——
    ...(scenario
      ? ([
          {
            type: "heading" as const,
            level: 2 as const,
            text: "12. Scenario narrative (training context only)",
          },
          {
            type: "body" as const,
            text:
              "Designed training context. Not a substitute for verified evidence and not an investigative conclusion.",
            muted: true,
          },
          ...scenario.story.map(
            (s): DocParagraph => ({
              type: "bullet",
              text: s,
            }),
          ),
          {
            type: "body" as const,
            text: `Framework mapping (illustrative): ${scenario.frameworks.join(" · ")}`,
            muted: true,
          },
          { type: "spacer" as const },
        ] as DocParagraph[])
      : []),

    // —— Closure ——
    {
      type: "heading",
      level: 2,
      text: scenario ? "13. Review and closure" : "12. Review and closure",
    },
    kv("Working disposition on file", statusLabel(c.status)),
    kv(
      "Further action required?",
      c.status === "closed_benign" || c.status === "closed_other"
        ? "[ ] Yes  [X] No (working status closed on case record)"
        : "[X] Yes  [ ] No (case remains open / in progress on case record)",
    ),
    {
      type: "body",
      text: "Closure comments",
      bold: true,
    },
    {
      type: "body",
      text:
        hasVerifiedEvidence
          ? `Evidence references are retained under lab custody (${c.evidence.length} item(s)). Remaining unknowns are listed in section 8. This document remains a training work product.`
          : "No verified evidence inventory. Identity, intent, and policy outcomes remain unresolved where not established by preserved evidence. This document remains a training work product.",
    },
    { type: "spacer" },

    { type: "heading", level: 2, text: "Limitations and disclaimer" },
    ...c.limitations.map((l): DocParagraph => ({ type: "bullet", text: l })),
    { type: "body", text: INDICATOR_DISCLAIMER },
    {
      type: "body",
      text:
        "SYNTHETIC / LAB DATA DISCLAIMER: Meridian Capital, employee names, stores, badges, POS rows, VPN labels, and detection outcomes in Blackridge are fabricated for security training. Do not use this document as a production investigation work product or as evidence of real-world misconduct.",
      muted: true,
    },
  ];

  const blob = buildDocx({
    title: `Security incident investigation report — ${c.title}`,
    company: "Meridian Capital",
    subtitle: scenario
      ? `${scenario.code} · Case ${c.id} · ${statusLabel(c.status)}`
      : `Case ${c.id} · ${statusLabel(c.status)}`,
    paragraphs,
  });
  downloadBlob(blob, `case-${c.id}-investigation-report.docx`);
}

function kv(label: string, value: string): DocParagraph {
  return { type: "body", text: `${label}: ${value}` };
}

function mapReportStatus(status: string): string {
  if (status.startsWith("closed")) return "[ ] Initial  [ ] Updated  [X] Final (working)";
  if (status === "open" || status === "triage")
    return "[X] Initial  [ ] Updated  [ ] Final";
  return "[ ] Initial  [X] Updated  [ ] Final";
}

function mapSeverityClassification(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): string {
  const sev = scenario?.severity ?? "medium";
  return `${sev.charAt(0).toUpperCase()}${sev.slice(1)} — illustrative lab classification (not a regulatory severity code)`;
}

function buildChronology(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): { when: string; what: string; basis: string }[] {
  const rows: { when: string; what: string; basis: string }[] = [
    {
      when: fmtTs(c.openedAt),
      what: `Case ${c.id} opened: ${c.title}.`,
      basis: "Case record",
    },
  ];

  if (c.findings.length) {
    for (const f of c.findings.slice(0, 8)) {
      rows.push({
        when: fmtTs(c.openedAt),
        what: f.replace(/^Indicator:\s*/i, "Lead recorded: "),
        basis: "Detection / case association (lead — not verified export)",
      });
    }
  }

  if (scenario?.story?.length) {
    for (const s of scenario.story.slice(0, 4)) {
      rows.push({
        when: "(scenario window)",
        what: s,
        basis: "Training scenario narrative — not a verified finding",
      });
    }
  }

  for (const e of c.evidence) {
    rows.push({
      when: fmtTs(e.capturedAt),
      what: `Evidence preserved: ${e.label} (${e.kind}).`,
      basis: `Hash & preserve export · ${e.id}`,
    });
  }

  rows.push({
    when: fmtTs(c.updatedAt),
    what: `Case record last updated. Status: ${statusLabel(c.status)}.`,
    basis: "Case record",
  });

  return rows;
}

function buildPeopleRows(
  c: InvestigationCase,
): { name: string; role: string; involvement: string }[] {
  const rows = [
    {
      name: c.assignee,
      role: "Assignee / investigator",
      involvement: "Case owner on the lab case record.",
    },
  ];
  for (const id of c.subjectEmployeeIds) {
    rows.push({
      name: id,
      role: "Subject association",
      involvement:
        "Listed for investigation scoping only. Not an assertion of misconduct or intent.",
    });
  }
  if (c.subjectEmployeeIds.length === 0) {
    rows.push({
      name: "—",
      role: "No subject employee IDs",
      involvement: "No person-level subject association on the case object.",
    });
  }
  return rows;
}

function buildImpactText(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
  hasVerifiedEvidence?: boolean,
): string {
  const parts = [
    `Working case status is ${statusLabel(c.status)}.`,
    hasVerifiedEvidence
      ? "Preserved evidence exists; operational impact is not quantified beyond the case summary."
      : "No verified evidence inventory; impact remains unconfirmed beyond the case summary.",
  ];
  if (scenario?.headline) {
    parts.push(`Scenario headline (training): ${scenario.headline}`);
  }
  return parts.join(" ");
}

function buildEvidenceRows(
  c: InvestigationCase,
  hasVerifiedEvidence: boolean,
): { ref: string; type: string; where: string; preservation: string }[] {
  if (!hasVerifiedEvidence) {
    return [
      {
        ref: "—",
        type: "None exported",
        where: "Evidence inventory empty",
        preservation:
          "Use Hash & preserve export before treating any lead as verified evidence",
      },
      {
        ref: "LEADS",
        type: "Cited event IDs",
        where: c.citedEventIds.length
          ? c.citedEventIds.join(", ")
          : "None recorded",
        preservation: "Lab event-store references only — not production exports",
      },
    ];
  }
  return c.evidence.map((e) => ({
    ref: e.id,
    type: e.kind,
    where: `${e.label} · events: ${e.eventIds.join(", ") || "—"} · SHA-256 ${e.sha256.slice(0, 16)}…`,
    preservation: `Captured ${fmtTs(e.capturedAt)} by ${e.capturedBy}`,
  }));
}

function buildNotificationRows(
  c: InvestigationCase,
): { when: string; who: string; reason: string; action: string }[] {
  const rows = [
    {
      when: fmtTs(c.openedAt),
      who: c.assignee,
      reason: "Case assignment",
      action: `Case ${c.id} opened on lab case record`,
    },
  ];
  for (const x of c.custody.filter((e) => e.action === "exported" || e.action === "created")) {
    rows.push({
      when: fmtTs(x.ts),
      who: x.actor,
      reason: `Custody: ${x.action}`,
      action: x.note + (x.evidenceId ? ` (${x.evidenceId})` : ""),
    });
  }
  rows.push({
    when: fmtTs(c.updatedAt),
    who: c.assignee,
    reason: "Record update",
    action: `Status on file: ${statusLabel(c.status)}. External reporting not assumed.`,
  });
  return rows;
}

function buildUnknowns(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
  hasVerifiedEvidence?: boolean,
): { q: string; owner: string; status: string }[] {
  const owner = c.assignee;
  const rows = [
    {
      q: "Are detection-derived indicators corroborated by exported source records?",
      owner,
      status: hasVerifiedEvidence
        ? "Partially addressed — some evidence preserved; continue correlation"
        : "Open — no verified evidence inventory",
    },
    {
      q: "Is any subject association supported by policy context (schedule, tickets, approvals)?",
      owner,
      status: "Open — not established in the lab case object",
    },
    {
      q: "What is the appropriate disposition after validation (benign, refer, other)?",
      owner,
      status: `Working status on file: ${statusLabel(c.status)}`,
    },
  ];
  if (scenario?.id === "borrowed-badge") {
    rows.unshift({
      q: "Can badge-in events be reconciled with concurrent VPN geography for the same identity?",
      owner,
      status: "Open until badge and VPN exports are preserved and compared",
    });
  }
  if (scenario?.id === "legitimate-night") {
    rows.unshift({
      q: "Does a published inventory / overnight work order explain off-hours activity?",
      owner,
      status: "Priority check before treating indicators as hostile",
    });
  }
  return rows;
}

function buildFollowUps(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): { action: string; owner: string; status: string }[] {
  const owner = c.assignee;
  const actions = buildInvestigationActions(c, scenario);
  return actions.slice(0, 8).map((action) => ({
    action,
    owner,
    status: "Recommended — complete before closure if still open",
  }));
}

function buildInvestigationActions(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): string[] {
  const actions = [
    "Export and hash POS transaction extracts for the cited registers and time windows; retain under chain of custody.",
    "Pull badge and door/cash-room access logs for the listed stores and subject badge IDs; correlate only after export.",
    "Obtain VPN and system authentication logs for subject accounts; confirm source network labels independently of the lab UI.",
    "If camera offline indicators are in scope, request DVR/NVR health and recording continuity reports for the overlapping window.",
  ];

  if (scenario?.id === "borrowed-badge" || c.id === "borrowed-badge") {
    actions.unshift(
      "Priority: reconcile physical badge-in events against concurrent VPN source geography for the same employee ID (impossible-presence lead).",
      "Priority: review after-hours POS backend administrator authentications and whether they align with change tickets.",
    );
  }
  if (scenario?.id === "quiet-refunds" || c.id === "quiet-refunds") {
    actions.unshift(
      "Priority: sample no-receipt refunds by cashier and card last-four; compare to peer baseline for the same store/shift.",
    );
  }
  if (scenario?.id === "dark-window" || c.id === "dark-window") {
    actions.unshift(
      "Priority: validate camera offline interval against void spike and cash-room open events on the same store clock.",
    );
  }
  if (scenario?.id === "legitimate-night" || c.id === "legitimate-night") {
    actions.unshift(
      "Priority: confirm published inventory / overnight work order before treating off-hours access or voids as hostile indicators.",
    );
  }

  for (const r of c.recommendations) {
    if (!actions.includes(r)) actions.push(r);
  }
  return actions;
}

function buildHypotheses(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): string[] {
  const base = [
    "Detection hits may reflect true anomalies, mis-tuned thresholds, or incomplete context (e.g., approved inventory).",
    "Subject employee IDs on the case are associations for investigation scoping, not attributions of intent.",
  ];
  if (scenario?.id === "borrowed-badge" || c.id === "borrowed-badge") {
    return [
      "Hypothesis: Badge use at a store may be inconsistent with a concurrent remote VPN session for the same identity (requires log export).",
      "Hypothesis: After-hours POS administrative login may be unauthorized or undocumented (requires auth + change-management review).",
      ...base,
    ];
  }
  if (scenario?.id === "quiet-refunds" || c.id === "quiet-refunds") {
    return [
      "Hypothesis: Repeated no-receipt refunds to recurring card last-fours may indicate policy abuse or fraud (requires POS export and policy context).",
      ...base,
    ];
  }
  if (scenario?.id === "dark-window" || c.id === "dark-window") {
    return [
      "Hypothesis: Temporal overlap of camera outage, void spike, and cash-room access may indicate concealment opportunity (requires multi-source validation).",
      ...base,
    ];
  }
  if (scenario?.id === "legitimate-night" || c.id === "legitimate-night") {
    return [
      "Hypothesis (benign): Off-hours access and voids are explained by scheduled inventory; case should close as benign if work orders corroborate.",
      ...base,
    ];
  }
  return [
    "Hypothesis: Reported indicators warrant validation against source systems before any referral.",
    ...base,
  ];
}
