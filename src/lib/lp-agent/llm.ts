/**
 * LP triage LLM client (server-only).
 * Reuses the same env keys as SIEM triage (GEMINI_API_KEY / TRIAGE_LLM_*).
 * Never import secrets into the browser bundle — call via /api/lp-triage only.
 */

import { readLlmConfig, parseModelJson, type LlmConfig } from "../agent/llm.ts";
import { INDICATOR_DISCLAIMER } from "../converged/evidence.ts";
import { LP_PROMPT_VERSION } from "./triage.ts";
import { validateLpTriageResult } from "./schema.ts";
import type { LpTriageResult } from "./types.ts";

export { llmAvailable, llmProviderLabel } from "../agent/llm.ts";

const LP_SYSTEM_PROMPT = `You are an LP (loss prevention) case triage analyst for the Blackridge converged lab (synthetic Meridian Capital retail only).

Hard rules:
1. Use ONLY the provided case context, detection leads, and cited event ids. Do not invent event IDs.
2. Items are investigative LEADS and indicators only. Never state that a person committed fraud, theft, or policy violations. Never assign intent or guilt.
3. Referral language is process-only: refer_to_hr_legal means "refer the indicator package per policy," not a determination.
4. refer_to_hr_legal MUST set requiresApproval: true.
5. If evidence packages are empty, prefer preserve_evidence before any referral-leaning verdict.
6. If the case is a designed false-positive inventory night (legitimate-night), prefer close_benign only after noting calendar/work-order validation.
7. If signals are mixed or weak, use needs_human and escalated true.
8. Respond with a single JSON object only (no markdown fences):
{
  "caseId": string,
  "verdict": "investigate" | "refer_package" | "close_benign" | "needs_human",
  "confidence": number 0-1,
  "summary": string,
  "citedEventIds": string[],
  "recommendedActions": [{ "kind": "...", "rationale": string, "requiresApproval": boolean }],
  "limitations": string[],
  "escalated": boolean,
  "escalationReason"?: string
}
kind is one of: investigate, preserve_evidence, request_camera_context, refer_to_hr_legal, close_benign, monitor.
Always include at least one limitation about synthetic/lab data and lead-only language.`;

export type LpLlmContext = {
  caseId: string;
  title: string;
  summary: string;
  findings: string[];
  citedEventIds: string[];
  evidenceCount: number;
  scenarioStory: string[];
  expectedDisposition?: string;
  detectionTranscript: string;
};

function buildUserMessage(ctx: LpLlmContext): string {
  return [
    `caseId: ${ctx.caseId}`,
    `title: ${ctx.title}`,
    `caseSummary: ${ctx.summary}`,
    `evidencePackagesOnFile: ${ctx.evidenceCount}`,
    ctx.expectedDisposition
      ? `labExpectedDisposition (training only, not ground truth for production): ${ctx.expectedDisposition}`
      : "",
    "",
    "### Findings (leads)",
    ctx.findings.length ? ctx.findings.map((f) => `- ${f}`).join("\n") : "(none)",
    "",
    "### Cited event ids (allowed citations)",
    ctx.citedEventIds.length ? ctx.citedEventIds.join(", ") : "(none)",
    "",
    "### Detection transcript",
    ctx.detectionTranscript || "(no detection hits)",
    "",
    "### Scenario narrative (training context only)",
    ctx.scenarioStory.map((s, i) => `${i + 1}. ${s}`).join("\n") || "(none)",
    "",
    `Always honor: ${INDICATOR_DISCLAIMER}`,
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

export async function callLpLlmTriage(
  ctx: LpLlmContext,
  config: LlmConfig | null = readLlmConfig(),
): Promise<LpTriageResult> {
  if (!config) throw new Error("LLM config unavailable");

  const user = buildUserMessage(ctx);
  const content =
    config.provider === "gemini"
      ? await callGeminiLp(config, user)
      : await callOpenAiLp(config, user);

  const parsed = parseModelJson(content);
  const validated = validateLpTriageResult({
    ...(parsed as object),
    caseId: ctx.caseId,
    promptVersion: `lp_llm_${config.provider}_${LP_PROMPT_VERSION}`,
    engine: "llm",
  });

  if (!validated.ok || !validated.value) {
    throw new Error(
      `LP LLM schema invalid: ${validated.issues.map((i) => i.message).join("; ")}`,
    );
  }

  const result = validated.value;
  // Force citation subset of allowed ids
  const allowed = new Set(ctx.citedEventIds);
  result.citedEventIds = result.citedEventIds.filter((id) => allowed.has(id));
  if (!result.limitations.length) {
    result.limitations = [
      INDICATOR_DISCLAIMER,
      "LLM assist over synthetic lab cases — not a production LP model.",
    ];
  }
  return result;
}

async function callOpenAiLp(config: LlmConfig, user: string): Promise<string> {
  const url = `${config.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: LP_SYSTEM_PROMPT },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`LP LLM HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content ?? "";
  if (!content) throw new Error("LP LLM returned empty content");
  return content;
}

const GEMINI_NATIVE_BASE = "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_OPENAI_BASE =
  "https://generativelanguage.googleapis.com/v1beta/openai";

async function callGeminiLp(config: LlmConfig, user: string): Promise<string> {
  try {
    return await callOpenAiLp(
      {
        ...config,
        baseUrl: config.baseUrl.includes("googleapis.com")
          ? config.baseUrl
          : GEMINI_OPENAI_BASE,
      },
      user,
    );
  } catch (err) {
    const url = `${GEMINI_NATIVE_BASE}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: LP_SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      const primary = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Gemini native HTTP ${res.status}: ${body.slice(0, 160)} (openai-compat failed: ${primary.slice(0, 80)})`,
      );
    }
    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!text) throw new Error("Gemini returned empty content");
    return text;
  }
}
