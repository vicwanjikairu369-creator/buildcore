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
import {
  intelligenceRequestSchema,
  validateAssistantOutput,
} from "./validation";
import { buildSystemPrompt } from "./prompts";

const providerEnv = {
  BUILDCORE_LLM_CHAT_COMPLETIONS_URL: "https://llama.example.test/v1/chat/completions",
  BUILDCORE_LLM_MODEL: "meta-llama/llama-verified-model",
  BUILDCORE_LLM_API_KEY: "test-key-not-a-real-credential",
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
    expect(getLlamaProviderConfig({ ...providerEnv, BUILDCORE_LLM_MODEL: "other-model" })).toBeNull();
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
      providerEnv.BUILDCORE_LLM_CHAT_COMPLETIONS_URL,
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
      message: "The Llama provider could not be reached. Please try again.",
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
});
