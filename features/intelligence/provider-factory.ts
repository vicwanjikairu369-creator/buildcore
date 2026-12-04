import type { AIProvider, ProviderSetupStatus } from "./provider-interface";
import { createGroqProvider, getGroqProviderSetupStatus } from "./providers/groq-provider";

export function getProviderSetupStatus(
  env: Record<string, string | undefined> = process.env
): ProviderSetupStatus {
  const provider = env.AI_PROVIDER?.trim().toLowerCase();
  if (!provider) return getGroqProviderSetupStatus(env);
  if (provider === "groq") return getGroqProviderSetupStatus(env);
  return "invalid";
}

export function createIntelligenceProvider(
  env: Record<string, string | undefined> = process.env
): AIProvider | null {
  const provider = env.AI_PROVIDER?.trim().toLowerCase();
  if (!provider || provider === "groq") {
    return createGroqProvider(env);
  }
  return null;
}
