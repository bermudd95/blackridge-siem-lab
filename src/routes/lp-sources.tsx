import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LP_SOURCE_ORDER,
  LP_SOURCES,
  lpSampleRows,
  lpSourceStats,
  type LpSourceKind,
} from "@/lib/converged/lp-sources";
import { formatTsPT } from "@/lib/time";

export const Route = createFileRoute("/lp-sources")({ component: LpSourcesPage });

function LpSourcesPage() {
  const stats = lpSourceStats();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-8">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Meridian Capital · Converged LP
        </p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight">LP data sources</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Physical, transactional, and logical feeds that populate the converged loss-prevention workspace.
          Separate from SIEM indexes (winevent, honeypot, network). All rows are synthetic training data.
        </p>
      </header>

      <LpTopology />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LP_SOURCE_ORDER.map((k) => (
          <Card key={k}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{LP_SOURCES[k].label}</CardTitle>
                <Badge variant="default">simulated</Badge>
              </div>
              <CardDescription>{LP_SOURCES[k].product}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{LP_SOURCES[k].description}</p>
              <dl className="mt-4 grid grid-cols-[5.5rem_1fr] gap-y-1 font-mono text-[11px]">
                <dt className="text-subtle">host</dt>
                <dd>{LP_SOURCES[k].host}</dd>
                <dt className="text-subtle">scope</dt>
                <dd>{LP_SOURCES[k].store}</dd>
                <dt className="text-subtle">channel</dt>
                <dd>{LP_SOURCES[k].channel}</dd>
                <dt className="text-subtle">rows</dt>
                <dd className="tabular-nums">{stats[k]}</dd>
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="pos">
        <TabsList className="w-full justify-start overflow-x-auto">
          {LP_SOURCE_ORDER.map((k) => (
            <TabsTrigger key={k} value={k}>
              {LP_SOURCES[k].label}
            </TabsTrigger>
          ))}
        </TabsList>
        {LP_SOURCE_ORDER.map((k) => (
          <TabsContent key={k} value={k}>
            <SampleTable kind={k} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function SampleTable({ kind }: { kind: LpSourceKind }) {
  const rows = lpSampleRows(kind);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      {rows.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">No seed rows.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li
              key={r.id}
              className="grid grid-cols-1 gap-1 px-3 py-2.5 font-mono text-[11px] md:grid-cols-[12rem_1fr_1.2fr] md:items-baseline md:gap-3"
            >
              <span className="text-subtle">{r.ts ? formatTsPT(r.ts) : r.id}</span>
              <span className="text-foreground">{r.primary}</span>
              <span className="text-muted-foreground">{r.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LpTopology() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Simulated LP data topology</CardTitle>
        <CardDescription>
          Stores → registers / readers / cameras / auth → collectors → Converged LP case workspace
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <svg
          viewBox="0 0 800 240"
          className="h-auto w-full min-w-[40rem] text-muted-foreground"
          role="img"
          aria-label="LP topology: stores, POS, badge, camera, logical feeds into Converged LP"
        >
          {/* Stores */}
          <rect x="8" y="20" width="130" height="54" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="73" y="42" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            ST-BELLEVUE
          </text>
          <text x="73" y="58" textAnchor="middle" fill="currentColor" fontSize="9">
            Meridian Place
          </text>

          <rect x="8" y="90" width="130" height="54" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="73" y="112" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            ST-TACOMA
          </text>
          <text x="73" y="128" textAnchor="middle" fill="currentColor" fontSize="9">
            Meridian Commons
          </text>

          <rect x="8" y="160" width="130" height="54" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="73" y="182" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            ST-EVERETT
          </text>
          <text x="73" y="198" textAnchor="middle" fill="currentColor" fontSize="9">
            Meridian Gate
          </text>

          {/* Feed nodes */}
          <rect x="200" y="16" width="150" height="48" rx="8" fill="var(--color-secondary)" stroke="var(--color-primary)" />
          <text x="275" y="36" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            POS registers
          </text>
          <text x="275" y="52" textAnchor="middle" fill="currentColor" fontSize="9">
            sale · return · void
          </text>

          <rect x="200" y="72" width="150" height="48" rx="8" fill="var(--color-secondary)" stroke="var(--color-primary)" />
          <text x="275" y="92" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            Badge / ACS
          </text>
          <text x="275" y="108" textAnchor="middle" fill="currentColor" fontSize="9">
            zones · cash room
          </text>

          <rect x="200" y="128" width="150" height="48" rx="8" fill="var(--color-secondary)" stroke="var(--color-primary)" />
          <text x="275" y="148" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            Cameras / NVR
          </text>
          <text x="275" y="164" textAnchor="middle" fill="currentColor" fontSize="9">
            health · offline gaps
          </text>

          <rect x="200" y="184" width="150" height="48" rx="8" fill="var(--color-secondary)" stroke="var(--color-primary)" />
          <text x="275" y="204" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            VPN / POS backend
          </text>
          <text x="275" y="220" textAnchor="middle" fill="currentColor" fontSize="9">
            logical auth
          </text>

          {/* Lines stores -> feeds */}
          <line x1="138" y1="47" x2="200" y2="40" stroke="var(--color-border)" />
          <line x1="138" y1="117" x2="200" y2="96" stroke="var(--color-border)" />
          <line x1="138" y1="117" x2="200" y2="152" stroke="var(--color-border)" />
          <line x1="138" y1="187" x2="200" y2="208" stroke="var(--color-border)" />

          {/* Directory */}
          <rect x="400" y="88" width="140" height="64" rx="8" fill="var(--color-secondary)" stroke="var(--color-border)" />
          <text x="470" y="114" textAnchor="middle" fill="var(--color-foreground)" fontSize="11">
            Employee directory
          </text>
          <text x="470" y="132" textAnchor="middle" fill="currentColor" fontSize="9">
            badge · role · store
          </text>

          {/* Collector / LP */}
          <rect x="590" y="70" width="190" height="100" rx="8" fill="var(--color-card)" stroke="var(--color-primary)" />
          <text x="685" y="108" textAnchor="middle" fill="var(--color-foreground)" fontSize="12">
            Converged LP
          </text>
          <text x="685" y="126" textAnchor="middle" fill="currentColor" fontSize="10">
            cases · detections · custody
          </text>
          <text x="685" y="144" textAnchor="middle" fill="currentColor" fontSize="10">
            compact seed corpus
          </text>

          <line x1="350" y1="40" x2="590" y2="100" stroke="var(--color-primary)" strokeDasharray="3 3" />
          <line x1="350" y1="96" x2="590" y2="110" stroke="var(--color-primary)" strokeDasharray="3 3" />
          <line x1="350" y1="152" x2="590" y2="130" stroke="var(--color-primary)" strokeDasharray="3 3" />
          <line x1="350" y1="208" x2="590" y2="150" stroke="var(--color-primary)" strokeDasharray="3 3" />
          <line x1="540" y1="120" x2="590" y2="120" stroke="var(--color-primary)" strokeDasharray="3 3" />
        </svg>
      </CardContent>
    </Card>
  );
}
