export type LlamaProviderConfig = {
  endpoint: string;
  model: string;
  apiKey: string;
};

export type ProviderSetupStatus = "not-configured" | "invalid" | "configured";

export type ProviderErrorCode =
  | "not-configured"
  | "invalid-configuration"
  | "timeout"
  | "cancelled"
  | "upstream-error"
  | "invalid-response";

export class LlamaProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    message: string
  ) {
    super(message);
    this.name = "LlamaProviderError";
  }
}

const ENDPOINT_ENV = "BUILDCORE_LLM_CHAT_COMPLETIONS_URL";
const MODEL_ENV = "BUILDCORE_LLM_MODEL";
const KEY_ENV = "BUILDCORE_LLM_API_KEY";

function isAllowedEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
    const secure = url.protocol === "https:";
    const localDevelopment = url.protocol === "http:" && localHosts.has(url.hostname);
    return (
      (secure || localDevelopment) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

export function getLlamaProviderConfig(
  env: Record<string, string | undefined> = process.env
): LlamaProviderConfig | null {
  const endpoint = env[ENDPOINT_ENV]?.trim();
  const model = env[MODEL_ENV]?.trim();
  const apiKey = env[KEY_ENV]?.trim();

  if (!endpoint || !model || !apiKey || !/llama/i.test(model) || !isAllowedEndpoint(endpoint)) {
    return null;
  }

  return { endpoint, model, apiKey };
}

export function getProviderSetupStatus(
  env: Record<string, string | undefined> = process.env
): ProviderSetupStatus {
  const values = [env[ENDPOINT_ENV], env[MODEL_ENV], env[KEY_ENV]];
  if (values.every((value) => !value?.trim())) return "not-configured";
  if (!getLlamaProviderConfig(env)) return "invalid";
  return "configured";
}

export async function requestLlamaCompletion(
  messages: readonly { role: "system" | "user" | "assistant"; content: string }[],
  options: {
    env?: Record<string, string | undefined>;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  } = {}
): Promise<string> {
  const config = getLlamaProviderConfig(options.env);
  if (!config) {
    const status = getProviderSetupStatus(options.env);
    if (status === "invalid") {
      throw new LlamaProviderError(
        "invalid-configuration",
        "The Llama provider settings are incomplete or invalid."
      );
    }
    throw new LlamaProviderError(
      "not-configured",
      "BuildCore Intelligence is not connected to a Llama provider yet."
    );
  }

  const timeoutSignal = AbortSignal.timeout(25000);
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutSignal])
    : timeoutSignal;

  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(config.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.3,
        max_tokens: 1200,
        stream: false,
      }),
      signal,
    });
  } catch (error) {
    if (options.signal?.aborted) {
      throw new LlamaProviderError("cancelled", "The request was cancelled.");
    }
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new LlamaProviderError(
        "timeout",
        "The Llama provider took too long to respond. Please try again."
      );
    }
    throw new LlamaProviderError(
      "upstream-error",
      "The Llama provider could not be reached. Please try again."
    );
  }

  if (!response.ok) {
    throw new LlamaProviderError(
      "upstream-error",
      response.status === 429
        ? "The Llama provider is busy. Please wait a moment and try again."
        : "The Llama provider could not complete this request. Please try again."
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new LlamaProviderError(
      "invalid-response",
      "The Llama provider returned an unreadable response."
    );
  }

  const content = extractCompletionContent(payload);
  if (content === null) {
    throw new LlamaProviderError(
      "invalid-response",
      "The Llama provider returned an invalid response."
    );
  }
  return content;
}

export function extractCompletionContent(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
    return null;
  }
  const message = (choices[0] as { message?: unknown }).message;
  if (!message || typeof message !== "object") return null;
  const content = (message as { content?: unknown }).content;
  return typeof content === "string" && content.trim() ? content : null;
}
