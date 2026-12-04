import type { InvestigationCase } from "@/lib/converged/types";
import type { ConvergedScenario } from "@/lib/converged/types";
import { INDICATOR_DISCLAIMER } from "@/lib/converged/evidence";
import { buildDocx, downloadBlob, type DocParagraph } from "./docx-builder";

export function downloadInvestigationDocx(
  c: InvestigationCase,
  scenario?: ConvergedScenario,
) {
  const paragraphs: DocParagraph[] = [
    {
      type: "body",
      text: `Case ID: ${c.id}    Status: ${c.status.replace("_", " ")}    Confidence: ${Math.round(c.confidence * 100)}%`,
      muted: true,
    },
    {
      type: "body",
      text: `Stores: ${c.storeIds.join(", ")}    Opened: ${c.openedAt.slice(0, 10)}    Assignee: ${c.assignee}`,
      muted: true,
    },
    { type: "spacer" },
    { type: "heading", level: 2, text: "Summary" },
    { type: "body", text: c.summary },
    { type: "spacer" },
    { type: "heading", level: 2, text: "Findings (indicators only)" },
    ...c.findings.map((f): DocParagraph => ({ type: "bullet", text: f })),
    { type: "spacer" },
    { type: "heading", level: 2, text: "Recommendations" },
    ...c.recommendations.map((r): DocParagraph => ({ type: "bullet", text: r })),
    { type: "spacer" },
    { type: "heading", level: 2, text: "Limitations" },
    ...c.limitations.map((l): DocParagraph => ({ type: "bullet", text: l })),
    { type: "spacer" },
    { type: "heading", level: 2, text: "Evidence" },
    ...(c.evidence.length
      ? c.evidence.map(
          (e): DocParagraph => ({
            type: "bullet",
            text: `${e.label} — SHA-256 ${e.sha256} — ${e.capturedAt} — ${e.capturedBy}`,
          }),
        )
      : [{ type: "body", text: "No evidence items exported yet.", muted: true }]),
    { type: "spacer" },
    { type: "heading", level: 2, text: "Chain of custody" },
    ...c.custody.map(
      (x): DocParagraph => ({
        type: "bullet",
        text: `${x.ts} — ${x.actor} — ${x.action} — ${x.note}`,
      }),
    ),
  ];

  if (scenario) {
    paragraphs.push(
      { type: "spacer" },
      { type: "heading", level: 2, text: "Scenario narrative" },
      ...scenario.story.map((s): DocParagraph => ({ type: "bullet", text: s })),
      {
        type: "body",
        text: scenario.frameworks.join(" · "),
        muted: true,
      },
    );
  }

  paragraphs.push(
    { type: "spacer" },
    { type: "body", text: INDICATOR_DISCLAIMER, muted: true },
  );

  const blob = buildDocx({
    title: c.title,
    company: "Meridian Capital",
    subtitle: scenario ? `${scenario.code} · ${scenario.headline}` : c.summary,
    paragraphs,
  });
  downloadBlob(blob, `case-${c.id}-report.docx`);
}
