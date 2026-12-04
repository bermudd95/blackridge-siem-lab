import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SeverityBadge } from "@/components/siem/severity-badge";
import { ATTACKS } from "@/lib/siem/attacks";
import { MITRE } from "@/lib/siem/intel";
import type { Recommendation } from "@/lib/siem/types";

export const Route = createFileRoute("/report")({ component: ReportPage });

const RECS: Recommendation[] = ATTACKS.flatMap((a) => a.recommendations);

function uniqueRecs(list: Recommendation[]) {
  const seen = new Set<string>();
  return list.filter((r) => {
    if (seen.has(r.title)) return false;
    seen.add(r.title);
    return true;
  });
}

function ReportPage() {
  const recs = uniqueRecs(RECS);
  const immediate = recs.filter((r) => r.horizon === "immediate");
  const d30 = recs.filter((r) => r.horizon === "30d");
  const d90 = recs.filter((r) => r.horizon === "90d");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 md:px-0 md:py-12">
      <div className="no-print flex justify-end gap-2 px-4">
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="size-4" /> Print / save PDF
        </Button>
      </div>

      <article className="print-document rounded-xl border border-border bg-card px-5 py-8 md:px-12 md:py-12">
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          TRAINING EXERCISE · LAB DATA · 2 October 2026
        </p>
        <h1 className="mt-3 text-3xl font-medium tracking-tight md:text-4xl">
          Simulated incident assessment
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Four simulated campaigns against the fictional Meridian Capital environment on 1 October 2026. All event records,
          impact figures, and response timings are lab scenario data created for training.
        </p>

        <section className="print-callout mt-8 rounded-md border border-critical/30 bg-critical/10 p-5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-critical">Scenario risk rating · Critical</p>
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            In the simulated Ticket Forge campaign, directory replication activity and creation of a privileged account were
            observed. The scenario assumes krbtgt rotation is incomplete. Ledgerlock models encryption of the Q3 close share,
            while Silent Siphon models exposure of 42,118 fictional employee records. Night Latch demonstrates a successful
            login to a decoy honeypot; it does not prove production credential reuse.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-lg font-medium">What the board needs to know</h2>
          <ol className="mt-4 list-decimal space-y-4 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>
              <span className="font-medium text-foreground">The scenario links multiple attack paths.</span> Ledgerlock models a
              foothold on FIN-WS-14; Ticket Forge models service-account abuse and privileged account creation. In a real
              investigation, analysts would need to validate these relationships against independently collected evidence.
            </li>
            <li>
              <span className="font-medium text-foreground">The scenario models potential people-data exposure.</span> Silent
              Siphon represents DNS-based transfer of a fictional HRIS dataset. In a real incident, Legal and Privacy teams
              would assess notification obligations using verified facts and applicable jurisdictional requirements.
            </li>
            <li>
              <span className="font-medium text-foreground">Detection coverage determines investigative confidence.</span> The
              lab events illustrate how honeypot, Sysmon, and firewall telemetry can support detection. The scenario also
              highlights visibility gaps involving endpoint response, DNS volume baselining, and legacy Kerberos encryption.
            </li>
            <li>
              <span className="font-medium text-foreground">Do not assume recovery. Prioritize identity containment.</span> In
              this scenario, ransom was not paid. A real forest-compromise recovery plan may include controlled krbtgt
              rotation, privileged credential resets, ticket invalidation, and restoration from verified backups.
            </li>
          </ol>
        </section>

        <section className="mt-10">
          <h2 className="text-lg font-medium">Scenario findings (training narrative)</h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Each block summarizes a designed scenario and its illustrative impact. Treat statements as lab narrative and
            detection context, not as independently verified forensic conclusions from production systems.
          </p>
          <div className="mt-4 space-y-8">
            {ATTACKS.map((a, i) => (
              <section key={a.id} className="border-t border-border pt-6">
                <p className="font-mono text-[11px] text-subtle">
                  Scenario {i + 1} · {a.code}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-medium">{a.name}</h3>
                  <SeverityBadge severity={a.severity} />
                </div>
                <p className="mt-2 text-sm text-foreground">{a.execFinding}</p>
                <p className="mt-2 text-sm text-muted-foreground">{a.businessImpact}</p>
                <p className="mt-3 font-mono text-[11px] text-subtle">
                  Scenario MTTD {a.mttd} · Scenario MTTR {a.mttr} · {a.mitre.map((t) => `${t} ${MITRE[t]?.name}`).join(" · ")}
                </p>
                <p className="mt-2">
                  <Link to="/incidents/$id" params={{ id: a.id }} className="text-xs text-primary hover:underline">
                    Evidence and timeline
                  </Link>
                </p>
              </section>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-lg font-medium">Illustrative scenario impact estimates</h2>
          <p className="mt-2 text-xs text-muted-foreground">These figures are fictional planning assumptions, not measured losses, verified financial estimates, or legal exposure assessments.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-subtle">
                <tr>
                  <th className="pb-2 pr-4 font-medium">Item</th>
                  <th className="pb-2 font-medium">Estimate</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-t border-border">
                  <td className="py-2 pr-4">Q3 close delay / Ledgerlock restore</td>
                  <td className="py-2">$1.8–2.4M operational</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="py-2 pr-4">HR PII notification, monitoring, regulatory</td>
                  <td className="py-2">$2–10M, excluding class action</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="py-2 pr-4">Identity recovery (AD, VPN, DA, krbtgt)</td>
                  <td className="py-2">Staff time + residual golden-ticket risk until complete</td>
                </tr>
                <tr className="border-t border-border">
                  <td className="py-2 pr-4">Ransom paid</td>
                  <td className="py-2 text-foreground">$0</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <RecBlock title="Do this week" items={immediate} />
        <RecBlock title="30 days" items={d30} />
        <RecBlock title="90 days" items={d90} />

        <section className="mt-10 border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-medium text-foreground">Ask of the executive team</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            <li>Authorize emergency identity recovery (krbtgt double-rotation, all DA resets) today.</li>
            <li>Stand up the breach-notification cell with Legal, HR, and Communications.</li>
            <li>Fund EDR coverage and a 24/7 honeypot/DNS alerting watch — the gap is staffing plus tooling.</li>
            <li>Accept that finance workstations must lose write access to the canonical close share before the next freeze.</li>
          </ol>
          <p className="mt-6 text-xs text-subtle">
            Blackridge SIEM Lab · lab telemetry for training · not a production investigation. Mapped to
            evidence in the winevent, honeypot, and network indexes for 1–2 October 2026.
          </p>
        </section>
      </article>
    </div>
  );
}

function RecBlock({ title, items }: { title: string; items: Recommendation[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-medium">{title}</h2>
      <ul className="mt-4 space-y-4">
        {items.map((r) => (
          <li key={r.title} className="border-t border-border pt-4">
            <p className="text-sm font-medium">
              {r.title}{" "}
              <span className="font-normal text-subtle">· {r.owner}</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{r.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
