"use client";

import { useEffect, useState, type FormEvent } from "react";

interface FieldReport {
  id: string;
  reportDate: string;
  workCompleted: string;
  status: string;
  delays?: string;
}

interface Inspection {
  id: string;
  title: string;
  category: string;
  scheduledAt: string;
  status: string;
  outcome?: string;
}

interface FieldIssue {
  id: string;
  reference: string;
  title: string;
  priority: string;
  status: string;
  dueAt?: string;
}

interface FieldRisk {
  id: string;
  reference: string;
  description: string;
  likelihood: string;
  impact: string;
  status: string;
}

interface MaterialRequest {
  id: string;
  reference: string;
  category: string;
  description: string;
  quantity: number;
  unit: string;
  status: string;
}

export function FieldOperationsWorkspace({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const [reports, setReports] = useState<readonly FieldReport[]>([]);
  const [inspections, setInspections] = useState<readonly Inspection[]>([]);
  const [issues, setIssues] = useState<readonly FieldIssue[]>([]);
  const [risks, setRisks] = useState<readonly FieldRisk[]>([]);
  const [materials, setMaterials] = useState<readonly MaterialRequest[]>([]);
  const [costPosition, setCostPosition] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [reportsResponse, inspectionsResponse, issuesResponse, risksResponse, materialsResponse, costsResponse] = await Promise.all([
        fetch(`/api/projects/${projectId}/reports`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}/inspections`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}/issues`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}/risks`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}/materials`, { cache: "no-store" }),
        fetch(`/api/projects/${projectId}/costs`, { cache: "no-store" }),
      ]);
      const [reportsBody, inspectionsBody, issuesBody, risksBody, materialsBody, costsBody] = await Promise.all([
        reportsResponse.json(),
        inspectionsResponse.json(),
        issuesResponse.json(),
        risksResponse.json(),
        materialsResponse.json(),
        costsResponse.json(),
      ]);
      if (!reportsResponse.ok) throw new Error(reportsBody.error?.message ?? "Could not load reports.");
      if (!inspectionsResponse.ok) throw new Error(inspectionsBody.error?.message ?? "Could not load inspections.");
      if (!issuesResponse.ok) throw new Error(issuesBody.error?.message ?? "Could not load issues.");
      if (!risksResponse.ok) throw new Error(risksBody.error?.message ?? "Could not load risks.");
      if (!materialsResponse.ok) throw new Error(materialsBody.error?.message ?? "Could not load materials.");
      if (!costsResponse.ok) throw new Error(costsBody.error?.message ?? "Could not load cost position.");
      setReports(reportsBody.data ?? []);
      setInspections(inspectionsBody.data ?? []);
      setIssues(issuesBody.data ?? []);
      setRisks(risksBody.data ?? []);
      setMaterials(materialsBody.data ?? []);
      setCostPosition(costsBody.data ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load field operations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [projectId]);

  async function post(path: string, body: unknown) {
    setError("");
    setMessage("");
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error?.message ?? "Could not save field operations data.");
      return false;
    }
    setMessage("Field operations updated.");
    await load();
    return true;
  }

  async function createReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await post(`/api/projects/${projectId}/reports`, {
      reportDate: form.get("reportDate"),
      workCompleted: form.get("workCompleted"),
      workPlanned: form.get("workPlanned") || undefined,
      siteConditions: form.get("siteConditions") || undefined,
      delays: form.get("delays") || undefined,
      supervisorObservations: form.get("supervisorObservations") || undefined,
      status: form.get("status"),
    });
    if (created) formElement.reset();
  }

  async function createInspection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await post(`/api/projects/${projectId}/inspections`, {
      title: form.get("title"),
      category: form.get("category"),
      scheduledAt: new Date(String(form.get("scheduledAt"))).toISOString(),
      checklist: [],
    });
    if (created) formElement.reset();
  }

  async function createIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await post(`/api/projects/${projectId}/issues`, {
      title: form.get("title"),
      description: form.get("description"),
      category: form.get("category"),
      priority: form.get("priority"),
      location: form.get("location") || undefined,
    });
    if (created) formElement.reset();
  }

  async function createRisk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await post(`/api/projects/${projectId}/risks`, {
      description: form.get("description"),
      likelihood: form.get("likelihood"),
      impact: form.get("impact"),
      mitigationPlan: form.get("mitigationPlan") || undefined,
    });
    if (created) formElement.reset();
  }

  async function createMaterialRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await post(`/api/projects/${projectId}/materials`, {
      category: form.get("category"),
      description: form.get("description"),
      quantity: Number(form.get("quantity")),
      unit: form.get("unit"),
      requiredAt: form.get("requiredAt") ? new Date(String(form.get("requiredAt"))).toISOString() : undefined,
    });
    if (created) formElement.reset();
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Field operations</h2>
          <p className="mt-1 text-sm text-[#65676B]">Record authorized site reports, inspections, issues and risks.</p>
        </div>
        {(error || message) && <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>{error || message}</p>}
      </div>
      {loading ? (
        <p role="status" className="mt-5 text-sm text-[#65676B]">Loading field operations…</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <section>
            <h3 className="font-semibold">Daily site reports</h3>
            {canManage && (
              <form onSubmit={createReport} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Report date<input name="reportDate" type="date" required max={new Date().toISOString().slice(0, 10)} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Work completed<textarea name="workCompleted" required maxLength={10000} rows={3} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Work planned<textarea name="workPlanned" maxLength={10000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Site conditions<input name="siteConditions" maxLength={5000} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Delays<input name="delays" maxLength={5000} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Supervisor observations<textarea name="supervisorObservations" maxLength={5000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Status<select name="status" defaultValue="draft" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="draft">Draft</option><option value="submitted">Submitted</option></select></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Save report</button>
              </form>
            )}
            {reports.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No daily reports have been recorded.</p> : (
              <ul className="mt-3 space-y-2">{reports.map((report) => (
                <li key={report.id} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{report.reportDate} · {report.status}</p><p className="mt-1 text-sm text-[#65676B]">{report.workCompleted}</p>{report.delays && <p className="mt-1 text-xs text-[#D92D20]">Delay: {report.delays}</p>}</li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Inspections</h3>
            {canManage && (
              <form onSubmit={createInspection} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Category<input name="category" required maxLength={64} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Scheduled<input name="scheduledAt" type="datetime-local" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Schedule inspection</button>
              </form>
            )}
            {inspections.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No inspections have been scheduled.</p> : (
              <ul className="mt-3 space-y-2">{inspections.map((inspection) => (
                <li key={inspection.id} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{inspection.title}</p><p className="mt-1 text-xs text-[#65676B]">{inspection.category} · {inspection.status}{inspection.outcome ? ` · ${inspection.outcome}` : ""}</p><time className="mt-1 block text-xs text-[#65676B]" dateTime={inspection.scheduledAt}>{new Date(inspection.scheduledAt).toLocaleString()}</time></li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Issues</h3>
            {canManage && (
              <form onSubmit={createIssue} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Description<textarea name="description" required maxLength={5000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Category<input name="category" required maxLength={64} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Priority<select name="priority" defaultValue="medium" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Location<input name="location" maxLength={300} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Raise issue</button>
              </form>
            )}
            {issues.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No open issues have been recorded.</p> : (
              <ul className="mt-3 space-y-2">{issues.map((issue) => (
                <li key={issue.id} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{issue.reference} · {issue.title}</p><p className="mt-1 text-xs text-[#65676B]">{issue.priority} · {issue.status}</p></li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Risks</h3>
            {canManage && (
              <form onSubmit={createRisk} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Description<textarea name="description" required maxLength={5000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Likelihood<select name="likelihood" defaultValue="possible" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="unlikely">Unlikely</option><option value="possible">Possible</option><option value="likely">Likely</option><option value="almost_certain">Almost certain</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Impact<select name="impact" defaultValue="moderate" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="minor">Minor</option><option value="moderate">Moderate</option><option value="major">Major</option><option value="severe">Severe</option></select></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Mitigation<textarea name="mitigationPlan" maxLength={10000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Register risk</button>
              </form>
            )}
            {risks.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No risks have been registered.</p> : (
              <ul className="mt-3 space-y-2">{risks.map((risk) => (
                <li key={risk.id} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{risk.reference}</p><p className="mt-1 text-sm text-[#65676B]">{risk.description}</p><p className="mt-1 text-xs text-[#65676B]">{risk.likelihood} likelihood · {risk.impact} impact · {risk.status}</p></li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Material requests</h3>
            {canManage && (
              <form onSubmit={createMaterialRequest} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3">
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Category<input name="category" required maxLength={64} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Description<input name="description" required maxLength={5000} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Quantity<input name="quantity" type="number" required min="0.01" step="0.01" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Unit<input name="unit" required maxLength={40} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <label className="grid gap-1 text-xs font-medium text-[#65676B]">Required date<input name="requiredAt" type="datetime-local" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Request materials</button>
              </form>
            )}
            {materials.length === 0 ? <p className="mt-3 text-sm text-[#65676B]">No material requests have been recorded.</p> : (
              <ul className="mt-3 space-y-2">{materials.map((material) => (
                <li key={material.id} className="rounded-md border border-[#E4E7EC] p-3"><p className="text-sm font-semibold">{material.reference}</p><p className="mt-1 text-sm text-[#65676B]">{material.description}</p><p className="mt-1 text-xs text-[#65676B]">{material.quantity} {material.unit} · {material.status}</p></li>
              ))}</ul>
            )}
          </section>
          <section>
            <h3 className="font-semibold">Cost position</h3>
            {costPosition ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  ["Approved budget", costPosition.approvedBudgetMinor],
                  ["Approved", costPosition.approved],
                  ["Committed", costPosition.commitment],
                  ["Paid", costPosition.paid],
                  ["Variation", costPosition.variation],
                  ["Remaining", costPosition.remainingMinor],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-md border border-[#E4E7EC] px-3 py-3">
                    <p className="text-xs text-[#65676B]">{String(label)}</p>
                    <p className="mt-1 text-sm font-semibold">{Number(value ?? 0).toLocaleString()} minor units</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#65676B]">No cost position has been recorded.</p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
