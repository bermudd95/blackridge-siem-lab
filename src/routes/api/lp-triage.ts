/**
 * POST /api/lp-triage — server-side LP case triage.
 * Same rate limit / key handling pattern as SIEM /api/triage.
 */

import { createFileRoute } from "@tanstack/react-router";
import { triageRateLimiter } from "@/lib/agent/rate-limit";
import { llmAvailable } from "@/lib/lp-agent/llm";
import { runServerLpTriage } from "@/lib/lp-agent/server-triage";

export const Route = createFileRoute("/api/lp-triage")({
  server: {
    handlers: {
      GET: async () => {
        return json({
          ok: true,
          llmConfigured: llmAvailable(),
          modes: ["rule_baseline", "recorded", "llm"],
          note: "POST { caseId, caseSnapshot?, preferLlm? }",
        });
      },
      POST: async ({ request }) => {
        const ip =
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
          request.headers.get("x-real-ip") ||
          "anon";

        const limit = triageRateLimiter.check(`lp-triage:${ip}`);
        if (!limit.allowed) {
          return json(
            {
              error: "rate_limited",
              message: "Too many LP triage requests. Try again shortly.",
              resetMs: limit.resetMs,
            },
            429,
            { "Retry-After": String(Math.ceil(limit.resetMs / 1000)) },
          );
        }

        let body: {
          caseId?: string;
          caseSnapshot?: {
            id: string;
            title: string;
            summary: string;
            findings: string[];
            citedEventIds: string[];
            evidence: unknown[];
            scenarioId?: string;
          };
          preferLlm?: boolean;
        } = {};
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return json({ error: "invalid_json" }, 400);
        }

        if (!body.caseId || typeof body.caseId !== "string") {
          return json({ error: "caseId_required" }, 400);
        }

        const out = await runServerLpTriage({
          caseId: body.caseId,
          caseSnapshot: body.caseSnapshot as never,
          preferLlm: body.preferLlm !== false,
        });

        return json({
          result: out.result,
          engineUsed: out.engineUsed,
          llmAttempted: out.llmAttempted,
          llmError: out.llmError,
          llmConfigured: out.llmConfigured,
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
