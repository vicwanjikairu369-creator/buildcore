import { NextRequest, NextResponse } from "next/server";
import { buildBuildCoreKnowledge } from "@/features/intelligence/knowledge";
import { AIProviderError } from "@/features/intelligence/provider-interface";
import { createIntelligenceProvider, getProviderSetupStatus } from "@/features/intelligence/provider-factory";
import { buildSystemPrompt } from "@/features/intelligence/prompts";
import { checkIntelligenceRateLimit } from "@/features/intelligence/rate-limit";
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
  const rateKey = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || "anonymous";
  const rateLimit = checkIntelligenceRateLimit(rateKey);
  if (!rateLimit.allowed) {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: "rate-limited",
          message: "Too many Intelligence requests. Please wait before retrying.",
        },
      },
      429
    );
  }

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

  const { mode, messages, locale = "en", stream } = parsed.data;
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

  const setupStatus = getProviderSetupStatus();
  if (setupStatus !== "configured") {
    return jsonResponse(
      {
        ok: false,
        error: {
          code: setupStatus === "not-configured" ? "not-configured" : "invalid-configuration",
          message: setupStatus === "not-configured"
            ? "BuildCore Intelligence is not connected to Groq yet."
            : "The Groq provider settings are incomplete or invalid.",
        },
      },
      503
    );
  }

  const provider = createIntelligenceProvider();
  if (!provider) {
    return jsonResponse(
      { ok: false, error: { code: "invalid-configuration", message: "The configured AI provider is not implemented." } },
      503
    );
  }

  const providerMessages = [
    { role: "system" as const, content: buildSystemPrompt(mode, knowledge.context, locale) },
    ...messages,
  ];

  try {
    if (stream) {
      const encoder = new TextEncoder();
      let collected = "";
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          try {
            for await (const chunk of provider.stream(providerMessages, { signal: request.signal, maxTokens: 1200 })) {
              if (chunk.text) {
                collected += chunk.text;
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "delta", text: chunk.text })}\n\n`));
              }
            }
            const output = validateAssistantOutput(collected, mode);
            if (!output.ok) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", code: "invalid_response", message: "The Groq provider returned an empty or incomplete response." })}\n\n`));
            } else {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done", recommendations: knowledge.recommendations })}\n\n`));
            }
            controller.close();
          } catch (error) {
            const providerError = error instanceof AIProviderError
              ? error
              : new AIProviderError("upstream-error", "The Groq provider could not complete this request.", "groq");
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", code: providerError.code, message: providerError.message })}\n\n`));
            controller.close();
          }
        },
        cancel() {
          request.signal.throwIfAborted();
        },
      });

      return new NextResponse(body, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const completion = await provider.complete(providerMessages, { signal: request.signal, maxTokens: 1200 });
    const output = validateAssistantOutput(completion.text, mode);
    if (!output.ok) {
      return jsonResponse(
        { ok: false, error: { code: "invalid_response", message: "The Groq provider returned an empty or incomplete response. Please retry." } },
        502
      );
    }

    return jsonResponse({ ok: true, text: output.text, recommendations: knowledge.recommendations, usage: completion.usage });
  } catch (error) {
    if (!(error instanceof AIProviderError)) throw error;

    const status =
      error.code === "not-configured" || error.code === "invalid-configuration" || error.code === "model-not-found" || error.code === "upstream-error"
        ? 503
        : error.code === "cancelled"
          ? 499
          : error.code === "rate-limited"
            ? 429
            : error.code === "invalid-response"
              ? 502
              : 503;
    return jsonResponse(
      { ok: false, error: { code: error.code, message: error.message } },
      status
    );
  }
}
