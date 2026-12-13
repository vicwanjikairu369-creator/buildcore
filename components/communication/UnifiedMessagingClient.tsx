"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

interface Conversation {
  id: string;
  type: "direct" | "group";
  title: string;
  unreadCount: number;
  latestMessageText?: string;
  latestMessageAt?: string;
  participants: readonly { userId: string; role: string; status: string }[];
}

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  parentMessageId?: string;
  createdAt: string;
  deletedAt?: string;
  attachments: readonly { id: string; originalFilename: string; mimeType: string }[];
}

export function UnifiedMessagingClient({ currentUserId }: { currentUserId: string }) {
  const [conversations, setConversations] = useState<readonly Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<readonly Message[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState("");

  const loadConversations = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const response = await fetch(`/api/messages/conversations?${params}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not load conversations.");
      setConversations(result.data ?? []);
      if (!selectedId && result.data?.length) setSelectedId(result.data[0].id);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load conversations.");
    } finally {
      setLoading(false);
    }
  }, [search, selectedId]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    setMessagesLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/messages/conversations/${conversationId}/messages`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not load messages.");
      setMessages(result.data ?? []);
      await fetch(`/api/messages/conversations/${conversationId}/read`, { method: "POST" });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load messages.");
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    void loadMessages(selectedId);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    if (!selectedId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`messages:${selectedId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${selectedId}` },
        () => void loadMessages(selectedId)
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedId, loadMessages]);

  async function createConversation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const kind = String(form.get("kind"));
    const body: Record<string, unknown> = {
      kind,
      participantIds: [String(form.get("participantId"))].filter(Boolean),
      contextType: form.get("contextType") || undefined,
      contextId: form.get("contextId") || undefined,
    };
    if (kind === "group") body.title = form.get("title");
    setError("");
    const response = await fetch("/api/messages/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create the conversation.");
      return;
    }
    formElement.reset();
    setSelectedId(result.data.id);
    await loadConversations();
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const content = String(form.get("content") ?? "").trim();
    const file = form.get("file");
    if (!content && !(file instanceof File)) return;
    setError("");
    const response = await fetch(`/api/messages/conversations/${selectedId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: content || "Shared an attachment",
        idempotencyKey: crypto.randomUUID(),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not send the message.");
      return;
    }
    if (file instanceof File && file.size > 0) {
      const attachmentForm = new FormData();
      attachmentForm.set("file", file);
      const attachmentResponse = await fetch(
        `/api/messages/conversations/${selectedId}/attachments?messageId=${result.data.id}`,
        { method: "POST", body: attachmentForm }
      );
      const attachmentResult = await attachmentResponse.json();
      if (!attachmentResponse.ok) setError(attachmentResult.error?.message ?? "Message sent, but the attachment failed.");
    }
    formElement.reset();
    await loadMessages(selectedId);
  }

  async function downloadAttachment(attachmentId: string) {
    if (!selectedId) return;
    setError("");
    const response = await fetch(`/api/messages/conversations/${selectedId}/attachments?attachmentId=${attachmentId}`);
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not create a secure download.");
      return;
    }
    window.open(result.data.url, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="min-h-[65vh] bg-[#F2F4F7] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#65676B]">Communication</p>
          <h1 className="mt-2 text-3xl font-semibold">Messages</h1>
        </header>

        {error && <p role="alert" className="mb-4 rounded-md border border-[#D92D20]/30 bg-white px-4 py-3 text-sm text-[#D92D20]">{error}</p>}

        <div className="grid min-h-[38rem] gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <aside className="rounded-md border border-[#E4E7EC] bg-white p-4">
            <div className="flex gap-2">
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" className="min-w-0 flex-1 rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" />
              <button type="button" onClick={() => void loadConversations()} className="rounded-md border border-[#0866FF] px-3 text-sm font-semibold text-[#0866FF]">Search</button>
            </div>
            <form onSubmit={createConversation} className="mt-4 grid gap-2 border-b border-[#E4E7EC] pb-4">
              <label className="grid gap-1 text-xs font-medium text-[#65676B]">Type<select name="kind" defaultValue="direct" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="direct">Direct</option><option value="group">Group</option></select></label>
              <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title (group)<input name="title" maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
              <label className="grid gap-1 text-xs font-medium text-[#65676B]">Participant user ID<input name="participantId" required pattern="[0-9a-fA-F-]{36}" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
              <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Create</button>
            </form>
            {loading ? (
              <p role="status" className="mt-4 text-sm text-[#65676B]">Loading conversations…</p>
            ) : conversations.length === 0 ? (
              <p className="mt-4 text-sm text-[#65676B]">No conversations yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E4E7EC]">{conversations.map((conversation) => (
                <li key={conversation.id}>
                  <button type="button" onClick={() => setSelectedId(conversation.id)} className={`w-full px-2 py-3 text-left ${selectedId === conversation.id ? "bg-[#EAF1FF]" : "hover:bg-[#F8F9FB]"}`}>
                    <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{conversation.title}</p>{conversation.unreadCount > 0 && <span className="rounded-full bg-[#0866FF] px-2 py-0.5 text-[10px] font-semibold text-white">{conversation.unreadCount}</span>}</div>
                    {conversation.latestMessageText && <p className="mt-1 line-clamp-1 text-xs text-[#65676B]">{conversation.latestMessageText}</p>}
                  </button>
                </li>
              ))}</ul>
            )}
          </aside>

          <section className="flex min-h-[38rem] flex-col rounded-md border border-[#E4E7EC] bg-white">
            {messagesLoading ? (
              <p role="status" className="m-auto text-sm text-[#65676B]">Loading messages…</p>
            ) : !selectedId ? (
              <p className="m-auto text-sm text-[#65676B]">Select a conversation.</p>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {messages.length === 0 ? (
                    <p className="py-12 text-center text-sm text-[#65676B]">No messages yet.</p>
                  ) : messages.map((message) => (
                    <article key={message.id} className={`max-w-[85%] rounded-md px-3 py-2 ${message.senderId === currentUserId ? "ml-auto bg-[#EAF1FF]" : "bg-[#F2F4F7]"}`}>
                      <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                      {message.attachments.map((attachment) => (
                        <button key={attachment.id} type="button" onClick={() => downloadAttachment(attachment.id)} className="mt-2 block text-xs font-semibold text-[#0866FF]">{attachment.originalFilename}</button>
                      ))}
                      <time className="mt-1 block text-[10px] text-[#65676B]" dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
                    </article>
                  ))}
                </div>
                <form onSubmit={sendMessage} className="grid gap-2 border-t border-[#E4E7EC] p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <label className="sr-only" htmlFor="message-content">Message</label>
                  <input id="message-content" name="content" maxLength={10000} className="rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" placeholder="Write a message" />
                  <label className="sr-only" htmlFor="message-file">Attachment</label>
                  <input id="message-file" name="file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip" className="max-w-[12rem] text-xs" />
                  <button className="rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">Send</button>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
