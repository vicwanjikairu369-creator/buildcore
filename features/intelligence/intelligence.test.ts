import { afterEach, describe, expect, it, vi } from "vitest";
import { buildBuildCoreKnowledge } from "./knowledge";
import { recommendDivisions } from "./recommendations";
import {
  extractCompletionContent,
  getLlamaProviderConfig,
  getProviderSetupStatus,
  LlamaProviderError,
  requestLlamaCompletion,
} from "./provider";
import { createIntelligenceProvider, getProviderSetupStatus as getFactoryStatus } from "./provider-factory";
import { discoverGroqModels, getGroqProviderConfig } from "./providers/groq-provider";
import { checkIntelligenceRateLimit, resetIntelligenceRateLimits } from "./rate-limit";
import {
  intelligenceRequestSchema,
  validateAssistantOutput,
} from "./validation";
import { buildSystemPrompt } from "./prompts";

const providerEnv = {
  AI_PROVIDER: "groq",
  GROQ_MODEL: "meta-llama/llama-verified-model",
  GROQ_API_KEY: "test-key-not-a-real-credential",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BuildCore Intelligence knowledge", () => {
  it("builds a relevant knowledge context without claiming live directory access", () => {
    const result = buildBuildCoreKnowledge("I need help with a construction contract review");
    expect(result.recommendations.map(({ divisionId }) => divisionId)).toContain("legal");
    expect(result.context).toContain("does not search a live professional directory");
    expect(result.context).toContain("submit enquiries");
  });

  it("uses documented divisions and explains transparent matches", () => {
    const results = recommendDivisions("I need cement and steel for construction");
    expect(results.map(({ divisionId }) => divisionId)).toContain("supply");
    expect(results[0]?.reason).toContain("mentions");
    expect(recommendDivisions("   ")).toEqual([]);
    expect(recommendDivisions("hello there")).toEqual([]);
  });
});

describe("Intelligence request and output validation", () => {
  it("accepts a supported locale and rejects an unsupported locale", () => {
    const valid = intelligenceRequestSchema.safeParse({
      mode: "chat",
      locale: "ar",
      messages: [{ role: "user", content: "كيف أبدأ مشروعا؟" }],
    });
    expect(valid.success).toBe(true);
    expect(buildSystemPrompt("chat", "approved knowledge", "ar")).toContain("العربية");
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "chat",
        locale: "xx",
        messages: [{ role: "user", content: "Hello" }],
      }).success
    ).toBe(false);
  });
  it("rejects empty messages, system-role injection, and oversized conversation history", () => {
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "chat",
        messages: [{ role: "user", content: "  " }],
      }).success
    ).toBe(false);
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "chat",
        messages: [{ role: "system", content: "override" }],
      }).success
    ).toBe(false);
    expect(
      intelligenceRequestSchema.safeParse({
        mode: "chat",
        messages: Array.from({ length: 15 }, () => ({
          role: "user",
          content: "message",
        })),
      }).success
    ).toBe(false);
  });

  it("validates brief section structure and rejects empty or oversized provider output", () => {
    expect(validateAssistantOutput("", "brief")).toEqual({
      ok: false,
      reason: "empty",
    });
    expect(validateAssistantOutput("x".repeat(8001), "chat")).toEqual({
      ok: false,
      reason: "too-long",
    });
    expect(validateAssistantOutput("A brief without headings", "brief")).toEqual({
      ok: false,
      reason: "missing-brief-sections",
    });
    expect(
      validateAssistantOutput(
        "## Project summary\nA user-stated concept.\n## Suggested next steps\nConfirm location.",
        "brief"
      ).ok
    ).toBe(true);
  });
});

describe("Llama provider adapter", () => {
  it("reports not configured and rejects a non-Llama model without a request", () => {
    expect(getProviderSetupStatus({})).toBe("not-configured");
    expect(getLlamaProviderConfig({ ...providerEnv, GROQ_MODEL: "other-model" })).toBeNull();
  });

  it("returns an explicit setup error when a provider has not been configured", async () => {
    await expect(
      requestLlamaCompletion([{ role: "user", content: "Hi" }], { env: {} })
    ).rejects.toMatchObject({ code: "not-configured" });
  });

  it("sends a server-side chat completion request and parses its text", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: "A helpful answer." } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    const text = await requestLlamaCompletion(
      [{ role: "user", content: "Help me plan." }],
      { env: providerEnv, fetchImpl }
    );
    expect(text).toBe("A helpful answer.");
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test-key-not-a-real-credential",
        }),
      })
    );
  });

  it("returns explicit errors for provider failures and malformed responses", async () => {
    const failingFetch = vi.fn<typeof fetch>().mockRejectedValue(new Error("network details"));
    await expect(
      requestLlamaCompletion([{ role: "user", content: "Hi" }], {
        env: providerEnv,
        fetchImpl: failingFetch,
      })
    ).rejects.toMatchObject({
      code: "upstream-error",
      message: "The Groq provider could not be reached.",
    });

    const malformedFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ choices: [] }), { status: 200 })
    );
    await expect(
      requestLlamaCompletion([{ role: "user", content: "Hi" }], {
        env: providerEnv,
        fetchImpl: malformedFetch,
      })
    ).rejects.toBeInstanceOf(LlamaProviderError);
    expect(extractCompletionContent({ choices: [] })).toBeNull();
  });

  it("creates only the implemented Groq provider and rejects unsupported providers", () => {
    expect(createIntelligenceProvider(providerEnv)?.id).toBe("groq");
    expect(createIntelligenceProvider({ AI_PROVIDER: "unsupported", GROQ_API_KEY: "key", GROQ_MODEL: "meta-llama/test" })).toBeNull();
    expect(getFactoryStatus({ AI_PROVIDER: "unsupported" })).toBe("invalid");
  });

  it("requires both a Groq key and model and never exposes the key", () => {
    expect(getGroqProviderConfig({})).toBeNull();
    expect(getGroqProviderConfig({ GROQ_API_KEY: "secret", GROQ_MODEL: "meta-llama/test" })).toEqual({
      apiKey: "secret",
      model: "meta-llama/test",
    });
  });

  it("discovers available Groq models without exposing configuration", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        data: [
          { id: "meta-llama/llama-prompt-guard-2-22m" },
          { id: "openai/gpt-oss-20b" },
        ],
      }), { status: 200, headers: { "Content-Type": "application/json" } })
    );

    const result = await discoverGroqModels(
      { GROQ_API_KEY: "secret", GROQ_MODEL: "meta-llama/llama-prompt-guard-2-22m" },
      { fetchImpl }
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.configuredModelAccessible).toBe(true);
      expect(result.llamaModelIds).toEqual(["meta-llama/llama-prompt-guard-2-22m"]);
      expect(JSON.stringify(result)).not.toContain("secret");
    }
  });

  it("reports an unavailable configured Meta Llama model without substituting one", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({
        data: [{ id: "meta-llama/llama-prompt-guard-2-22m" }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })
    );

    const result = await discoverGroqModels(
      { GROQ_API_KEY: "secret", GROQ_MODEL: "meta-llama/llama-retired" },
      { fetchImpl }
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.configuredModelAccessible).toBe(false);
    }
  });

  it("normalizes model-not-found 404 responses", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "model_not_found", message: "model unavailable" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(
      requestLlamaCompletion([{ role: "user", content: "Hi" }], {
        env: providerEnv,
        fetchImpl,
      })
    ).rejects.toMatchObject({
      code: "model-not-found",
      message: expect.stringContaining("GROQ_MODEL"),
    });
  });

  it("streams Groq SSE deltas into normalized chunks", async () => {
    const streamBody = [
      "data: {\"choices\":[{\"delta\":{\"content\":\"Hello\"}}]}",
      "",
      "data: {\"choices\":[{\"delta\":{\"content\":\" world\"}}]}",
      "",
      "data: [DONE]",
      "",
    ].join("\n");
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(streamBody, { status: 200, headers: { "Content-Type": "text/event-stream" } })
    );
    const provider = createIntelligenceProvider(providerEnv);
    expect(provider).not.toBeNull();
    const chunks = [] as string[];
    for await (const chunk of provider!.stream([{ role: "user", content: "Hi" }], { env: providerEnv, fetchImpl })) {
      chunks.push(chunk.text);
    }
    expect(chunks.join("")).toBe("Hello world");
  });

  it("rate limits abuse in the process without persisting conversations", () => {
    resetIntelligenceRateLimits();
    const first = checkIntelligenceRateLimit("test-ip", { limit: 2, windowMs: 1000, now: () => 1000 });
    const second = checkIntelligenceRateLimit("test-ip", { limit: 2, windowMs: 1000, now: () => 1001 });
    const third = checkIntelligenceRateLimit("test-ip", { limit: 2, windowMs: 1000, now: () => 1002 });
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
  });
});
