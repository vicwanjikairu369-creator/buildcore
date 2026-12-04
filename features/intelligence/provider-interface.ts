export type AIProviderId = "groq";
export type AIMessageRole = "system" | "user" | "assistant";

export interface AIMessage {
  readonly role: AIMessageRole;
  readonly content: string;
}

export interface AIUsage {
  readonly promptTokens?: number;
  readonly completionTokens?: number;
  readonly totalTokens?: number;
}

export interface AICompletion {
  readonly text: string;
  readonly usage?: AIUsage;
}

export interface AIStreamChunk {
  readonly text: string;
  readonly done?: boolean;
  readonly usage?: AIUsage;
}

export type AIProviderErrorCode =
  | "not-configured"
  | "invalid-configuration"
  | "timeout"
  | "cancelled"
  | "rate-limited"
  | "model-not-found"
  | "upstream-error"
  | "invalid-response";

export class AIProviderError extends Error {
  constructor(
    readonly code: AIProviderErrorCode,
    message: string,
    readonly providerId?: AIProviderId
  ) {
    super(message);
    this.name = "AIProviderError";
  }
}

export interface AIProviderRequestOptions {
  readonly env?: Record<string, string | undefined>;
  readonly fetchImpl?: typeof fetch;
  readonly signal?: AbortSignal;
  readonly maxTokens?: number;
  readonly temperature?: number;
}

export interface AIProvider {
  readonly id: AIProviderId;
  readonly model: string;
  healthCheck(options?: AIProviderRequestOptions): Promise<"ready" | "not-configured" | "invalid">;
  complete(messages: readonly AIMessage[], options?: AIProviderRequestOptions): Promise<AICompletion>;
  stream(messages: readonly AIMessage[], options?: AIProviderRequestOptions): AsyncIterable<AIStreamChunk>;
}

export type ProviderSetupStatus = "not-configured" | "invalid" | "configured";
