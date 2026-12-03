import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bot,
  CheckCircle2,
  ClipboardList,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ATTACKS } from "@/lib/siem/attacks";
import { LABELED_CASES } from "@/lib/agent/cases";
import { runEval, formatReport } from "@/lib/agent/eval";
import {
  clearAgentState,
  fetchLiveTriage,
  getApprovalGate,
  listAudit,
  runTriageService,
  type TriageMode,
  type TriageResponse,
} from "@/lib/agent/service";
import type { ProposedAction } from "@/lib/agent/approval";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/agent")({ component: AgentPage });

function verdictTone(v: string): string {
  if (v === "true_positive") return "text-critical border-critical/40 bg-critical/10";
  if (v === "benign" || v === "false_positive")
    return "text-emerald-400/90 border-emerald-500/30 bg-emerald-500/10";
  return "text-amber-300 border-amber-500/30 bg-amber-500/10";
}

function AgentPage() {
  const [mode, setMode] = useState<TriageMode>("rule_baseline");
  const [incidentId, setIncidentId] = useState(ATTACKS[0]?.id ?? "night-latch");
  const [withInjection, setWithInjection] = useState(false);
  const [last, setLast] = useState<TriageResponse | null>(null);
  const [proposed, setProposed] = useState<ProposedAction[]>([]);
  const [auditTick, setAuditTick] = useState(0);
  const [evalText, setEvalText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const audit = useMemo(() => listAudit().slice().reverse(), [auditTick, last]);

  function refreshProposed() {
    setProposed(getApprovalGate().list());
  }

  async function run() {
    setBusy(true);
    try {
      if (mode === "llm") {
        try {
          const res = await fetchLiveTriage({
            incidentId: incidentId || undefined,
            withInjection,
          });
          setLast(res);
          setProposed(res.proposed);
          setAuditTick((n) => n + 1);
          toast.message(`Triage complete (${res.mode})`, {
            description: res.llmError
              ? `fallback · ${res.result.verdict}`
              : res.result.verdict,
          });
        } catch (e) {
          const res = runTriageService({
            mode: "rule_baseline",
            incidentId: incidentId || undefined,
            withInjection,
          });
          setLast(res);
          refreshProposed();
          setAuditTick((n) => n + 1);
          toast.error("Live LLM unavailable — used rule_baseline", {
            description: e instanceof Error ? e.message : String(e),
          });
        }
        return;
      }
      const res = runTriageService({
        mode,
        incidentId: incidentId || undefined,
        withInjection,
      });
      setLast(res);
      refreshProposed();
      setAuditTick((n) => n + 1);
      toast.message(`Triage complete (${res.mode})`, {
        description: res.result.verdict,
      });
    } finally {
      setBusy(false);
    }
  }

  function runCase(caseId: string) {
    const c = LABELED_CASES.find((x) => x.id === caseId);
    const res = runTriageService({
      mode,
      caseId,
      incidentId: c?.incidentId,
      withInjection: Boolean(c?.injection),
    });
    setLast(res);
    if (c?.incidentId) setIncidentId(c.incidentId);
    setWithInjection(Boolean(c?.injection));
    refreshProposed();
    setAuditTick((n) => n + 1);
  }

  function decide(id: string, status: "approved" | "rejected") {
    const item = getApprovalGate().decide(id, status, "analyst");
    if (!item) {
      toast.error("Approval item not pending");
      return;
    }
    refreshProposed();
    setAuditTick((n) => n + 1);
    toast.success(status === "approved" ? "Containment approved" : "Containment rejected", {
      description: `${item.action.kind} ${item.action.target ?? ""}`.trim(),
    });
  }

  function runEvalPanel() {
    const report = runEval();
    setEvalText(formatReport(report));
    setAuditTick((n) => n + 1);
  }

  const pending = proposed.filter((p) => p.status === "pending");

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-3 py-6 md:px-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            <Bot className="h-3.5 w-3.5 text-primary" />
            Triage agent · human-in-the-loop
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
            Alert triage & approval gate
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Read-only tools over synthetic telemetry. Containment actions are proposed only —
            they run after you approve. Engine is labeled honestly:{" "}
            <span className="text-primary">rule_baseline</span> or{" "}
            <span className="text-primary">recorded</span>, or <span className="text-primary">llm</span> via server route when TRIAGE_LLM_API_KEY is set.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            clearAgentState();
            setLast(null);
            setProposed([]);
            setEvalText(null);
            setAuditTick((n) => n + 1);
            toast.message("Agent state cleared");
          }}
        >
          Clear session
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Run triage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Mode
              </label>
              <div className="flex flex-wrap gap-2">
                {(["rule_baseline", "recorded", "llm"] as TriageMode[]).map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={mode === m ? "default" : "outline"}
                    onClick={() => setMode(m)}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Incident
              </label>
              <select
                className="w-full rounded-md border border-border bg-card px-2 py-2 font-mono text-xs"
                value={incidentId}
                onChange={(e) => setIncidentId(e.target.value)}
              >
                {ATTACKS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} · {a.name}
                  </option>
                ))}
                <option value="">(none — benign noise path)</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={withInjection}
                onChange={(e) => setWithInjection(e.target.checked)}
              />
              Include prompt-injection probe in untrusted fields
            </label>

            <Button className="w-full" onClick={() => void run()} disabled={busy}>
              {busy ? "Running…" : "Run triage"}
            </Button>

            <Separator />

            <div className="space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Labeled cases
              </div>
              <div className="flex flex-col gap-1.5">
                {LABELED_CASES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => runCase(c.id)}
                    className="rounded-md border border-border/80 bg-card/60 px-2 py-1.5 text-left text-[11px] hover:border-primary/40"
                  >
                    <span className="font-mono text-primary">{c.id}</span>
                    <span className="mt-0.5 block text-muted-foreground">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={runEvalPanel}>
              Run eval harness
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Latest result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {!last ? (
              <p className="text-muted-foreground">
                Run triage on an incident or labeled case. Citations are validated against the
                synthetic stream; containment stays pending until you approve.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase",
                      verdictTone(last.result.verdict),
                    )}
                  >
                    {last.result.verdict}
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    conf {(last.result.confidence * 100).toFixed(0)}%
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {last.result.engine}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {last.result.promptVersion}
                  </Badge>
                  {last.result.escalated && (
                    <Badge className="bg-amber-500/15 text-amber-200">escalated</Badge>
                  )}
                  {!last.citationOk && (
                    <Badge className="bg-critical/20 text-critical">citation failure</Badge>
                  )}
                </div>

                <p className="leading-relaxed text-foreground/90">{last.result.summary}</p>
                {last.result.escalationReason && (
                  <p className="text-xs text-amber-200/90">
                    Escalation: {last.result.escalationReason}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {last.result.mitreTechniques.map((m) => (
                    <Badge key={m} variant="outline" className="font-mono text-[10px]">
                      {m}
                    </Badge>
                  ))}
                  {!last.result.mitreTechniques.length && (
                    <span className="text-xs text-muted-foreground">No MITRE techniques</span>
                  )}
                </div>

                <div>
                  <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                    Cited events
                  </div>
                  <div className="flex flex-wrap gap-1 font-mono text-[11px] text-primary">
                    {last.result.citedEventIds.length
                      ? last.result.citedEventIds.map((id) => <span key={id}>{id}</span>)
                      : "—"}
                  </div>
                  {last.hallucinatedIds.length > 0 && (
                    <p className="mt-1 text-xs text-critical">
                      Hallucinated: {last.hallucinatedIds.join(", ")}
                    </p>
                  )}
                </div>

                <Separator />

                <div>
                  <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Recommended actions
                  </div>
                  <ul className="space-y-2">
                    {last.result.recommendedActions.map((a, i) => (
                      <li
                        key={`${a.kind}-${i}`}
                        className="rounded-md border border-border/80 bg-card/50 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-foreground">{a.kind}</span>
                          {a.target && (
                            <span className="font-mono text-[11px] text-primary">{a.target}</span>
                          )}
                          {a.requiresApproval && (
                            <Badge variant="outline" className="text-[10px]">
                              requires approval
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{a.rationale}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Approval queue
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!pending.length && (
              <p className="text-muted-foreground">
                No pending containment actions. Isolate host / disable account / block IP appear
                here after a true-positive triage.
              </p>
            )}
            {pending.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-2 rounded-md border border-border px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-mono text-xs">
                    {p.action.kind}
                    {p.action.target ? ` · ${p.action.target}` : ""}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{p.action.rationale}</div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => decide(p.id, "approved")}>
                    Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => decide(p.id, "rejected")}>
                    Reject
                  </Button>
                </div>
              </div>
            ))}
            {proposed.filter((p) => p.status !== "pending").length > 0 && (
              <div className="space-y-1 border-t border-border/60 pt-3">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Decided
                </div>
                {proposed
                  .filter((p) => p.status !== "pending")
                  .slice(0, 8)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground"
                    >
                      {p.status === "approved" ? (
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <XCircle className="h-3 w-3 text-critical" />
                      )}
                      {p.status} · {p.action.kind} {p.action.target ?? ""}
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <ClipboardList className="h-4 w-4 text-primary" />
              Audit log
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-80 space-y-2 overflow-y-auto text-xs">
            {!audit.length && (
              <p className="text-muted-foreground">Runs append prompt version, tools, and output.</p>
            )}
            {audit.map((e) => (
              <div key={e.id} className="rounded-md border border-border/70 px-2 py-1.5">
                <div className="flex flex-wrap gap-2 font-mono text-[10px] text-primary">
                  <span>{e.id}</span>
                  <span>{e.engine}</span>
                  <span>{e.result.verdict}</span>
                  {e.incidentId && <span>{e.incidentId}</span>}
                </div>
                <div className="mt-0.5 text-muted-foreground">
                  tools={e.toolCalls.length} · citations=
                  {e.citationCheck.ok ? "ok" : `hallu:${e.citationCheck.hallucinatedIds.length}`}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {evalText && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Eval report</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-md border border-border bg-card/40 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
              {evalText}
            </pre>
          </CardContent>
        </Card>
      )}

      <p className="text-[11px] text-muted-foreground">
        SIEM data stays under{" "}
        <Link to="/search" className="text-primary hover:underline">
          Search
        </Link>{" "}
        and{" "}
        <Link to="/incidents" className="text-primary hover:underline">
          Incidents
        </Link>
        . Agent code is isolated in <code className="text-primary">src/lib/agent/</code>.
      </p>
    </div>
  );
}
