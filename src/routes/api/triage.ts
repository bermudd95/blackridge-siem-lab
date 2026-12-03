/**
 * POST /api/triage — server-side triage endpoint.
 * Rate-limited. API keys never leave the server.
 */

import { createFileRoute } from "@tanstack/react-router";
import { ApprovalGate } from "@/lib/agent/approval";
import { globalAuditLog } from "@/lib/agent/audit";
import { llmAvailable } from "@/lib/agent/llm";
import { triageRateLimiter } from "@/lib/agent/rate-limit";
import { runServerTriage } from "@/lib/agent/server-triage";

export const Route = createFileRoute("/api/triage")({
  server: {
    handlers: {
      GET: async () => {
        return json({
          ok: true,
          llmConfigured: llmAvailable(),
          modes: ["rule_baseline", "recorded", "llm"],
          note: "POST { incidentId?, caseId?, withInjection?, preferLlm? }",
        });
      },
      POST: async ({ request }) => {
        const ip =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          "anon";

        const limit = triageRateLimiter.check(`triage:${ip}`);
        if (!limit.allowed) {
          return json(
            {
              error: "rate_limited",
              message: "Too many triage requests. Try again shortly.",
              resetMs: limit.resetMs,
            },
            429,
            { "Retry-After": String(Math.ceil(limit.resetMs / 1000)) },
          );
        }

        let body: {
          incidentId?: string;
          caseId?: string;
          withInjection?: boolean;
          preferLlm?: boolean;
        } = {};
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ error: "invalid_json" }, 400);
        }

        const out = await runServerTriage({
          incidentId: body.incidentId || undefined,
          caseId: body.caseId || undefined,
          withInjection: Boolean(body.withInjection),
          preferLlm: body.preferLlm !== false,
        });

        const gate = new ApprovalGate();
        const proposed = gate.propose(out.result.recommendedActions);

        const audit = globalAuditLog.append({
          caseId: body.caseId,
          incidentId: body.incidentId,
          promptVersion: out.result.promptVersion,
          engine: out.result.engine,
          toolCalls: out.toolCalls,
          result: out.result,
          citationCheck: out.citationCheck,
        });

        return json({
          result: out.result,
          citationOk: out.citationCheck.ok,
          hallucinatedIds: out.citationCheck.hallucinatedIds,
          proposed: proposed.map((p) => ({
            id: p.id,
            action: p.action,
            status: p.status,
          })),
          auditId: audit.id,
          mode: out.engineUsed,
          llmAttempted: out.llmAttempted,
          llmError: out.llmError,
          llmConfigured: llmAvailable(),
          rateLimitRemaining: limit.remaining,
        });
      },
    },
  },
});

function json(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
