import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SeverityBadge } from "@/components/siem/severity-badge";
import { RelatedCasesPanel } from "@/components/related-cases";
import { CONVERGED_SCENARIOS } from "@/lib/converged/scenarios";
import { useCases } from "@/lib/converged/cases";
import { makeEvidence, INDICATOR_DISCLAIMER } from "@/lib/converged/evidence";
import {
  buildEvidencePackage,
  downloadJsonFile,
  downloadStoredEvidenceMeta,
  evidencePackageFilename,
  packageToPayload,
} from "@/lib/converged/package-export";
import {
  EMPLOYEES,
  SEED_BADGE,
  SEED_CAMERA,
  SEED_LOGICAL,
  SEED_POS,
  STORES,
} from "@/lib/converged/seed-data";
import type { CaseStatus } from "@/lib/converged/types";
import { downloadInvestigationDocx } from "@/lib/report/investigation-report";
import { formatTsPT } from "@/lib/time";
import { toast } from "sonner";

export const Route = createFileRoute("/converged/$id")({
  component: CaseDetail,
});

const WORKFLOW: CaseStatus[] = ["open", "triage", "investigate", "refer", "closed_benign", "closed_other"];

function CaseDetail() {
  const { id } = Route.useParams();
  const cases = useCases((s) => s.cases);
  const setStatus = useCases((s) => s.setStatus);
  const addEvidence = useCases((s) => s.addEvidence);
  const c = cases.find((x) => x.id === id);
  const scenario = CONVERGED_SCENARIOS.find((s) => s.id === id);
  const [busy, setBusy] = useState(false);

  const timeline = useMemo(() => {
    if (!c) return [];
    const rows: { ts: string; channel: string; label: string; id: string }[] = [];
    for (const p of SEED_POS) {
      if (!c.citedEventIds.includes(p.id) && !scenario?.primaryEmployeeIds.includes(p.employeeId)) continue;
      rows.push({
        ts: p.ts,
        channel: "POS",
        label: `${p.type} $${p.amount} R${p.registerId.replace("R", "")} emp=${p.employeeId}${p.hasReceipt === false ? " no-receipt" : ""}`,
        id: p.id,
      });
    }
    for (const b of SEED_BADGE) {
      if (!c.citedEventIds.includes(b.id) && !scenario?.primaryEmployeeIds.includes(b.employeeId)) continue;
      rows.push({
        ts: b.ts,
        channel: "BADGE",
        label: `${b.type} ${b.zone} ${b.badgeId}`,
        id: b.id,
      });
    }
    for (const cam of SEED_CAMERA) {
      if (!c.citedEventIds.includes(cam.id) && !c.storeIds.includes(cam.storeId)) continue;
      rows.push({
        ts: cam.ts,
        channel: "CAMERA",
        label: `${cam.cameraId} ${cam.status}`,
        id: cam.id,
      });
    }
    for (const l of SEED_LOGICAL) {
      if (!c.citedEventIds.includes(l.id) && !scenario?.primaryEmployeeIds.includes(l.employeeId)) continue;
      rows.push({
        ts: l.ts,
        channel: "LOGICAL",
        label: `${l.type} ${l.sourceLabel}${l.host ? ` @ ${l.host}` : ""}`,
        id: l.id,
      });
    }
    return rows.sort((a, b) => a.ts.localeCompare(b.ts));
  }, [c, scenario]);

  if (!c || !scenario) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-muted-foreground">Case not found.</p>
        <Link to="/converged" className="mt-3 inline-block text-sm text-primary hover:underline">
          Back to converged cases
        </Link>
      </div>
    );
  }

  async function onPreserveAndDownload() {
    setBusy(true);
    try {
      const pkg = buildEvidencePackage(c!, timeline);
      const { json, sha256 } = await packageToPayload(pkg);
      const item = await makeEvidence({
        label: `Evidence package ${c!.id}`,
        kind: "export",
        payload: json,
        capturedBy: "lab.analyst",
        eventIds: c!.citedEventIds,
      });
      addEvidence(c!.id, item, "lab.analyst");
      downloadJsonFile(evidencePackageFilename(c!.id, pkg.exportedAt), json);
      toast.success("Package downloaded", {
        description: `SHA-256 ${sha256.slice(0, 16)}… · custody entry recorded`,
      });
    } finally {
      setBusy(false);
    }
  }

  function downloadReport() {
    downloadInvestigationDocx(c!, scenario);
  }

  const subjects = EMPLOYEES.filter((e) => c.subjectEmployeeIds.includes(e.id));

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <div className="text-[12px] text-muted-foreground">
        <Link to="/converged" className="hover:text-foreground">
          Converged
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-foreground">{c.title}</span>
      </div>

      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-subtle">{scenario.code}</span>
            <SeverityBadge severity={scenario.severity} />
            <Badge variant="medium">{c.status.replace("_", " ")}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-medium tracking-tight">{c.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{c.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={busy} onClick={onPreserveAndDownload}>
            Download evidence package
          </Button>
          <Button variant="secondary" onClick={downloadReport}>
            Download report (Word)
          </Button>
        </div>
      </header>

      <p className="rounded-sm border border-border bg-card px-3 py-2 text-[12px] text-muted-foreground">
        {INDICATOR_DISCLAIMER}
      </p>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Timeline (unexported leads)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-[12px] text-muted-foreground">
              Lab event associations for investigation scoping. Not verified evidence until a hashed package is
              downloaded. Times in Pacific.
            </p>
            <ul className="flex flex-col gap-2">
              {timeline.map((row) => (
                <li
                  key={row.id}
                  className="grid grid-cols-[11rem_4.5rem_1fr] gap-2 border-b border-border/50 py-1.5 font-mono text-[11px] last:border-0 md:grid-cols-[13rem_5rem_1fr]"
                >
                  <span className="text-subtle">{formatTsPT(row.ts)}</span>
                  <span className="text-muted-foreground">{row.channel}</span>
                  <span className="text-foreground">{row.label}</span>
                </li>
              ))}
              {timeline.length === 0 ? (
                <li className="text-sm text-muted-foreground">No seed events linked to this case.</li>
              ) : null}
            </ul>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Workflow</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {WORKFLOW.map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={c.status === st ? "default" : "secondary"}
                  className="justify-start"
                  onClick={() => {
                    setStatus(c.id, st);
                    toast.message(`Status → ${st}`);
                  }}
                >
                  {st.replace("_", " ")}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium">Subjects</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {subjects.map((e) => (
                <div key={e.id}>
                  <p className="font-medium">{e.name}</p>
                  <p className="font-mono text-[11px] text-subtle">
                    {e.id} · {e.role} · {e.badgeId} · {STORES.find((s) => s.id === e.homeStore)?.city}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <RelatedCasesPanel module="lp" id={c.id} />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Reported indicators (leads)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-2 text-[12px] text-muted-foreground">
              Detection outputs and case associations — not verified evidence until exports are hashed.
            </p>
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              {c.findings.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-subtle">Illustrative confidence: {Math.round(c.confidence * 100)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Recommendations</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">
              {c.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Verified evidence</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {c.evidence.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No verified evidence. Use “Download evidence package” to hash timeline leads and save a JSON package.
              </p>
            ) : (
              c.evidence.map((e) => (
                <div key={e.id} className="rounded-sm border border-border px-2 py-2 font-mono text-[11px]">
                  <p className="text-foreground">{e.label}</p>
                  <p className="break-all text-subtle">SHA-256 {e.sha256}</p>
                  <p className="text-subtle">
                    {formatTsPT(e.capturedAt)} · {e.capturedBy} · {e.eventIds.length} events
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mt-1 h-8 px-2 text-[11px]"
                    onClick={() => downloadStoredEvidenceMeta(e, c.id)}
                  >
                    Download item metadata
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Chain of custody</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1.5 font-mono text-[11px]">
              {c.custody.map((x, i) => (
                <li key={i} className="border-b border-border/40 pb-1 text-muted-foreground last:border-0">
                  <span className="text-subtle">{formatTsPT(x.ts)}</span> · {x.actor} · {x.action}
                  <br />
                  <span className="text-foreground">{x.note}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Scenario narrative (training context)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-2 text-[12px] text-muted-foreground">
            Designed lab storyline only — not a substitute for verified evidence or investigative conclusions.
          </p>
          <ol className="list-decimal space-y-2 pl-4 text-sm text-muted-foreground">
            {scenario.story.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p className="mt-3 text-[12px] text-subtle">{scenario.frameworks.join(" · ")}</p>
        </CardContent>
      </Card>
    </div>
  );
}
