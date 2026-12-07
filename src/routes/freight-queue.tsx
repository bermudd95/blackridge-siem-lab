import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RelatedCasesPanel } from "@/components/related-cases";
import {
  CARRIERS,
  LOADS,
  SEEDED_CASES,
  SAMPLE_DISPOSITIONS,
  computeQueueMetrics,
  disposeCase,
  type CaseDispositionRecord,
  type Disposition,
  type FalsePositiveReason,
  type ModelFlaggedCase,
} from "@/lib/freight-queue";
import { formatTsPT } from "@/lib/time";

export const Route = createFileRoute("/freight-queue")({
  component: FreightQueuePage,
});

const FP_REASONS: FalsePositiveReason[] = [
  "stale_geofence",
  "legitimate_relay",
  "carrier_name_collision",
  "sensor_gap",
  "training_threshold_too_low",
  "missing_context_docs",
  "other",
];

function carrierName(id: string) {
  return CARRIERS.find((c) => c.id === id)?.name ?? id;
}

function loadLabel(id: string) {
  const load = LOADS.find((l) => l.id === id);
  if (!load) return id;
  return `${load.origin} → ${load.destination}`;
}

function FreightQueuePage() {
  const [dispositions, setDispositions] = useState<CaseDispositionRecord[]>(
    () => [...SAMPLE_DISPOSITIONS],
  );
  const [selectedId, setSelectedId] = useState<string>(SEEDED_CASES[0]?.id ?? "");
  const [disposition, setDisposition] = useState<Disposition>("escalate");
  const [fpReason, setFpReason] = useState<FalsePositiveReason>("legitimate_relay");
  const [note, setNote] = useState("");

  const byCase = useMemo(
    () => new Map(dispositions.map((d) => [d.caseId, d])),
    [dispositions],
  );
  const metrics = useMemo(
    () => computeQueueMetrics(SEEDED_CASES, dispositions),
    [dispositions],
  );
  const selected = SEEDED_CASES.find((c) => c.id === selectedId);
  const selectedDisp = selected ? byCase.get(selected.id) : undefined;

  const volumeData = metrics.casesPerDay.map((d) => ({
    label: d.day.slice(5),
    count: d.count,
  }));

  function applyDisposition() {
    if (!selected) return;
    try {
      const record = disposeCase(SEEDED_CASES, {
        caseId: selected.id,
        disposition,
        dispositionAt: new Date().toISOString(),
        analystNote: note.trim() || `Disposition ${disposition} via freight queue UI`,
        falsePositiveReason: disposition === "close" ? fpReason : undefined,
      });
      setDispositions((prev) => {
        const rest = prev.filter((d) => d.caseId !== selected.id);
        return [...rest, record];
      });
      setNote("");
    } catch {
      /* unknown id — ignore */
    }
  }

  function resetSample() {
    setDispositions([...SAMPLE_DISPOSITIONS]);
  }

  function clearQueue() {
    setDispositions([]);
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header className="flex flex-col gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Meridian Capital · Freight risk queue
        </p>
        <h1 className="text-2xl font-medium tracking-tight md:text-3xl">
          Freight case queue
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Synthetic carriers, loads, and model-flagged cases across theft, subcontracting, identity
          mismatch, and anomaly workstreams. Disposition each case (suspend / escalate / close) with
          structured false-positive reason codes. Metrics feed a model-owner feedback loop. Not a live
          TMS or production risk model.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Flagged cases" value={SEEDED_CASES.length} hint="seed queue" />
        <Kpi label="Open backlog" value={metrics.openBacklog} hint="no disposition yet" />
        <Kpi label="SLA adherence" value={`${metrics.slaAdherencePct}%`} hint="disposed only" />
        <Kpi label="Carriers" value={CARRIERS.length} hint="synthetic MC set" />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Cases flagged per day</CardTitle>
          </CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="Cases" fill="var(--color-primary)" fillOpacity={0.75} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Precision by workstream</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {metrics.precisionByWorkstream.map((r) => (
              <div key={r.workstream} className="flex items-center gap-3">
                <span className="w-28 truncate font-mono text-[11px] text-muted-foreground">
                  {r.workstream.replace(/_/g, " ")}
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-primary/80"
                    style={{
                      width: `${Math.max(4, r.precision ?? 0)}%`,
                    }}
                  />
                </div>
                <span className="w-10 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {r.precision ?? "—"}%
                </span>
              </div>
            ))}
            <p className="text-[11px] text-subtle">
              Lab precision = seed true positives / flagged (not production model quality).
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Queue</CardTitle>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={resetSample}>
                Load sample pass
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={clearQueue}>
                Clear dispositions
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {SEEDED_CASES.map((c) => (
              <CaseRow
                key={c.id}
                c={c}
                disp={byCase.get(c.id)}
                active={c.id === selectedId}
                onSelect={() => setSelectedId(c.id)}
              />
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Disposition</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selected ? (
                <>
                  <div className="space-y-1 text-sm">
                    <p className="font-mono text-[11px] text-subtle">{selected.id}</p>
                    <p className="font-medium">{selected.summary}</p>
                    <p className="text-xs text-muted-foreground">
                      {carrierName(selected.carrierId)} · {loadLabel(selected.loadId)}
                    </p>
                    <p className="font-mono text-[11px] text-subtle">
                      Score {(selected.modelScore * 100).toFixed(0)}% · SLA {selected.slaHours}h ·{" "}
                      {selected.workstream}
                    </p>
                    {selectedDisp ? (
                      <p className="text-xs text-muted-foreground">
                        Current: <span className="text-foreground">{selectedDisp.disposition}</span>
                        {selectedDisp.falsePositiveReason
                          ? ` · FP ${selectedDisp.falsePositiveReason}`
                          : ""}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-500/90">No disposition yet — in backlog.</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(["suspend", "escalate", "close"] as Disposition[]).map((d) => (
                      <Button
                        key={d}
                        type="button"
                        size="sm"
                        variant={disposition === d ? "default" : "secondary"}
                        onClick={() => setDisposition(d)}
                      >
                        {d}
                      </Button>
                    ))}
                  </div>

                  {disposition === "close" ? (
                    <label className="block space-y-1 text-xs">
                      <span className="text-muted-foreground">False-positive reason</span>
                      <select
                        className="w-full rounded-sm border border-border bg-background px-2 py-2 text-sm"
                        value={fpReason}
                        onChange={(e) => setFpReason(e.target.value as FalsePositiveReason)}
                      >
                        {FP_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <label className="block space-y-1 text-xs">
                    <span className="text-muted-foreground">Analyst note</span>
                    <textarea
                      className="min-h-20 w-full rounded-sm border border-border bg-background px-2 py-2 text-sm"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Fact-based note (no assumed motive)"
                    />
                  </label>

                  <Button type="button" className="w-full" onClick={applyDisposition}>
                    Apply disposition
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Select a case from the queue.</p>
              )}
            </CardContent>
          </Card>

          {selected ? <RelatedCasesPanel module="freight" id={selected.id} /> : null}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top false-positive reasons</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {metrics.topFalsePositiveReasons.length === 0 ? (
              <p className="text-sm text-muted-foreground">No close+FP dispositions yet.</p>
            ) : (
              metrics.topFalsePositiveReasons.map((r) => (
                <div
                  key={r.reason}
                  className="flex items-center justify-between border-b border-border/60 py-2 text-sm last:border-0"
                >
                  <span className="font-mono text-[12px]">{r.reason}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">{r.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Feedback to model owner</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Export disposition reason codes weekly so queue ops and the model owner share one
              contract.
            </p>
            <ul className="list-inside list-disc space-y-1 text-xs">
              <li>Raise or contextualize anomaly thresholds for meal/fuel stop patterns.</li>
              <li>Ingest authorized relay / subcontract flags from tender appendices.</li>
              <li>Entity-resolve carrier names to suppress inactive lookalike MCs.</li>
              <li>Down-weight door-open without geofence when sensor-gap tickets exist.</li>
            </ul>
            <p className="text-[11px] text-subtle">
              Full memo: <code className="text-foreground">src/lib/freight-queue/reports/feedback-to-model-owner.md</code>
            </p>
          </CardContent>
        </Card>
      </section>

      <p className="text-[11px] text-subtle">
        Seed size: {SEEDED_CASES.length} cases · {LOADS.length} loads · {CARRIERS.length} carriers.
        SQL sketches: <code className="text-foreground">src/lib/freight-queue/reports/queries.sql</code>.
        Ground-truth labels exist only for lab precision demos — investigators still treat model output as
        leads.
      </p>
    </div>
  );
}

function CaseRow({
  c,
  disp,
  active,
  onSelect,
}: {
  c: ModelFlaggedCase;
  disp?: CaseDispositionRecord;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full flex-col gap-1 rounded-sm border px-3 py-3 text-left transition-colors md:flex-row md:items-center md:justify-between ${
        active
          ? "border-primary/50 bg-accent/50"
          : "border-border bg-card hover:border-primary/30"
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-subtle">{c.id}</span>
          <Badge variant="medium">{c.workstream.replace(/_/g, " ")}</Badge>
          {disp ? (
            <Badge variant={disp.disposition === "close" ? "ok" : "critical"}>{disp.disposition}</Badge>
          ) : (
            <Badge variant="medium">backlog</Badge>
          )}
        </div>
        <p className="mt-1 text-sm">{c.summary}</p>
        <p className="mt-1 font-mono text-[11px] text-subtle">
          {formatTsPT(c.flaggedAt)} · score {(c.modelScore * 100).toFixed(0)}% · {carrierName(c.carrierId)}
        </p>
      </div>
    </button>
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
