export type { AIProviderErrorCode as ProviderErrorCode, ProviderSetupStatus } from "./provider-interface";
export { AIProviderError as LlamaProviderError } from "./provider-interface";

export type LlamaProviderConfig = {
  endpoint: string;
  model: string;
  apiKey: string;
};

export { getProviderSetupStatus } from "./provider-factory";
export { extractCompletionText as extractCompletionContent, discoverGroqModels } from "./providers/groq-provider";

export function getLlamaProviderConfig(
  env: Record<string, string | undefined> = process.env
): LlamaProviderConfig | null {
  const config = importGroqConfig(env);
  return config ? { endpoint: "https://api.groq.com/openai/v1/chat/completions", model: config.model, apiKey: config.apiKey } : null;
}

export async function requestLlamaCompletion(
  messages: readonly { role: "system" | "user" | "assistant"; content: string }[],
  options: {
    env?: Record<string, string | undefined>;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  } = {}
): Promise<string> {
  const { createIntelligenceProvider } = await import("./provider-factory");
  const provider = createIntelligenceProvider(options.env);
  if (!provider) {
    const { AIProviderError } = await import("./provider-interface");
    throw new AIProviderError("invalid-configuration", "The configured AI provider is not implemented.", undefined);
  }
  const result = await provider.complete(messages, options);
  return result.text;
}

function importGroqConfig(env: Record<string, string | undefined>) {
  const apiKey = env.GROQ_API_KEY?.trim();
  const model = env.GROQ_MODEL?.trim();
  if (!apiKey || !model || !/llama/i.test(model)) return null;
  return { apiKey, model };
}
