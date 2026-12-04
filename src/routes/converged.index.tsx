import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CONVERGED_SCENARIOS } from "@/lib/converged/scenarios";
import { detectionMetaList } from "@/lib/converged/detections";
import { useCases } from "@/lib/converged/cases";
import { SEED_POS, SEED_BADGE, SEED_CAMERA, SEED_LOGICAL } from "@/lib/converged/seed-data";
import { SeverityBadge } from "@/components/siem/severity-badge";

export const Route = createFileRoute("/converged/")({
  component: ConvergedHome,
});

function statusVariant(status: string) {
  if (status === "closed_benign") return "ok" as const;
  if (status === "refer") return "critical" as const;
  if (status === "investigate") return "medium" as const;
  return "medium" as const;
}

function ConvergedHome() {
  const cases = useCases((s) => s.cases);
  const detections = detectionMetaList();
  const eventCount = SEED_POS.length + SEED_BADGE.length + SEED_CAMERA.length + SEED_LOGICAL.length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header className="flex flex-col gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Meridian Capital · Converged security
        </p>
        <h1 className="text-2xl font-medium tracking-tight md:text-3xl">Loss prevention workspace</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Correlate physical (badge, camera, cash room), transactional (POS), and logical (VPN / POS backend)
          signals. Findings are <span className="text-foreground">indicators</span>, not accusations. Thresholds
          are illustrative lab values only.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Demo events" value={eventCount} hint="compact seed" />
        <Kpi label="Scenarios" value={CONVERGED_SCENARIOS.length} hint="incl. benign FP" />
        <Kpi label="Detections" value={detections.length} hint="as code" />
        <Kpi
          label="Open cases"
          value={cases.filter((c) => c.status !== "closed_benign" && c.status !== "closed_other").length}
          hint={`${cases.length} total`}
        />
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="text-sm font-medium uppercase tracking-[0.14em] text-muted-foreground">Cases</h2>
        </div>
        <ul className="flex flex-col gap-2">
          {cases.map((c) => {
            const scenario = CONVERGED_SCENARIOS.find((s) => s.id === c.id);
            return (
              <li key={c.id}>
                <Link
                  to="/converged/$id"
                  params={{ id: c.id }}
                  className="flex flex-col gap-3 rounded-sm border border-border bg-card p-4 transition-colors hover:border-primary/40 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-subtle">{scenario?.code}</span>
                      {scenario ? <SeverityBadge severity={scenario.severity} /> : null}
                      <Badge variant={statusVariant(c.status)}>{c.status.replace("_", " ")}</Badge>
                    </div>
                    <h2 className="mt-2 text-lg font-medium">{c.title}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{c.summary}</p>
                    <p className="mt-2 font-mono text-[11px] text-subtle">
                      {c.storeIds.join(", ")} · {c.subjectEmployeeIds.length} subjects · confidence{" "}
                      {Math.round(c.confidence * 100)}%
                    </p>
                  </div>
                  <span className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
                    Investigate <ArrowRight className="size-4" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Detection modules</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {detections.map((d) => (
              <div key={d.id} className="border-b border-border/60 pb-2 last:border-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-subtle">{d.id}</span>
                  <SeverityBadge severity={d.severity} />
                </div>
                <p className="mt-1 text-sm">{d.name}</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{d.thresholdSummary}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">How to use this lab</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>1. Open a case and review the timeline across badge, POS, camera, and logical channels.</p>
            <p>2. Export evidence — each item is SHA-256 hashed with a custody entry.</p>
            <p>3. Move status through triage → investigate → refer or close as benign.</p>
            <p>4. Legitimate Night is the deliberate false-positive case; treat it as a tuning test.</p>
            <p className="text-[12px] text-subtle">
              Full multi-week corpora: <code className="text-foreground">npm run generate:converged</code>
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <div className="rounded-sm border border-border bg-card px-3 py-3">
      <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-2xl tabular-nums">{value}</p>
      <p className="text-[11px] text-subtle">{hint}</p>
    </div>
  );
}
