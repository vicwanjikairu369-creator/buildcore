import { NextRequest, NextResponse } from "next/server";
import { buildBuildCoreKnowledge } from "@/features/intelligence/knowledge";
import { LlamaProviderError, requestLlamaCompletion } from "@/features/intelligence/provider";
import { buildSystemPrompt } from "@/features/intelligence/prompts";
import {
  intelligenceRequestSchema,
  validateAssistantOutput,
} from "@/features/intelligence/validation";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BODY_BYTES = 24000;

function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

type ParsedBody =
  | { ok: true; value: unknown }
  | { ok: false; reason: "too-large" | "invalid-json" };

async function readJsonBody(request: NextRequest): Promise<ParsedBody> {
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, reason: "invalid-json" };

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, reason: "too-large" };
      }
      chunks.push(value);
    }

    const body = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, value: JSON.parse(new TextDecoder().decode(body)) as unknown };
  } catch {
    return { ok: false, reason: "invalid-json" };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, error: { code: "invalid_request", message: "The request is too large." } },
      413
    );
  }

  const body = await readJsonBody(request);
  if (!body.ok && body.reason === "too-large") {
    return jsonResponse(
      { ok: false, error: { code: "invalid_request", message: "The request is too large." } },
      413
    );
  }
  if (!body.ok) {
    return jsonResponse(
      { ok: false, error: { code: "invalid_request", message: "Send a valid JSON request." } },
      400
    );
  }

  const parsed = intelligenceRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: "invalid_request",
          message: parsed.error.issues[0]?.message ?? "The request is invalid.",
        },
      },
      400
    );
  }

  const { mode, messages, locale = "en" } = parsed.data;
  const latestUserMessage = [...messages].reverse().find(({ role }) => role === "user");
  if (!latestUserMessage) {
    return jsonResponse(
      { ok: false, error: { code: "invalid_request", message: "Enter a message to continue." } },
      400
    );
  }

  const knowledge = buildBuildCoreKnowledge(
    messages
      .filter(({ role }) => role === "user")
      .slice(-4)
      .map(({ content }) => content)
      .join("\n")
  );

  try {
    const completion = await requestLlamaCompletion(
      [
        { role: "system", content: buildSystemPrompt(mode, knowledge.context, locale) },
        ...messages,
      ],
      { signal: request.signal }
    );
    const output = validateAssistantOutput(completion, mode);
    if (!output.ok) {
      return jsonResponse(
        {
          ok: false,
          error: {
            code: "invalid_response",
            message: "The Llama provider returned an empty or incomplete response. Please retry.",
          },
        },
        502
      );
    }

    return jsonResponse({
      ok: true,
      text: output.text,
      recommendations: knowledge.recommendations,
    });
  } catch (error) {
    if (!(error instanceof LlamaProviderError)) throw error;

    const status =
      error.code === "not-configured" || error.code === "invalid-configuration"
        ? 503
        : error.code === "cancelled"
          ? 499
          : error.code === "invalid-response"
            ? 502
            : 503;
    return jsonResponse(
      { ok: false, error: { code: error.code, message: error.message } },
      status
    );
  }
}
