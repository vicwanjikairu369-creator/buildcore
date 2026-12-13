"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  ProjectAnnouncement,
  ProjectDiscussion,
  ProjectDocument,
  ProjectTask,
} from "@/features/projects/types";

interface CollaborationWorkspaceProps {
  projectId: string;
  announcements: readonly ProjectAnnouncement[];
  discussions: readonly ProjectDiscussion[];
  documents: readonly ProjectDocument[];
  tasks: readonly ProjectTask[];
  canManageAnnouncements: boolean;
  canManageDocuments: boolean;
  canParticipate: boolean;
}

export function CollaborationWorkspace({
  projectId,
  announcements,
  discussions,
  documents,
  tasks,
  canManageAnnouncements,
  canManageDocuments,
  canParticipate,
}: CollaborationWorkspaceProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [documentCategory, setDocumentCategory] = useState("");
  const [documentFolder, setDocumentFolder] = useState("");
  const [documentSearch, setDocumentSearch] = useState("");
  const [documentSort, setDocumentSort] = useState("newest");
  const [filteredDocuments, setFilteredDocuments] = useState(documents);

  async function callApi(path: string, method: "POST" | "PATCH", body: unknown) {
    setError("");
    setMessage("");
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "The request could not be completed.");
      return false;
    }
    setMessage("Updated.");
    router.refresh();
    return true;
  }

  async function createAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await callApi(`/api/projects/${projectId}/announcements`, "POST", {
      title: form.get("title"),
      body: form.get("body"),
      pinned: form.get("pinned") === "on",
    });
    if (created) formElement.reset();
  }

  async function createDiscussion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await callApi(`/api/projects/${projectId}/discussions`, "POST", {
      title: form.get("title"),
      taskId: form.get("taskId") || undefined,
    });
    if (created) formElement.reset();
  }

  async function sendMessage(conversationId: string, event: FormEvent<HTMLFormElement>, parentMessageId?: string) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const sent = await callApi(`/api/projects/${projectId}/discussions/${conversationId}/messages`, "POST", {
      content: form.get("content"),
      parentMessageId,
    });
    if (sent) formElement.reset();
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await fetch(`/api/projects/${projectId}/documents`, {
      method: "POST",
      body: form,
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "The document could not be uploaded.");
      return;
    }
    setMessage("Document uploaded.");
    formElement.reset();
    router.refresh();
  }

  async function downloadDocument(documentId: string, versionId?: string) {
    setError("");
    const params = new URLSearchParams({ download: "true" });
    if (versionId) params.set("versionId", versionId);
    const response = await fetch(`/api/projects/${projectId}/documents/${documentId}?${params}`);
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "A secure download could not be created.");
      return;
    }
    window.open(result.data.url, "_blank", "noopener,noreferrer");
  }

  function applyDocumentFilters() {
    const search = documentSearch.trim().toLowerCase();
    const next = [...documents].filter((document) =>
      (!documentCategory || document.category === documentCategory)
      && (!documentFolder || document.folder === documentFolder)
      && (!search || document.title.toLowerCase().includes(search) || document.originalFilename.toLowerCase().includes(search))
    );
    if (documentSort === "title") next.sort((a, b) => a.title.localeCompare(b.title));
    else if (documentSort === "oldest") next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    else next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    setFilteredDocuments(next);
  }

  const folders = Array.from(new Set(documents.map((document) => document.folder).filter((folder): folder is string => Boolean(folder))));

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Collaboration</h2>
          <p className="mt-1 text-sm text-[#65676B]">Discuss work, publish announcements and share project documents.</p>
        </div>
        {(message || error) && (
          <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>
            {error || message}
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <h3 className="font-semibold">Announcements</h3>
          {canManageAnnouncements && (
            <form onSubmit={createAnnouncement} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
              <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
              <label className="grid gap-1 text-xs font-medium text-[#65676B]">Message<textarea name="body" required maxLength={10000} rows={3} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
              <label className="flex items-center gap-2 text-xs font-medium text-[#65676B]"><input name="pinned" type="checkbox" /> Pin announcement</label>
              <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Publish</button>
            </form>
          )}
          {announcements.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-6 text-center text-sm text-[#65676B]">No announcements have been published.</p>
          ) : (
            <ul className="mt-3 space-y-2">{announcements.map((announcement) => (
              <li key={announcement.id} className="rounded-md border border-[#E4E7EC] p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{announcement.title}</p>
                  {announcement.pinned && <span className="rounded-full bg-[#FFF3C9] px-2 py-0.5 text-[10px] font-semibold text-[#8A5A00]">Pinned</span>}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#65676B]">{announcement.body}</p>
                <time className="mt-2 block text-xs text-[#65676B]" dateTime={announcement.createdAt}>{new Date(announcement.createdAt).toLocaleString()}</time>
              </li>
            ))}</ul>
          )}
        </section>

        <section>
          <h3 className="font-semibold">Discussions</h3>
          {canParticipate && (
            <form onSubmit={createDiscussion} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Discussion title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
              <label className="grid gap-1 text-xs font-medium text-[#65676B]">Task (optional)<select name="taskId" defaultValue="" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">Project discussion</option>{tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
              <button className="w-fit self-end rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Create discussion</button>
            </form>
          )}
          {discussions.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-6 text-center text-sm text-[#65676B]">No discussions have been started.</p>
          ) : (
            <ul className="mt-3 space-y-3">{discussions.map((discussion) => (
              <li key={discussion.id} className="rounded-md border border-[#E4E7EC] p-3">
                <p className="text-sm font-semibold">{discussion.title}</p>
                <div className="mt-2 max-h-48 space-y-2 overflow-y-auto">
                  {discussion.messages.length === 0 ? (
                    <p className="text-xs text-[#65676B]">No messages yet.</p>
                  ) : discussion.messages.map((item) => (
                    <div key={item.id} className="rounded-md bg-[#F8F9FB] px-3 py-2">
                      {item.parentMessageId && <p className="text-[10px] font-semibold uppercase text-[#65676B]">Reply</p>}
                      <p className="text-sm text-[#171717]">{item.content}</p>
                      <time className="mt-1 block text-[10px] text-[#65676B]" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                      {canParticipate && (
                        <form onSubmit={(event) => sendMessage(discussion.id, event, item.id)} className="mt-2 flex gap-2">
                          <label className="sr-only" htmlFor={`reply-${item.id}`}>Reply</label>
                          <input id={`reply-${item.id}`} name="content" required maxLength={10000} className="min-w-0 flex-1 rounded-md border border-[#D8DDE5] px-2 py-1 text-xs" placeholder="Reply" />
                          <button className="text-xs font-semibold text-[#0866FF]">Reply</button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
                {canParticipate && (
                  <form onSubmit={(event) => sendMessage(discussion.id, event)} className="mt-3 flex gap-2">
                    <label className="sr-only" htmlFor={`message-${discussion.id}`}>Message</label>
                    <input id={`message-${discussion.id}`} name="content" required maxLength={10000} className="min-w-0 flex-1 rounded-md border border-[#D8DDE5] px-3 py-2 text-sm" placeholder="Write a message" />
                    <button className="rounded-md border border-[#0866FF] px-3 py-2 text-xs font-semibold text-[#0866FF]">Send</button>
                  </form>
                )}
              </li>
            ))}</ul>
          )}
        </section>
      </div>

      <section className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-semibold">Document library</h3>
          <div className="flex flex-wrap gap-2">
            <input value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Search documents" className="h-9 rounded-md border border-[#D8DDE5] px-3 text-sm" />
            <select value={documentCategory} onChange={(event) => setDocumentCategory(event.target.value)} className="h-9 rounded-md border border-[#D8DDE5] px-2 text-sm"><option value="">All categories</option><option value="plan">Plan</option><option value="drawing">Drawing</option><option value="contract">Contract</option><option value="report">Report</option><option value="permit">Permit</option><option value="photo">Photo</option><option value="other">Other</option></select>
            <select value={documentFolder} onChange={(event) => setDocumentFolder(event.target.value)} className="h-9 rounded-md border border-[#D8DDE5] px-2 text-sm"><option value="">All folders</option>{folders.map((folder) => <option key={folder} value={folder}>{folder}</option>)}</select>
            <select value={documentSort} onChange={(event) => setDocumentSort(event.target.value)} className="h-9 rounded-md border border-[#D8DDE5] px-2 text-sm"><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="title">Title</option></select>
            <button type="button" onClick={applyDocumentFilters} className="h-9 rounded-md border border-[#0866FF] px-3 text-xs font-semibold text-[#0866FF]">Filter</button>
          </div>
        </div>
        {canManageDocuments && (
          <form onSubmit={uploadDocument} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Category<select name="category" defaultValue="other" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="plan">Plan</option><option value="drawing">Drawing</option><option value="contract">Contract</option><option value="report">Report</option><option value="permit">Permit</option><option value="photo">Photo</option><option value="other">Other</option></select></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Folder<input name="folder" maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">File<input name="file" type="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.txt,.csv,.zip" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2 lg:col-span-3">Description<textarea name="description" maxLength={3000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
            <button className="w-fit self-end rounded-md bg-[#0866FF] px-3 py-2 text-xs font-semibold text-white">Upload</button>
          </form>
        )}
        {filteredDocuments.length === 0 ? (
          <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-6 text-center text-sm text-[#65676B]">No documents match the current view.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-[#E4E7EC] text-xs uppercase text-[#65676B]"><th className="py-2">Document</th><th className="py-2">Category</th><th className="py-2">Folder</th><th className="py-2">Version</th><th className="py-2">Uploaded</th><th className="py-2">Action</th></tr></thead>
              <tbody>{filteredDocuments.map((document) => (
                <tr key={document.id} className="border-b border-[#E4E7EC] last:border-0">
                  <td className="py-3 pr-3"><p className="font-medium">{document.title}</p>{document.description && <p className="mt-1 max-w-sm text-xs text-[#65676B]">{document.description}</p>}</td>
                  <td className="py-3 pr-3">{document.category}</td>
                  <td className="py-3 pr-3">{document.folder ?? "—"}</td>
                  <td className="py-3 pr-3">v{document.currentVersion}</td>
                  <td className="py-3 pr-3 text-xs text-[#65676B]">{new Date(document.createdAt).toLocaleDateString()}</td>
                  <td className="py-3"><button type="button" onClick={() => downloadDocument(document.id)} className="text-xs font-semibold text-[#0866FF]">Download</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
