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
 * Format aligned to the professional lab template:
 * purpose + evidence limitation → report/incident details → chronology with basis →
 * people → impact → evidence references → notifications → unknowns →
 * owned follow-ups → hypotheses/findings/lessons → integrity → closure.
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
  const caseCode = scenario?.code ?? c.id;
  const caseTitle = scenario?.name ?? c.title;
  const classification = mapSeverityClassification(scenario);

  const paragraphs: DocParagraph[] = [
    {
      type: "body",
      text: "SECURITY INCIDENT INVESTIGATION REPORT",
      bold: true,
    },
    {
      type: "body",
      text: `${caseTitle.toUpperCase()} | ${caseCode}`,
      bold: true,
    },
    { type: "spacer" },

    {
      type: "body",
      text: "REPORT PURPOSE:",
      bold: true,
    },
    {
      type: "body",
      text: buildReportPurpose(c, scenario),
    },
    { type: "spacer" },

    {
      type: "body",
      text: "IMPORTANT EVIDENCE LIMITATION:",
      bold: true,
    },
    {
      type: "body",
      text: hasVerifiedEvidence
        ? `${c.evidence.length} evidence item(s) appear in the inventory with lab custody metadata. Timeline entries and unexported event identifiers remain leads until matched to those preserved packages. Working case status (${statusLabel(c.status)}) is not, by itself, a substitute for source-system corroboration.`
        : `The evidence inventory is empty. Timeline entries and event identifiers are leads from the lab case record, not independently verified source evidence. The recorded “${statusLabel(c.status)}” status is a working case disposition and is not supported by preserved evidence in this report.`,
    },
    { type: "spacer" },

    // 1
    { type: "heading", level: 2, text: "1. REPORT DETAILS" },
    fieldHeader(),
    field("Organisation / site", "Meridian Capital — synthetic Blackridge SIEM Lab environment"),
    field("Incident / case reference", `${caseCode} / ${c.id}`),
    field("Report status", mapReportStatus(c.status)),
    field("Report generated", reportGenerated),
    field("Assignee / reporter on record", c.assignee),
    field("Incident classification / severity", classification),
    field("Classification", "Internal — Training / Lab Use Only"),
    { type: "spacer" },

    // 2
    { type: "heading", level: 2, text: "2. INCIDENT DETAILS" },
    fieldHeader(),
    field(
      "Incident date and time",
      `${fmtTs(c.openedAt)} — case record opened; scenario activity times are not invented when unspecified`,
    ),
    field("Location / store scope", c.storeIds.join(", ") || "Not recorded"),
    field("Incident type", `${caseTitle}${scenario ? ` — ${scenario.headline}` : ""}`),
    field(
      "People / subjects associated",
      c.subjectEmployeeIds.length
        ? `${c.subjectEmployeeIds.join(", ")} — case associations for investigation scoping only; not attribution of intent`
        : "None recorded",
    ),
    field("Short summary", c.summary),
    { type: "spacer" },

    // 3
    { type: "heading", level: 2, text: "3. FACTUAL CHRONOLOGY" },
    {
      type: "body",
      text: "Chronology reflects only the timestamps and descriptions recorded in the source case. Scenario-window events are not assigned invented times.",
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

    // 4
    { type: "heading", level: 2, text: "4. PEOPLE INVOLVED" },
    {
      type: "body",
      text: "Subject identifiers are recorded only as case associations. They do not establish involvement in wrongdoing.",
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

    // 5
    { type: "heading", level: 2, text: "5. IMPACT AND IMMEDIATE RESPONSE" },
    fieldHeader(),
    field("Immediate impact / consequences", buildImpactText(c, hasVerifiedEvidence)),
    field("Immediate actions recorded", buildImmediateActions(c, hasVerifiedEvidence)),
    field("Current position", buildCurrentPosition(hasVerifiedEvidence)),
    { type: "spacer" },

    // 6
    { type: "heading", level: 2, text: "6. EVIDENCE AND REFERENCES" },
    {
      type: "body",
      text: "Controlled source material should remain in its authorised system. Do not treat case UI entries or event IDs as verified evidence exports.",
      muted: true,
    },
    {
      type: "body",
      text: "Reference | Type | Where held / detail | Preservation / status",
      bold: true,
    },
    ...buildEvidenceRows(c, hasVerifiedEvidence).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.ref} | ${row.type} | ${row.where} | ${row.preservation}`,
      }),
    ),
    { type: "spacer" },

    // 7
    { type: "heading", level: 2, text: "7. NOTIFICATIONS AND ESCALATION" },
    {
      type: "body",
      text: "The source report records internal case activity. It does not establish that any external notification was required or made.",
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

    // 8
    { type: "heading", level: 2, text: "8. OUTSTANDING QUESTIONS / UNKNOWNS" },
    {
      type: "body",
      text: `The following items remain open or require corroboration. The recorded “${statusLabel(c.status)}” disposition should not be interpreted as proof that these checks were completed.`,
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

    // 9
    { type: "heading", level: 2, text: "9. FOLLOW-UP ACTIONS" },
    {
      type: "body",
      text: "Actions below are recommendations present in the source case. No completion evidence is recorded in the report unless an export or custody row documents it.",
      muted: true,
    },
    {
      type: "body",
      text: "Action | Owner | Status / required outcome",
      bold: true,
    },
    ...buildFollowUps(c, scenario).map(
      (row): DocParagraph => ({
        type: "body",
        text: `${row.action} | ${row.owner} | ${row.status}`,
      }),
    ),
    { type: "spacer" },

    // 10
    { type: "heading", level: 2, text: "10. REVIEW, LESSONS AND RECOMMENDATIONS" },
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
      text: "Established findings",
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
            type: "body" as const,
            text: "None established from preserved evidence. The evidence inventory is empty; the report therefore records no independently verified findings beyond case metadata.",
          },
        ] as DocParagraph[])),
    {
      type: "body",
      text: "Lessons to retain",
      bold: true,
    },
    {
      type: "bullet",
      text: "Separate verified observations, system-generated leads, scenario narrative, and unknowns.",
    },
    {
      type: "bullet",
      text: "Preserve and hash source exports before relying on them as evidence.",
    },
    {
      type: "bullet",
      text: "Validate business context—especially schedules, approvals, and work orders—before classifying activity as suspicious.",
    },
    {
      type: "bullet",
      text: "A benign working disposition should be accompanied by documented corroboration and a clear rationale.",
    },
    {
      type: "body",
      text: "Recommendations",
      bold: true,
    },
    ...(c.recommendations.length
      ? c.recommendations.map(
          (r): DocParagraph => ({ type: "bullet", text: r }),
        )
      : [
          {
            type: "bullet",
            text: "Validate operational context, then correlate exported POS, badge, authentication, and relevant video-system records before final disposition language.",
          },
          {
            type: "bullet",
            text: "Retain event identifiers as leads only unless and until the underlying records are exported and validated.",
          },
        ]),
    { type: "spacer" },

    // 11
    { type: "heading", level: 2, text: "11. DATA INTEGRITY AND SCENARIO CONTEXT" },
    fieldHeader(),
    field(
      "Case record integrity",
      timestampMismatch
        ? `Timestamp discrepancy: case openedAt is ${fmtTs(timestampMismatch.openedAt)}, while the earliest custody “created” entry is ${fmtTs(timestampMismatch.custodyCreatedAt)}. Values were not silently reconciled.`
        : "No openedAt versus custody-created date mismatch was detected at generation time.",
    ),
    field(
      "Detection thresholds",
      "Illustrative lab values only; not production-calibrated thresholds.",
    ),
    field(
      "Event references",
      "Cited event IDs refer to the Blackridge lab event store, not production SIEM or POS exports or certificates of authenticity.",
    ),
    ...(scenario
      ? ([
          field(
            "Scenario narrative",
            `Training context: ${scenario.story.join(" ")}`,
          ),
          field(
            "Framework mapping",
            `Illustrative mapping: ${scenario.frameworks.join("; ")}. Contextual only — not evidence of a formal incident-response action.`,
          ),
        ] as DocParagraph[])
      : []),
    { type: "spacer" },

    // 12
    { type: "heading", level: 2, text: "12. REVIEW AND CLOSURE" },
    fieldHeader(),
    field(
      "Working disposition on file",
      `${statusLabel(c.status)} — as recorded in the case record`,
    ),
    field(
      "Further action required?",
      c.status === "closed_benign" || c.status === "closed_other"
        ? "[ ] Yes  [X] No — working status on case record; evidence validation may remain undocumented"
        : "[X] Yes  [ ] No — case remains open / in progress on case record",
    ),
    field("Closure comments", buildClosureComments(c, hasVerifiedEvidence)),
    field("Reviewed by", "Not specified in the case record"),
    field("Date reviewed", "Not specified in the case record"),
    field("Closed by", "Not specified in the case record"),
    { type: "spacer" },

    // 13
    { type: "heading", level: 2, text: "13. LIMITATIONS AND HANDLING NOTICE" },
    ...c.limitations.map((l): DocParagraph => ({ type: "bullet", text: l })),
    { type: "body", text: INDICATOR_DISCLAIMER },
    {
      type: "body",
      text:
        "SYNTHETIC / LAB DATA DISCLAIMER: Meridian Capital, employee identifiers, store references, event IDs, POS activity, VPN labels, and detection outcomes in Blackridge are fabricated for security training. Do not use this document as a production investigation work product or as evidence of real-world misconduct.",
      muted: true,
    },
  ];

  const blob = buildDocx({
    title: `Security incident investigation report — ${caseTitle}`,
    company: "Meridian Capital",
    subtitle: `${caseCode} · Case ${c.id} · ${statusLabel(c.status)}`,
    paragraphs,
  });
  downloadBlob(blob, `case-${c.id}-investigation-report.docx`);
}

function fieldHeader(): DocParagraph {
  return { type: "body", text: "Field | Record", bold: true };
}

function field(label: string, value: string): DocParagraph {
  return { type: "body", text: `${label} | ${value}` };
}

function buildReportPurpose(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): string {
  if (scenario) {
    return (
      `This report documents a Blackridge SIEM Lab training case (${scenario.code}) ` +
      `involving ${scenario.headline.toLowerCase()}. ` +
      `Working case status on the lab record: ${statusLabel(c.status)}.`
    );
  }
  return (
    `This report documents Blackridge SIEM Lab training case ${c.id} (${c.title}). ` +
    `Working case status on the lab record: ${statusLabel(c.status)}.`
  );
}

function mapReportStatus(status: string): string {
  if (status === "closed_benign")
    return "Final (working) — status on case record: closed benign";
  if (status === "closed_other")
    return "Final (working) — status on case record: closed other";
  if (status === "open" || status === "triage")
    return `Initial (working) — status on case record: ${statusLabel(status)}`;
  return `Updated (working) — status on case record: ${statusLabel(status)}`;
}

function mapSeverityClassification(scenario?: ConvergedScenario): string {
  const sev = scenario?.severity ?? "medium";
  return `${sev.charAt(0).toUpperCase()}${sev.slice(1)} — illustrative lab classification; not a regulatory severity code`;
}

function buildChronology(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): { when: string; what: string; basis: string }[] {
  const rows: { when: string; what: string; basis: string }[] = [
    {
      when: fmtTs(c.openedAt),
      what: `Case ${c.id} opened: “${c.title}.”`,
      basis: "Case record",
    },
  ];

  for (const f of c.findings.slice(0, 8)) {
    rows.push({
      when: fmtTs(c.openedAt),
      what: f.replace(/^Indicator:\s*/i, "Lead recorded: "),
      basis: "Detection / case association — lead; not verified export",
    });
  }

  if (scenario?.story?.length) {
    for (const s of scenario.story) {
      rows.push({
        when: "(Scenario window; time not specified)",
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
    what: `Case record last updated; status recorded as ${statusLabel(c.status)}.`,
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
      involvement: "Case owner identified in the lab case record.",
    },
  ];
  for (const id of c.subjectEmployeeIds) {
    rows.push({
      name: id,
      role: "Subject association",
      involvement:
        "Listed for investigation scoping only; no assertion of misconduct or intent.",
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
  hasVerifiedEvidence: boolean,
): string {
  if (hasVerifiedEvidence) {
    return `The working case status is “${statusLabel(c.status)}.” Preserved evidence exists in the inventory; operational impact is not quantified beyond the case summary and should not be inferred beyond what those packages support.`;
  }
  return `The working case status is “${statusLabel(c.status)}.” The report contains no verified evidence inventory; therefore, operational impact and the underlying activity cannot be independently confirmed from preserved source records.`;
}

function buildImmediateActions(
  c: InvestigationCase,
  hasVerifiedEvidence: boolean,
): string {
  return (
    `The case was opened and assigned to ${c.assignee}. The source record shows status “${statusLabel(c.status)}.” ` +
    (hasVerifiedEvidence
      ? `${c.evidence.length} evidence package(s) are listed under chain of custody.`
      : "No evidence packages had been exported or hashed at the time the report was generated.")
  );
}

function buildCurrentPosition(hasVerifiedEvidence: boolean): string {
  return hasVerifiedEvidence
    ? "Some material is preserved under lab custody. Continue correlation against systems of record before finalizing referral or closure language."
    : "No verified evidence inventory exists. Timeline rows, detection hits, and subject associations remain investigative leads until relevant source records are exported, integrity-checked, and reviewed.";
}

function buildEvidenceRows(
  c: InvestigationCase,
  hasVerifiedEvidence: boolean,
): { ref: string; type: string; where: string; preservation: string }[] {
  if (!hasVerifiedEvidence) {
    return [
      {
        ref: "—",
        type: "Evidence inventory",
        where: "No evidence items exported; inventory is empty.",
        preservation:
          "Export and hash relevant source records before treating any lead as verified evidence.",
      },
      {
        ref: "LEADS",
        type: "Cited event IDs",
        where: c.citedEventIds.length
          ? `${c.citedEventIds.join("; ")}. Lab event-store references only.`
          : "None recorded.",
        preservation:
          "Not production exports; not certificates of authenticity; no hashes or preserved export packages recorded.",
      },
    ];
  }
  return c.evidence.map((e) => ({
    ref: e.id,
    type: e.kind,
    where: `${e.label} · events: ${e.eventIds.join("; ") || "—"} · SHA-256 ${e.sha256.slice(0, 16)}…`,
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
      action: `Case ${c.id} opened on lab case record.`,
    },
  ];
  for (const x of c.custody) {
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
    action: `Status on file: ${statusLabel(c.status)}. External reporting is not assumed.`,
  });
  return rows;
}

function buildUnknowns(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
  hasVerifiedEvidence?: boolean,
): { q: string; owner: string; status: string }[] {
  const owner = c.assignee;
  const rows: { q: string; owner: string; status: string }[] = [];

  if (scenario?.id === "legitimate-night") {
    rows.push({
      q: "Does a published inventory schedule or overnight work order explain the off-hours activity?",
      owner,
      status:
        "Priority validation item before treating the indicators as hostile or confirming the benign explanation.",
    });
  }
  if (scenario?.id === "borrowed-badge") {
    rows.push({
      q: "Can badge-in events be reconciled with concurrent VPN geography for the same identity?",
      owner,
      status: "Open until badge and VPN exports are preserved and compared.",
    });
  }

  rows.push(
    {
      q: "Are detection-derived indicators corroborated by exported source records?",
      owner,
      status: hasVerifiedEvidence
        ? "Partially addressed — some evidence preserved; continue correlation."
        : "Open — no verified evidence inventory.",
    },
    {
      q: "Are subject associations supported by schedules, tickets, approvals, or other policy context?",
      owner,
      status: "Open — not established in the lab case object.",
    },
    {
      q: "What disposition is supported after validation?",
      owner,
      status: `Working status on case record: ${statusLabel(c.status)}; evidentiary basis may be undocumented in the available inventory.`,
    },
  );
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
    status: "Recommended — no completion evidence recorded unless an export/custody row documents it.",
  }));
}

function buildClosureComments(
  c: InvestigationCase,
  hasVerifiedEvidence: boolean,
): string {
  if (hasVerifiedEvidence) {
    return (
      `The case record shows status “${statusLabel(c.status)}.” ` +
      `${c.evidence.length} evidence item(s) are retained under lab custody. ` +
      "Remaining unknowns are listed in section 8. This report is a training work product."
    );
  }
  return (
    `The case record is marked ${statusLabel(c.status)}. ` +
    "However, no evidence items were exported or hashed, and the report does not document full corroboration of the underlying activity from preserved source records. " +
    "Identity, intent, and policy outcomes remain unverified where not established by preserved records. This report is a training work product."
  );
}

function buildInvestigationActions(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
): string[] {
  const actions = [
    "Export and hash POS transaction extracts for the cited registers and relevant time windows; retain under chain of custody.",
    "Export badge and door / cash-room access logs for the listed stores and relevant badge IDs; correlate only after export.",
    "Obtain VPN and system authentication logs for relevant accounts; independently validate source-network labels.",
    "If camera-offline indicators are in scope, obtain DVR/NVR health and recording-continuity reports for the overlapping window.",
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
      "Confirm the published inventory schedule and overnight work order.",
      "After corroboration, determine disposition. If scheduled inventory explains the activity, document the benign basis and tune off-hours detections for inventory nights.",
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
    "Detection hits may reflect genuine anomalies, thresholds that are not sufficiently tuned to scheduled operations, or incomplete contextual data.",
    "Employee identifiers are case-scope associations only and do not establish intent or policy violations.",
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
      "Benign operational explanation: scheduled overnight inventory may account for off-hours access and elevated voids, if supported by an approved schedule or work order.",
      ...base,
    ];
  }
  return [
    "Hypothesis: Reported indicators warrant validation against source systems before any referral.",
    ...base,
  ];
}
