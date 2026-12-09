import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FREIGHT_SOURCE_ORDER,
  FREIGHT_SOURCES,
  freightSampleRows,
  freightSourceStats,
  type FreightSourceKind,
} from "@/lib/freight-queue/freight-sources";

export const Route = createFileRoute("/freight-sources")({
  component: FreightSourcesPage,
});

function FreightSourcesPage() {
  const stats = freightSourceStats();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Meridian Capital · Freight risk
        </p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight">Freight data sources</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Carrier, load (VRID), driver, power-unit, and model-flag tables that feed the freight case queue.
          Separate from SIEM indexes and retail LP feeds. All rows are synthetic training data — not a live
          TMS or ELD.
        </p>
      </header>

      <FreightTopology />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FREIGHT_SOURCE_ORDER.map((k) => (
          <Card key={k}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{FREIGHT_SOURCES[k].label}</CardTitle>
                <Badge variant="default">simulated</Badge>
              </div>
              <CardDescription>{FREIGHT_SOURCES[k].product}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{FREIGHT_SOURCES[k].description}</p>
              <dl className="mt-4 grid grid-cols-[5.5rem_1fr] gap-y-1 font-mono text-[11px]">
                <dt className="text-subtle">host</dt>
                <dd>{FREIGHT_SOURCES[k].host}</dd>
                <dt className="text-subtle">scope</dt>
                <dd>{FREIGHT_SOURCES[k].scope}</dd>
                <dt className="text-subtle">channel</dt>
                <dd>{FREIGHT_SOURCES[k].channel}</dd>
                <dt className="text-subtle">rows</dt>
                <dd className="tabular-nums">{stats[k]}</dd>
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="loads">
        <TabsList className="w-full justify-start overflow-x-auto">
          {FREIGHT_SOURCE_ORDER.map((k) => (
            <TabsTrigger key={k} value={k}>
              {FREIGHT_SOURCES[k].label}
            </TabsTrigger>
          ))}
        </TabsList>
        {FREIGHT_SOURCE_ORDER.map((k) => (
          <TabsContent key={k} value={k}>
            <SampleTable kind={k} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function SampleTable({ kind }: { kind: FreightSourceKind }) {
  const rows = freightSampleRows(kind);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      {rows.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">No seed rows.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li
              key={r.id}
              className="grid grid-cols-1 gap-1 px-3 py-2.5 font-mono text-[11px] md:grid-cols-[9rem_1fr_1.4fr] md:items-baseline md:gap-3"
            >
              <span className="text-subtle">{r.id}</span>
              <span className="text-foreground">{r.primary}</span>
              <span className="text-muted-foreground">{r.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FreightTopology() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Simulated freight data topology</CardTitle>
        <CardDescription>
          Carrier · driver · truck · load/VRID → model scores → freight case queue
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <svg
          viewBox="0 0 820 230"
          className="h-auto w-full min-w-[42rem] text-muted-foreground"
          role="img"
          aria-label="Freight topology: carriers, drivers, trucks, loads into model and queue"
        >
          <rect x="8" y="20" width="140" height="50" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="78" y="42" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            Carriers (MC)
          </text>
          <text x="78" y="58" textAnchor="middle" fill="currentColor" fontSize="9">
            legal name · status
          </text>

          <rect x="8" y="90" width="140" height="50" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="78" y="112" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            Drivers
          </text>
          <text x="78" y="128" textAnchor="middle" fill="currentColor" fontSize="9">
            roster · lic. last-4
          </text>

          <rect x="8" y="160" width="140" height="50" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="78" y="182" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            Trucks / units
          </text>
          <text x="78" y="198" textAnchor="middle" fill="currentColor" fontSize="9">
            unit # · plate
          </text>

          <rect x="200" y="70" width="170" height="90" rx="8" fill="var(--color-secondary)" stroke="var(--color-primary)" />
          <text x="285" y="108" textAnchor="middle" fill="var(--color-foreground)" fontSize="12">
            Loads / VRID
          </text>
          <text x="285" y="126" textAnchor="middle" fill="currentColor" fontSize="10">
            lane · schedule · value
          </text>
          <text x="285" y="142" textAnchor="middle" fill="currentColor" fontSize="10">
            linked assets
          </text>

          <line x1="148" y1="45" x2="200" y2="95" stroke="var(--color-border)" />
          <line x1="148" y1="115" x2="200" y2="115" stroke="var(--color-border)" />
          <line x1="148" y1="185" x2="200" y2="135" stroke="var(--color-border)" />

          <rect x="420" y="70" width="150" height="90" rx="8" fill="var(--color-secondary)" stroke="var(--color-primary)" />
          <text x="495" y="108" textAnchor="middle" fill="var(--color-foreground)" fontSize="12">
            Risk model
          </text>
          <text x="495" y="126" textAnchor="middle" fill="currentColor" fontSize="10">
            workstream scores
          </text>
          <text x="495" y="142" textAnchor="middle" fill="currentColor" fontSize="10">
            synthetic flags
          </text>

          <line x1="370" y1="115" x2="420" y2="115" stroke="var(--color-primary)" strokeDasharray="3 3" />

          <rect x="620" y="60" width="180" height="110" rx="8" fill="var(--color-card)" stroke="var(--color-primary)" />
          <text x="710" y="105" textAnchor="middle" fill="var(--color-foreground)" fontSize="12">
            Freight case queue
          </text>
          <text x="710" y="124" textAnchor="middle" fill="currentColor" fontSize="10">
            disposition · SLA · FP codes
          </text>
          <text x="710" y="142" textAnchor="middle" fill="currentColor" fontSize="10">
            model-owner feedback
          </text>

          <line x1="570" y1="115" x2="620" y2="115" stroke="var(--color-primary)" strokeDasharray="3 3" />
        </svg>
      </CardContent>
    </Card>
  );
}
