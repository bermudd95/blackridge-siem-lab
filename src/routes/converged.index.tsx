import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CONVERGED_SCENARIOS } from "@/lib/converged/scenarios";
import { detectionMetaList } from "@/lib/converged/detections";
import { useCases } from "@/lib/converged/cases";
import {
  caseStatusMix,
  channelCounts,
  channelVolumeByDay,
  openCaseCount,
  posTypeMix,
  storeEventMix,
  totalSeedEvents,
} from "@/lib/converged/metrics";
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

function statusBarClass(status: string): string {
  if (status === "closed_benign") return "bg-emerald-500/80";
  if (status === "refer") return "bg-red-500/80";
  if (status === "investigate") return "bg-amber-500/80";
  if (status === "triage") return "bg-sky-500/70";
  return "bg-primary/70";
}

function ConvergedHome() {
  const cases = useCases((s) => s.cases);
  const detections = detectionMetaList();
  const channels = channelCounts();
  const volume = channelVolumeByDay();
  const statusMix = caseStatusMix(cases);
  const posMix = posTypeMix();
  const stores = storeEventMix();
  const eventTotal = totalSeedEvents();
  const openCases = openCaseCount(cases);
  const maxPos = Math.max(1, ...posMix.map((p) => p.count));
  const maxStore = Math.max(1, ...stores.map((s) => s.count));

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
          are illustrative lab values only. Metrics below are from the compact LP seed — separate from the SOC
          overview SIEM dataset.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="LP seed events" value={eventTotal} hint="POS · badge · camera · logical" />
        <Kpi label="Scenarios" value={CONVERGED_SCENARIOS.length} hint="incl. benign FP" />
        <Kpi label="Detections" value={detections.length} hint="as code" />
        <Kpi label="Open cases" value={openCases} hint={`${cases.length} total`} />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>LP channel volume by day</CardTitle>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={volume} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-border)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <RTooltip
                  contentStyle={{
                    background: "var(--color-popover)",
                    border: "1px solid var(--color-border)",
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pos"
                  stackId="1"
                  name="POS"
                  stroke="var(--color-primary)"
                  fill="var(--color-primary)"
                  fillOpacity={0.3}
                />
                <Area
                  type="monotone"
                  dataKey="badge"
                  stackId="1"
                  name="Badge"
                  stroke="var(--color-medium)"
                  fill="var(--color-medium)"
                  fillOpacity={0.35}
                />
                <Area
                  type="monotone"
                  dataKey="camera"
                  stackId="1"
                  name="Camera"
                  stroke="var(--color-high)"
                  fill="var(--color-high)"
                  fillOpacity={0.3}
                />
                <Area
                  type="monotone"
                  dataKey="logical"
                  stackId="1"
                  name="Logical"
                  stroke="var(--color-critical, #c45c4a)"
                  fill="var(--color-critical, #c45c4a)"
                  fillOpacity={0.25}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Case status mix</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {statusMix.map((row) => (
              <div key={row.status} className="flex items-center gap-3">
                <Badge variant={statusVariant(row.status)} className="min-w-[7rem] justify-center">
                  {row.status.replace(/_/g, " ")}
                </Badge>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full ${statusBarClass(row.status)}`}
                    style={{
                      width: `${Math.max(8, (row.count / Math.max(cases.length, 1)) * 100)}%`,
                    }}
                  />
                </div>
                <span className="w-6 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {row.count}
                </span>
              </div>
            ))}
            <p className="pt-1 text-[11px] text-subtle">
              Status is lab case state — not a verified disposition without preserved evidence.
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Channel health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(
              [
                ["pos", "POS / transactional", channels.pos],
                ["badge", "Badge / physical", channels.badge],
                ["camera", "Camera", channels.camera],
                ["logical", "Logical (VPN / backend)", channels.logical],
              ] as const
            ).map(([key, label, count]) => (
              <div
                key={key}
                className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="text-sm">{label}</p>
                  <p className="text-xs text-muted-foreground">seed stream</p>
                </div>
                <div className="text-right">
                  <Badge variant="ok">indexed</Badge>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {count} events
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>POS type mix</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {posMix.map((row) => (
              <div key={row.type} className="flex items-center gap-3">
                <span className="w-20 font-mono text-[11px] text-muted-foreground">{row.type}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-primary/80"
                    style={{ width: `${Math.max(6, (row.count / maxPos) * 100)}%` }}
                  />
                </div>
                <span className="w-6 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {row.count}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Events by store</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stores.map((row) => (
              <div key={row.storeId} className="flex items-center gap-3">
                <span className="w-28 truncate font-mono text-[11px] text-muted-foreground">
                  {row.storeId}
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full bg-medium/90"
                    style={{
                      width: `${Math.max(6, (row.count / maxStore) * 100)}%`,
                      background: "var(--color-medium)",
                    }}
                  />
                </div>
                <span className="w-6 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {row.count}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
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
