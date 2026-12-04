import type {
  AICompletion,
  AIProvider,
  AIUsage,
  ProviderSetupStatus,
} from "../provider-interface";
import { AIProviderError } from "../provider-interface";

export const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";

export type GroqModelDiscovery =
  | {
      readonly ok: true;
      readonly modelIds: readonly string[];
      readonly llamaModelIds: readonly string[];
      readonly configuredModel: string;
      readonly configuredModelAccessible: boolean;
    }
  | {
      readonly ok: false;
      readonly code: "not-configured" | "invalid-configuration" | "authentication-failed" | "upstream-error";
    };

export interface GroqProviderConfig {
  readonly apiKey: string;
  readonly model: string;
}

export function getGroqProviderConfig(
  env: Record<string, string | undefined> = process.env
): GroqProviderConfig | null {
  const apiKey = env.GROQ_API_KEY?.trim();
  const model = env.GROQ_MODEL?.trim();
  if (!apiKey || !model) return null;
  if (!/llama/i.test(model)) return null;
  return { apiKey, model };
}

export async function discoverGroqModels(
  env: Record<string, string | undefined> = process.env,
  options: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {}
): Promise<GroqModelDiscovery> {
  const config = getGroqProviderConfig(env);
  if (!config) {
    const status = getGroqProviderSetupStatus(env);
    return {
      ok: false,
      code: status === "not-configured" ? "not-configured" : "invalid-configuration",
    };
  }

  let response: Response;
  try {
    const timeoutSignal = AbortSignal.timeout(15000);
    const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
    response = await (options.fetchImpl ?? fetch)(GROQ_MODELS_URL, {
      method: "GET",
      headers: { Authorization: `Bearer ${config.apiKey}` },
      signal,
    });
  } catch {
    return { ok: false, code: "upstream-error" };
  }

  if (response.status === 401 || response.status === 403) {
    return { ok: false, code: "authentication-failed" };
  }
  if (!response.ok) return { ok: false, code: "upstream-error" };

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, code: "upstream-error" };
  }

  const data = payload && typeof payload === "object" ? (payload as { data?: unknown }).data : undefined;
  if (!Array.isArray(data)) return { ok: false, code: "upstream-error" };
  const modelIds = data
    .map((row) => row && typeof row === "object" ? (row as { id?: unknown }).id : undefined)
    .filter((id): id is string => typeof id === "string" && id.length > 0)
    .sort();
  const llamaModelIds = modelIds.filter((id) => /llama/i.test(id)).sort();

  return {
    ok: true,
    modelIds,
    llamaModelIds,
    configuredModel: config.model,
    configuredModelAccessible: modelIds.includes(config.model),
  };
}

export function getGroqProviderSetupStatus(
  env: Record<string, string | undefined> = process.env
): ProviderSetupStatus {
  const hasKey = Boolean(env.GROQ_API_KEY?.trim());
  const hasModel = Boolean(env.GROQ_MODEL?.trim());
  if (!hasKey && !hasModel) return "not-configured";
  return getGroqProviderConfig(env) ? "configured" : "invalid";
}

export function createGroqProvider(
  env: Record<string, string | undefined> = process.env
): AIProvider {
  const config = getGroqProviderConfig(env);

  return {
    id: "groq",
    model: config?.model ?? "",
    async healthCheck(options) {
      const activeConfig = getGroqProviderConfig(options?.env ?? env);
      if (!activeConfig) {
        const status = getGroqProviderSetupStatus(options?.env ?? env);
        return status === "configured" ? "ready" : status;
      }
      return "ready";
    },
    async complete(messages, options = {}) {
      const activeConfig = getGroqProviderConfig(options.env ?? env);
      if (!activeConfig) throw setupError(options.env ?? env);

      const timeoutSignal = AbortSignal.timeout(30000);
      const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
      let response: Response;
      try {
        response = await (options.fetchImpl ?? fetch)(GROQ_CHAT_COMPLETIONS_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${activeConfig.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: activeConfig.model,
            messages,
            temperature: options.temperature ?? 0.3,
            max_tokens: options.maxTokens ?? 1200,
            stream: false,
          }),
          signal,
        });
      } catch (error) {
        throw requestError(error, options.signal);
      }

      return normalizeResponse(response);
    },
    async *stream(messages, options = {}) {
      const activeConfig = getGroqProviderConfig(options.env ?? env);
      if (!activeConfig) throw setupError(options.env ?? env);

      const timeoutSignal = AbortSignal.timeout(30000);
      const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
      let response: Response;
      try {
        response = await (options.fetchImpl ?? fetch)(GROQ_CHAT_COMPLETIONS_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${activeConfig.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: activeConfig.model,
            messages,
            temperature: options.temperature ?? 0.3,
            max_tokens: options.maxTokens ?? 1200,
            stream: true,
          }),
          signal,
        });
      } catch (error) {
        throw requestError(error, options.signal);
      }

      if (!response.ok) throw await normalizedHttpError(response);
      if (!response.body) throw new AIProviderError("invalid-response", "The Groq provider returned no stream.", "groq");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const payload = parseSseLine(line);
            if (!payload) continue;
            const text = extractStreamText(payload);
            if (text) yield { text };
            const usage = extractUsage(payload);
            if (usage) yield { text: "", usage };
          }
        }
        if (buffer.trim()) {
          const payload = parseSseLine(buffer);
          if (payload) {
            const text = extractStreamText(payload);
            if (text) yield { text };
          }
        }
      } catch (error) {
        throw requestError(error, options.signal);
      } finally {
        reader.releaseLock();
      }
    },
  };
}

async function normalizeResponse(response: Response): Promise<AICompletion> {
  if (!response.ok) throw await normalizedHttpError(response);
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AIProviderError("invalid-response", "The Groq provider returned an unreadable response.", "groq");
  }

  const text = extractCompletionText(payload);
  if (!text) throw new AIProviderError("invalid-response", "The Groq provider returned an invalid response.", "groq");
  return { text, usage: extractUsage(payload) };
}

async function normalizedHttpError(response: Response): Promise<AIProviderError> {
  if (response.status === 429) {
    return new AIProviderError("rate-limited", "The Groq provider is busy. Please wait and retry.", "groq");
  }
  if (response.status === 401 || response.status === 403) {
    return new AIProviderError("invalid-configuration", "The Groq provider rejected the server configuration.", "groq");
  }
  if (response.status === 404) {
    let body: unknown = null;
    try {
      body = await response.clone().json();
    } catch {}
    const text = JSON.stringify(body).toLowerCase();
    if (text.includes("model") && text.includes("not_found")) {
      return new AIProviderError(
        "model-not-found",
        "GROQ_MODEL is not available to this account. Update GROQ_MODEL in the server environment with a Meta Llama model listed by Groq.",
        "groq"
      );
    }
  }
  return new AIProviderError("upstream-error", "The Groq provider could not complete this request.", "groq");
}

function setupError(env: Record<string, string | undefined>): AIProviderError {
  const status = getGroqProviderSetupStatus(env);
  return status === "invalid"
    ? new AIProviderError("invalid-configuration", "The Groq provider settings are incomplete or invalid.", "groq")
    : new AIProviderError("not-configured", "BuildCore Intelligence is not connected to Groq yet.", "groq");
}

function requestError(error: unknown, callerSignal?: AbortSignal): AIProviderError {
  if (callerSignal?.aborted) {
    return new AIProviderError("cancelled", "The request was cancelled.", "groq");
  }
  if (error instanceof Error && error.name === "TimeoutError") {
    return new AIProviderError("timeout", "The Groq provider took too long to respond.", "groq");
  }
  return new AIProviderError("upstream-error", "The Groq provider could not be reached.", "groq");
}

export function extractCompletionText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return null;
  const message = (choices[0] as { message?: unknown }).message;
  if (!message || typeof message !== "object") return null;
  const content = (message as { content?: unknown }).content;
  return typeof content === "string" && content.trim() ? content : null;
}

export function extractStreamText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return null;
  const delta = (choices[0] as { delta?: unknown }).delta;
  if (!delta || typeof delta !== "object") return null;
  const content = (delta as { content?: unknown }).content;
  return typeof content === "string" ? content : null;
}

export function extractUsage(payload: unknown): AIUsage | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const usage = (payload as { usage?: unknown }).usage;
  if (!usage || typeof usage !== "object") return undefined;
  const usageRow = usage as Record<string, unknown>;
  const promptTokens = typeof usageRow.prompt_tokens === "number" ? usageRow.prompt_tokens : undefined;
  const completionTokens = typeof usageRow.completion_tokens === "number" ? usageRow.completion_tokens : undefined;
  const totalTokens = typeof usageRow.total_tokens === "number" ? usageRow.total_tokens : undefined;
  return promptTokens === undefined && completionTokens === undefined && totalTokens === undefined
    ? undefined
    : { promptTokens, completionTokens, totalTokens };
}

function parseSseLine(line: string): unknown | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const data = trimmed.slice(5).trim();
  if (!data || data === "[DONE]") return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}
