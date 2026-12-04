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
 * Distinguishes scenario narrative, reported indicators, and verified evidence.
 * Does not invent evidence or conclusions beyond the case record.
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

  const paragraphs: DocParagraph[] = [
    {
      type: "body",
      text: "CLASSIFICATION: Internal — Training / Lab Use Only",
      muted: true,
    },
    {
      type: "body",
      text: `Document type: Security investigation report (preliminary) · Generated: ${formatTsPT(new Date().toISOString())}`,
      muted: true,
    },
    { type: "spacer" },

    { type: "heading", level: 2, text: "1. Executive summary" },
    {
      type: "body",
      text:
        `This report documents the current state of case ${c.id} (${c.title}). ` +
        `Status is ${statusLabel(c.status)}. Illustrative confidence is ${Math.round(c.confidence * 100)}%. ` +
        (hasVerifiedEvidence
          ? `${c.evidence.length} evidence item(s) have been preserved under chain of custody.`
          : "No evidence packages have been exported or hashed at the time of this report. Content below is limited to case metadata, detection-derived indicators, and scenario context — not verified forensic findings."),
    },
    {
      type: "body",
      text: c.summary,
    },
    { type: "spacer" },

    { type: "heading", level: 2, text: "2. Case overview" },
    { type: "bullet", text: `Case ID: ${c.id}` },
    { type: "bullet", text: `Title: ${c.title}` },
    { type: "bullet", text: `Status: ${statusLabel(c.status)}` },
    { type: "bullet", text: `Assignee: ${c.assignee}` },
    { type: "bullet", text: `Case opened (record): ${fmtTs(c.openedAt)}` },
    { type: "bullet", text: `Last updated (record): ${fmtTs(c.updatedAt)}` },
    { type: "bullet", text: `Store scope: ${c.storeIds.join(", ") || "—"}` },
    {
      type: "bullet",
      text: `Subject employee IDs (case association only): ${c.subjectEmployeeIds.join(", ") || "—"}`,
    },
    {
      type: "bullet",
      text: `Cited event IDs (from detection hits; not independently verified exports): ${c.citedEventIds.length ? c.citedEventIds.join(", ") : "None recorded"}`,
    },
    { type: "spacer" },

    {
      type: "heading",
      level: 2,
      text: "3. Reported indicators (investigative leads)",
    },
    {
      type: "body",
      text:
        "The following items are detection outputs or case associations. They are investigative leads. " +
        "They are not verified facts until corresponding source records are exported, hashed, and reviewed.",
      muted: true,
    },
    ...(c.findings.length
      ? c.findings.map(
          (f): DocParagraph => ({
            type: "bullet",
            text: f.replace(/^Indicator:\s*/i, "Lead: ").replace(/^Lead:\s*/i, "Lead: "),
          }),
        )
      : [{ type: "body", text: "No detection-derived indicators are attached to this case.", muted: true }]),
    { type: "spacer" },

    { type: "heading", level: 2, text: "4. Preliminary assessment" },
    {
      type: "body",
      text:
        "Assessment at this stage is provisional. Hypotheses should be tested against badge, VPN/system login, camera, and POS source systems before any referral language is finalized.",
    },
    {
      type: "bullet",
      text: hasVerifiedEvidence
        ? "Some case material has been preserved; continue correlation against original systems of record."
        : "No verified evidence inventory exists yet. Do not treat timeline rows or subject associations as established misconduct.",
    },
    {
      type: "bullet",
      text: `Working disposition guidance on file: ${statusLabel(c.status)}.`,
    },
    { type: "spacer" },

    { type: "heading", level: 2, text: "5. Verified evidence" },
    ...(hasVerifiedEvidence
      ? ([
          {
            type: "body" as const,
            text: "Items below were exported in-lab and recorded with SHA-256 digests.",
          },
          ...c.evidence.map(
            (e): DocParagraph => ({
              type: "bullet",
              text: `${e.id} | ${e.label} | kind=${e.kind} | SHA-256 ${e.sha256} | captured ${fmtTs(e.capturedAt)} by ${e.capturedBy} | linked events: ${e.eventIds.join(", ") || "—"}`,
            }),
          ),
        ] as DocParagraph[])
      : ([
          {
            type: "body" as const,
            text:
              "None. The case record reports zero exported evidence items. Any badge, VPN, camera, or POS details discussed elsewhere in the lab UI remain unexported leads until an analyst uses “Hash & preserve export” (or an equivalent control) and the resulting artifact appears in this inventory.",
          },
        ] as DocParagraph[])),
    { type: "spacer" },

    { type: "heading", level: 2, text: "6. Evidence inventory" },
    ...(hasVerifiedEvidence
      ? ([
          {
            type: "body" as const,
            text: "ID | Label | Kind | SHA-256 | Captured at | Captured by | Event IDs",
            bold: true,
          },
          ...c.evidence.map(
            (e): DocParagraph => ({
              type: "body",
              text: `${e.id} | ${e.label} | ${e.kind} | ${e.sha256} | ${fmtTs(e.capturedAt)} | ${e.capturedBy} | ${e.eventIds.join("; ") || "—"}`,
            }),
          ),
        ] as DocParagraph[])
      : ([
          {
            type: "body" as const,
            text: "Inventory empty — no rows.",
            muted: true,
          },
        ] as DocParagraph[])),
    { type: "spacer" },

    { type: "heading", level: 2, text: "7. Chain of custody" },
    {
      type: "body",
      text: "Timestamp (PT) | Actor | Action | Note | Evidence ID",
      bold: true,
    },
    ...(c.custody.length
      ? c.custody.map(
          (x): DocParagraph => ({
            type: "body",
            text: `${fmtTs(x.ts)} | ${x.actor} | ${x.action} | ${x.note}${x.evidenceId ? ` | ${x.evidenceId}` : " | —"}`,
          }),
        )
      : [{ type: "body", text: "No custody entries recorded.", muted: true }]),
    { type: "spacer" },

    {
      type: "heading",
      level: 2,
      text: "8. Recommended investigative actions",
    },
    {
      type: "body",
      text: "Actions are process steps to validate or refute leads. They are not findings of policy violation.",
      muted: true,
    },
    ...buildInvestigationActions(c, scenario).map(
      (t): DocParagraph => ({ type: "bullet", text: t }),
    ),
    { type: "spacer" },

    {
      type: "heading",
      level: 2,
      text: "9. Investigative hypotheses vs established findings",
    },
    {
      type: "heading",
      level: 3,
      text: "Hypotheses (unproven)",
    },
    ...buildHypotheses(c, scenario).map((t): DocParagraph => ({ type: "bullet", text: t })),
    {
      type: "heading",
      level: 3,
      text: "Established findings (supported by verified evidence only)",
    },
    ...(hasVerifiedEvidence
      ? ([
          {
            type: "bullet" as const,
            text: `Evidence custody exists for ${c.evidence.length} artifact(s); digests and capture metadata are listed in sections 5–7.`,
          },
          {
            type: "bullet" as const,
            text: "No determination of employee misconduct, policy violation, or criminal conduct is established by this lab report.",
          },
        ] as DocParagraph[])
      : ([
          {
            type: "bullet" as const,
            text: "None. With an empty evidence inventory, this report records no established factual findings beyond case metadata (identifiers, status, assignee, and timestamps on the case object).",
          },
        ] as DocParagraph[])),
    { type: "spacer" },

    { type: "heading", level: 2, text: "10. Data integrity notices" },
    ...(timestampMismatch
      ? ([
          {
            type: "body" as const,
            text:
              `Timestamp discrepancy: case openedAt is ${fmtTs(timestampMismatch.openedAt)}, while the earliest custody “created” entry is ${fmtTs(timestampMismatch.custodyCreatedAt)}. ` +
              "These values were not silently reconciled. Treat both as lab-system timestamps requiring analyst review before any formal timeline is published.",
          },
        ] as DocParagraph[])
      : ([
          {
            type: "body" as const,
            text: "No openedAt vs custody-created date mismatch was detected in the case record at generation time.",
            muted: true,
          },
        ] as DocParagraph[])),
    {
      type: "body",
      text:
        "Detection thresholds and peer baselines in this lab are illustrative. Cited event IDs refer to the lab event store; they are not certificates of authenticity from production SIEM or POS systems.",
      muted: true,
    },
    { type: "spacer" },

    ...(scenario
      ? ([
          {
            type: "heading" as const,
            level: 2 as const,
            text: "11. Scenario narrative (training context only)",
          },
          {
            type: "body" as const,
            text:
              "The following narrative describes the designed training scenario. It is not a substitute for verified evidence and must not be quoted as an investigative conclusion.",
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

    { type: "heading", level: 2, text: "12. Case-file recommendations on record" },
    ...c.recommendations.map((r): DocParagraph => ({ type: "bullet", text: r })),
    { type: "spacer" },

    { type: "heading", level: 2, text: "13. Limitations and disclaimer" },
    ...c.limitations.map((l): DocParagraph => ({ type: "bullet", text: l })),
    {
      type: "body",
      text: INDICATOR_DISCLAIMER,
    },
    {
      type: "body",
      text:
        "SYNTHETIC / LAB DATA DISCLAIMER: Meridian Capital, employee names, stores, badges, POS rows, VPN labels, and detection outcomes in Blackridge are fabricated for security training. Do not use this document as a production investigation work product or as evidence of real-world misconduct.",
      muted: true,
    },
  ];

  const blob = buildDocx({
    title: `Investigation report — ${c.title}`,
    company: "Meridian Capital",
    subtitle: scenario
      ? `${scenario.code} · Case ${c.id} · ${statusLabel(c.status)}`
      : `Case ${c.id} · ${statusLabel(c.status)}`,
    paragraphs,
  });
  downloadBlob(blob, `case-${c.id}-investigation-report.docx`);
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
