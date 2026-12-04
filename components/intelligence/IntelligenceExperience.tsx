"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUp,
  BookOpenText,
  BriefcaseBusiness,
  Check,
  Clipboard,
  FileText,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { SafeMarkdown } from "./SafeMarkdown";
import type { ProviderSetupStatus } from "@/features/intelligence/provider";
import {
  recommendDivisions,
  type DivisionRecommendation,
} from "@/features/intelligence/recommendations";
import type { IntelligenceMessage, IntelligenceMode } from "@/features/intelligence/validation";
import { localeFromPathname } from "@/lib/i18n/locales";
import { usePathname } from "next/navigation";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: IntelligenceMode;
};

type RequestPayload = {
  mode: IntelligenceMode;
  messages: IntelligenceMessage[];
  locale?: "en" | "sw" | "fr" | "ar" | "pt" | "es";
};

type ApiFailure = {
  ok: false;
  error?: { code?: string; message?: string };
};

const MODES: readonly {
  id: IntelligenceMode;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { id: "chat", label: "Ask a question", icon: Sparkles },
  { id: "brief", label: "Project brief", icon: FileText },
  { id: "enquiry", label: "Enquiry draft", icon: BriefcaseBusiness },
];

const STARTER_PROMPTS = [
  "I want to build a small home. What should I plan first?",
  "I need help finding construction materials for a project.",
  "Help me organise an idea into a project brief.",
];

function makeMessageId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function toApiMessages(messages: readonly ChatMessage[]): IntelligenceMessage[] {
  const selected: ChatMessage[] = [];
  let totalCharacters = 0;
  for (const message of [...messages].reverse().slice(0, 12)) {
    if (totalCharacters + message.content.length > 11000) break;
    selected.push(message);
    totalCharacters += message.content.length;
  }
  return selected.reverse().map(({ role, content }) => ({ role, content }));
}

function formatRequestError(body: ApiFailure, status: number): string {
  const code = body.error?.code;
  if (code === "not-configured") {
    return "AI is not connected yet. Groq and a Meta Llama model must be configured by the site operator.";
  }
  if (code === "model-not-found") {
    return "GROQ_MODEL is not available to this Groq account. Choose an available Meta Llama model listed by Groq and update the server environment.";
  }
  if (code === "invalid-configuration") {
    return "The Groq provider settings are incomplete or invalid. Please try again later.";
  }
  if (code === "timeout") return "The provider took too long to respond. Please retry.";
  if (code === "invalid_response") {
    return "The provider returned an empty or incomplete answer. Please retry.";
  }
  if (status === 429 || body.error?.message?.includes("busy")) {
    return "The provider is busy. Please wait a moment and retry.";
  }
  return body.error?.message ?? "We could not get a response. Please retry.";
}

export function IntelligenceExperience({
  providerSetupStatus,
}: {
  providerSetupStatus: ProviderSetupStatus;
}) {
  const pathname = usePathname();
  const locale = localeFromPathname(pathname);
  const [mode, setMode] = useState<IntelligenceMode>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryPayload, setRetryPayload] = useState<RequestPayload | null>(null);
  const [confirmedDraftId, setConfirmedDraftId] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (!conversation) return;
    const nearBottom =
      conversation.scrollHeight - conversation.scrollTop - conversation.clientHeight < 140;
    if (nearBottom) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const recommendationsFor = (message: ChatMessage): DivisionRecommendation[] =>
    message.role === "user" ? recommendDivisions(message.content) : [];

  async function requestAssistant(payload: RequestPayload, newMessages: ChatMessage[]) {
    setLoading(true);
    setError(null);
    setRetryPayload(payload);
    setConfirmedDraftId(null);
    setCopyNotice(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const assistantId = makeMessageId();
    setMessages([...newMessages, { id: assistantId, role: "assistant", content: "", mode: payload.mode }]);

    try {
      const response = await fetch("/api/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ ...payload, locale, stream: true }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const result: unknown = await response.json().catch(() => null);
        const failure = result && typeof result === "object" ? (result as ApiFailure) : { ok: false as const };
        throw new Error(formatRequestError(failure, response.status));
      }
      if (!response.body) throw new Error("The provider returned an empty answer. Please retry.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamedText = "";
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const line = event.split("\n").find((item) => item.startsWith("data:"));
          if (!line) continue;
          let payloadData: unknown;
          try {
            payloadData = JSON.parse(line.slice(5).trim());
          } catch {
            continue;
          }
          if (!payloadData || typeof payloadData !== "object") continue;
          const eventData = payloadData as { type?: string; text?: string; code?: string; message?: string };
          if (eventData.type === "delta" && typeof eventData.text === "string") {
            streamedText += eventData.text;
            setMessages((current) => current.map((message) =>
              message.id === assistantId ? { ...message, content: streamedText } : message
            ));
          } else if (eventData.type === "error") {
            streamError = eventData.message ?? "The provider returned an empty answer. Please retry.";
          }
        }
      }

      if (streamError) throw new Error(streamError);
      if (!streamedText.trim()) throw new Error("The provider returned an empty answer. Please retry.");
      setRetryPayload(null);
    } catch (requestError) {
      if (controller.signal.aborted) {
        setMessages(newMessages);
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : "We could not get a response. Please retry."
      );
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading || content.length > 2000) return;

    const nextMessages = [
      ...messages,
      { id: makeMessageId(), role: "user" as const, content },
    ];
    setMessages(nextMessages);
    setInput("");
    await requestAssistant(
      { mode, messages: toApiMessages(nextMessages) },
      nextMessages
    );
  }

  async function retry() {
    if (!retryPayload || loading) return;
    await requestAssistant(retryPayload, messages);
  }

  function clearConversation() {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setError(null);
    setRetryPayload(null);
    setConfirmedDraftId(null);
    setCopyNotice(null);
  }

  async function copyDraft(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopyNotice("Draft copied to clipboard.");
      window.setTimeout(() => setCopyNotice(null), 2500);
    } catch {
      setCopyNotice("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="mb-6 max-w-3xl">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-blue">
          BuildCore Intelligence
        </p>
        <h1 className="mt-2 text-display-m font-semibold leading-tight text-black">
          Turn your idea into a practical next step.
        </h1>
        <p className="mt-3 text-[15px] leading-6 text-grey-medium">
          Get help understanding BuildCore&apos;s divisions, organising a project
          idea, or preparing a draft to review.
        </p>
      </header>

      {providerSetupStatus !== "configured" && (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-[6px] border border-[#E4A23C] bg-amber/10 p-4"
        >
          <BookOpenText className="mt-0.5 h-5 w-5 shrink-0 text-black" aria-hidden="true" />
          <div>
            <p className="font-semibold text-black">
              {providerSetupStatus === "not-configured"
                ? "Groq is not connected yet"
                : "Groq provider setup needs attention"}
            </p>
            <p className="mt-1 text-[14px] leading-5 text-grey-medium">
              {providerSetupStatus === "not-configured"
                ? "You can explore the experience, but AI replies are unavailable until the site operator configures Groq and an available Meta Llama model."
                : "The server-side provider configuration is incomplete. No request will be sent until it is corrected."}
            </p>
          </div>
        </div>
      )}

      <section
        aria-label="BuildCore Intelligence chat"
        className="overflow-hidden rounded-[8px] border border-[#E4E7EC] bg-white shadow-elevation-1"
      >
        <div className="flex flex-col gap-3 border-b border-[#E4E7EC] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Assistant task">
            {MODES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-[4px] border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue ${
                  mode === id
                    ? "border-blue bg-blue/10 text-black"
                    : "border-[#C9CDD3] bg-white text-grey-medium hover:bg-grey-light"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={clearConversation}
            disabled={loading || (messages.length === 0 && !error)}
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-[4px] px-3 text-[13px] font-medium text-grey-medium hover:bg-grey-light hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear conversation
          </button>
        </div>

        <div
          ref={conversationRef}
          className="max-h-[min(60vh,620px)] min-h-[360px] overflow-y-auto p-4 sm:p-6"
          role="log"
          aria-label="Conversation"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.length === 0 ? (
            <div className="mx-auto flex min-h-[320px] max-w-2xl flex-col justify-center">
              <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-blue/10 text-blue">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-[21px] font-semibold text-black">
                What are you working on?
              </h2>
              <p className="mt-2 max-w-xl text-[14px] leading-6 text-grey-medium">
                Share a challenge or early idea. I can help organise what you
                know, identify useful questions, and suggest a relevant BuildCore
                division based on transparent keyword matching.
              </p>
              <div className="mt-6 grid gap-2 sm:grid-cols-3">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="min-h-12 rounded-[4px] border border-[#E4E7EC] bg-white p-3 text-left text-[13px] leading-5 text-black transition-colors hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-6">
              {messages.map((message) => {
                const recommendations = recommendationsFor(message);
                return (
                  <article
                    key={message.id}
                    className={message.role === "user" ? "ml-4 sm:ml-16" : "mr-4 sm:mr-16"}
                  >
                    <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-grey-medium">
                      {message.role === "assistant" ? (
                        <Sparkles className="h-4 w-4 text-blue" aria-hidden="true" />
                      ) : null}
                      <span>{message.role === "user" ? "You" : "BuildCore Intelligence"}</span>
                      {message.mode === "brief" ? <span>· Project brief draft</span> : null}
                      {message.mode === "enquiry" ? <span>· Enquiry draft</span> : null}
                    </div>
                    <div
                      className={`rounded-[6px] p-4 sm:p-5 ${
                        message.role === "user"
                          ? "bg-grey-light"
                          : "border border-[#E4E7EC] bg-white"
                      }`}
                    >
                      {message.role === "user" ? (
                        <p className="whitespace-pre-wrap break-words text-[14px] leading-6 text-black">
                          {message.content}
                        </p>
                      ) : (
                        <>
                          {message.mode === "enquiry" && (
                            <p className="mb-4 rounded-[4px] bg-grey-light px-3 py-2 text-[13px] leading-5 text-black">
                              Local draft only. Review it carefully; nothing has
                              been sent to BuildCore.
                            </p>
                          )}
                          <SafeMarkdown content={message.content} />
                          {message.mode === "enquiry" && (
                            <label className="mt-4 flex cursor-pointer items-start gap-2 text-[13px] leading-5 text-grey-medium">
                              <input
                                type="checkbox"
                                checked={confirmedDraftId === message.id}
                                onChange={(event) =>
                                  setConfirmedDraftId(
                                    event.target.checked ? message.id : null
                                  )
                                }
                                className="mt-1 h-4 w-4 accent-[#0866FF]"
                              />
                              I have reviewed this draft and confirm it is ready
                              for me to copy. It has not been submitted.
                            </label>
                          )}
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              disabled={
                                message.mode === "enquiry" &&
                                confirmedDraftId !== message.id
                              }
                              onClick={() => void copyDraft(message)}
                              className="inline-flex min-h-10 items-center gap-2 rounded-[4px] border border-[#C9CDD3] px-3 text-[13px] font-medium text-black hover:bg-grey-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Clipboard className="h-4 w-4" aria-hidden="true" />
                              {message.mode === "brief"
                                ? "Copy brief"
                                : message.mode === "enquiry"
                                  ? "Copy reviewed draft"
                                  : "Copy response"}
                            </button>
                            {message.mode === "brief" && (
                              <span className="text-[12px] text-grey-medium">
                                Draft for your review
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                    {recommendations.length > 0 && (
                      <aside className="mt-3 rounded-[6px] border border-[#E4E7EC] bg-white p-3 sm:p-4">
                        <div className="flex items-center gap-2 text-[13px] font-semibold text-black">
                          <Lightbulb className="h-4 w-4 text-blue" aria-hidden="true" />
                          Divisions that may be relevant
                        </div>
                        <ul className="mt-2 space-y-2">
                          {recommendations.map((recommendation) => (
                            <li key={recommendation.divisionId} className="text-[13px] leading-5">
                              <Link
                                href={`/divisions/${recommendation.divisionId}`}
                                className="font-medium text-blue underline underline-offset-2"
                              >
                                {recommendation.name}
                              </Link>
                              <p className="mt-0.5 text-grey-medium">{recommendation.reason}</p>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-[12px] text-grey-medium">
                          Suggestions use matching words only. They do not confirm
                          listings, professional availability, or service fit.
                        </p>
                      </aside>
                    )}
                  </article>
                );
              })}
              {loading && (
                <div className="mr-4 flex items-center gap-2 text-[13px] text-grey-medium sm:mr-16">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-blue" aria-hidden="true" />
                  Waiting for the Llama provider…
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="border-t border-[#E4E7EC] p-4 sm:px-5">
          {error && (
            <div
              role="alert"
              className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-black bg-grey-light p-3 text-[13px]"
            >
              <p className="text-black">{error}</p>
              {retryPayload && (
                <button
                  type="button"
                  onClick={() => void retry()}
                  disabled={loading}
                  className="inline-flex min-h-10 items-center gap-2 rounded-[4px] px-3 font-semibold text-blue hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
          )}
          {copyNotice && (
            <p role="status" className="mb-2 flex items-center gap-2 text-[13px] text-grey-medium">
              <Check className="h-4 w-4 text-green" aria-hidden="true" />
              {copyNotice}
            </p>
          )}
          <form onSubmit={submit} className="mx-auto max-w-3xl">
            <label htmlFor="intelligence-message" className="sr-only">
              Describe what you need
            </label>
            <div className="flex items-end gap-2 rounded-[6px] border border-[#C9CDD3] bg-white p-2 focus-within:ring-2 focus-within:ring-blue focus-within:ring-offset-1">
              <textarea
                id="intelligence-message"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                maxLength={2000}
                rows={2}
                placeholder={
                  mode === "brief"
                    ? "Describe your idea or project…"
                    : mode === "enquiry"
                      ? "What service are you looking for?"
                      : "Tell me what you need help with…"
                }
                disabled={loading}
                className="max-h-40 min-h-[52px] flex-1 resize-y border-0 bg-transparent px-2 py-2 text-[16px] leading-6 text-black outline-none placeholder:text-grey-medium sm:text-[14px]"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length === 0}
                aria-label={loading ? "Waiting for response" : "Send message"}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] bg-blue text-white transition-colors hover:bg-[#0557DB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-grey-light disabled:text-grey-medium"
              >
                <ArrowUp className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-[12px] text-grey-medium">
              <span>Enter to send · Shift+Enter for a new line · {input.length}/2,000</span>
              <span>Conversation is temporary and not saved.</span>
            </div>
            <p className="mt-2 text-[12px] leading-5 text-grey-medium">
              AI drafts may be incomplete. Verify important details with qualified
              professionals. Do not share passwords, payment details, or sensitive
              personal information.
            </p>
          </form>
        </div>
      </section>
    </div>
  );
}
