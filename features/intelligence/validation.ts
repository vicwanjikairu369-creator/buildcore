
import { z } from "zod";
import { locales } from "../../lib/i18n/locales";

export const INTELLIGENCE_MODES = ["chat", "brief", "enquiry"] as const;
export type IntelligenceMode = (typeof INTELLIGENCE_MODES)[number];

const messageSchema = z.discriminatedUnion("role", [
  z
    .object({
      role: z.literal("user"),
      content: z.string().trim().min(1).max(3000),
    })
    .strict(),
  z
    .object({
      role: z.literal("assistant"),
      content: z.string().trim().min(1).max(8000),
    })
    .strict(),
]);

export const intelligenceRequestSchema = z
  .object({
    mode: z.enum(INTELLIGENCE_MODES),
    messages: z.array(messageSchema).min(1).max(14),
    locale: z.enum(locales).optional(),
    stream: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine(({ messages }, context) => {
    const totalCharacters = messages.reduce(
      (total, message) => total + message.content.length,
      0
    );
    if (totalCharacters > 12000) {
      context.addIssue({
        code: "custom",
        message: "Conversation is too long. Clear it and start a new one.",
        path: ["messages"],
      });
    }

    if (messages[messages.length - 1]?.role !== "user") {
      context.addIssue({
        code: "custom",
        message: "The latest conversation message must be from the user.",
        path: ["messages"],
      });
    }
  });

export type IntelligenceRequest = z.infer<typeof intelligenceRequestSchema>;
export type IntelligenceMessage = z.infer<typeof messageSchema>;

export type ValidatedAssistantOutput =
  | { ok: true; text: string }
  | { ok: false; reason: "empty" | "too-long" | "missing-brief-sections" };

export function validateAssistantOutput(
  value: unknown,
  mode: IntelligenceMode
): ValidatedAssistantOutput {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { ok: false, reason: "empty" };
  }

  const text = value.trim();
  if (text.length > 8000) return { ok: false, reason: "too-long" };

  if (mode === "brief") {
    const hasSummary = /^#{0,3}\s*project summary\b/im.test(text);
    const hasNextSteps = /^#{0,3}\s*suggested next steps\b/im.test(text);
    if (!hasSummary || !hasNextSteps) {
      return { ok: false, reason: "missing-brief-sections" };
    }
  }

  return { ok: true, text };
}
