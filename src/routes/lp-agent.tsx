import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, CheckCircle2, ClipboardList, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCases } from "@/lib/converged/cases";
import { CONVERGED_SCENARIOS } from "@/lib/converged/scenarios";
import {
  appendLpAudit,
  clearLpAgentSession,
  decideLpProposal,
  fetchLiveLpTriage,
  listLpAudit,
  listLpProposed,
  proposeLpActions,
  recordedLpTriage,
  runLpTriage,
  type LpTriageResult,
} from "@/lib/lp-agent";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/lp-agent")({ component: LpAgentPage });

type Mode = "rule_baseline" | "recorded" | "llm";

function verdictTone(v: string): string {
  if (v === "refer_package") return "text-critical border-critical/40 bg-critical/10";
  if (v === "close_benign") return "text-emerald-400/90 border-emerald-500/30 bg-emerald-500/10";
  if (v === "investigate") return "text-amber-300 border-amber-500/30 bg-amber-500/10";
  return "text-muted-foreground border-border bg-secondary/40";
}

function LpAgentPage() {
  const cases = useCases((s) => s.cases);
  const [mode, setMode] = useState<Mode>("rule_baseline");
  const [caseId, setCaseId] = useState(CONVERGED_SCENARIOS[0]?.id ?? "quiet-refunds");
  const [last, setLast] = useState<LpTriageResult | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  const proposed = useMemo(() => listLpProposed().slice().reverse(), [tick, last]);
  const audit = useMemo(() => listLpAudit().slice().reverse(), [tick, last]);
  const pending = proposed.filter((p) => p.status === "pending");

  async function run() {
    const c = cases.find((x) => x.id === caseId);
    if (!c) {
      toast.error("Case not found");
      return;
    }
    setBusy(true);
    try {
      if (mode === "llm") {
        try {
          const live = await fetchLiveLpTriage({
            caseId,
            caseSnapshot: {
              id: c.id,
              title: c.title,
              summary: c.summary,
              findings: c.findings,
              citedEventIds: c.citedEventIds,
              evidence: c.evidence,
              scenarioId: c.scenarioId,
            },
          });
          proposeLpActions(live.result.recommendedActions);
          appendLpAudit(live.result);
          setLast(live.result);
          setTick((n) => n + 1);
          toast.message(`LP triage complete (${live.engineUsed})`, {
            description: live.llmError
              ? `fallback · ${live.result.verdict}`
              : live.result.verdict,
          });
        } catch (e) {
          const result = runLpTriage(c);
          proposeLpActions(result.recommendedActions);
          appendLpAudit(result);
          setLast(result);
          setTick((n) => n + 1);
          toast.error("Live LP LLM unavailable — used rule_baseline", {
            description: e instanceof Error ? e.message : String(e),
          });
        }
        return;
      }

      const result =
        mode === "recorded"
          ? recordedLpTriage(caseId) ?? runLpTriage(c)
          : runLpTriage(c);
      proposeLpActions(result.recommendedActions);
      appendLpAudit(result);
      setLast(result);
      setTick((n) => n + 1);
      toast.message(`LP triage complete (${result.engine})`, {
        description: result.verdict,
      });
    } finally {
      setBusy(false);
    }
  }

  function decide(id: string, status: "approved" | "rejected") {
    const item = decideLpProposal(id, status, "lab.analyst");
    if (!item) {
      toast.error("Item not pending");
      return;
    }
    setTick((n) => n + 1);
    toast.success(status === "approved" ? "Referral step approved" : "Referral step rejected", {
      description: item.action.kind,
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-3 py-6 md:px-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            <Bot className="h-3.5 w-3.5 text-primary" />
            LP triage agent · human-in-the-loop
          </div>
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">
            Case triage & referral gate
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Assist over synthetic converged cases. Outputs are investigative leads and process
            recommendations only — not findings of misconduct. Referral stays pending until you
            approve. Engine: <span className="text-primary">rule_baseline</span>,{" "}
            <span className="text-primary">recorded</span>, or <span className="text-primary">llm</span>{" "}
            via <code className="text-primary">/api/lp-triage</code> when the same server key as SIEM
            triage is set (falls back to rule_baseline).
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            clearLpAgentSession();
            setLast(null);
            setTick((n) => n + 1);
            toast.message("LP agent session cleared");
          }}
        >
          Clear session
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Run LP triage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Mode
              </label>
              <div className="flex flex-wrap gap-2">
                {(["rule_baseline", "recorded", "llm"] as Mode[]).map((m) => (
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
                Case
              </label>
              <select
                className="w-full rounded-md border border-border bg-card px-2 py-2 font-mono text-xs"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
              >
                {CONVERGED_SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </div>

            <Button className="w-full" onClick={() => void run()} disabled={busy}>
              {busy ? "Running…" : "Run triage"}
            </Button>

            <p className="text-[11px] text-muted-foreground">
              Open the case file:{" "}
              <Link
                to="/converged/$id"
                params={{ id: caseId }}
                className="text-primary hover:underline"
              >
                {caseId}
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Latest result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {!last ? (
              <p className="text-muted-foreground">
                Run triage on a converged case. Summaries stay non-accusatory; referral actions
                require your approval.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase",
                      verdictTone(last.verdict),
                    )}
                  >
                    {last.verdict.replace(/_/g, " ")}
                  </span>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    conf {(last.confidence * 100).toFixed(0)}%
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {last.engine}
                  </Badge>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {last.promptVersion}
                  </Badge>
                  {last.escalated && (
                    <Badge className="bg-amber-500/15 text-amber-200">escalated</Badge>
                  )}
                </div>

                <p className="leading-relaxed text-foreground/90">{last.summary}</p>

                <div>
                  <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                    Cited event ids
                  </div>
                  <div className="flex flex-wrap gap-1 font-mono text-[11px] text-primary">
                    {last.citedEventIds.length
                      ? last.citedEventIds.map((id) => <span key={id}>{id}</span>)
                      : "—"}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                    Recommended actions
                  </div>
                  <ul className="space-y-2">
                    {last.recommendedActions.map((a, i) => (
                      <li
                        key={`${a.kind}-${i}`}
                        className="rounded-md border border-border/80 bg-card/50 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs">{a.kind}</span>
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

                <div className="rounded-sm border border-border bg-background/50 px-3 py-2 text-[12px] text-muted-foreground">
                  {last.limitations.map((line, i) => (
                    <p key={i} className={i > 0 ? "mt-1" : undefined}>
                      {line}
                    </p>
                  ))}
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
              Approval queue (referral)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!pending.length && (
              <p className="text-muted-foreground">
                No pending referral steps. When triage recommends refer_to_hr_legal, it appears
                here for approve/reject.
              </p>
            )}
            {pending.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-2 rounded-md border border-border px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-mono text-xs">{p.action.kind}</div>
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
                      {p.status} · {p.action.kind}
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
              <p className="text-muted-foreground">Runs append case id, engine, and verdict.</p>
            )}
            {audit.map((e) => (
              <div key={e.id} className="rounded-md border border-border/70 px-2 py-1.5">
                <div className="flex flex-wrap gap-2 font-mono text-[10px] text-primary">
                  <span>{e.id}</span>
                  <span>{e.engine}</span>
                  <span>{e.verdict}</span>
                  <span>{e.caseId}</span>
                </div>
                <div className="mt-0.5 text-muted-foreground">{e.summary}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <p className="text-[11px] text-muted-foreground">
        Case files:{" "}
        <Link to="/converged" className="text-primary hover:underline">
          Converged cases
        </Link>
        . API: <code className="text-primary">POST /api/lp-triage</code>. Keys stay on the server
        (same env as SIEM triage).
      </p>
    </div>
  );
}
