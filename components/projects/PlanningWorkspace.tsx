"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import type {
  ProjectMember,
  ProjectPhase,
  ProjectPlanningData,
  ProjectTask,
} from "@/features/projects/types";

interface PlanningWorkspaceProps {
  projectId: string;
  planning: ProjectPlanningData;
  members: readonly ProjectMember[];
  canManage: boolean;
}

type ApiResponse = {
  ok?: boolean;
  error?: { message?: string };
};

export function PlanningWorkspace({ projectId, planning, members, canManage }: PlanningWorkspaceProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [phaseFilter, setPhaseFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const filteredTasks = useMemo(() => planning.tasks.filter((task) =>
    (!statusFilter || task.status === statusFilter)
    && (!priorityFilter || task.priority === priorityFilter)
    && (!phaseFilter || task.phaseId === phaseFilter)
    && (!assigneeFilter || task.assigneeId === assigneeFilter)
  ), [planning.tasks, statusFilter, priorityFilter, phaseFilter, assigneeFilter]);

  async function api(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) {
    setError("");
    setMessage("");
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const result = await response.json() as ApiResponse;
    if (!response.ok) {
      setError(result.error?.message ?? "Could not update the project plan.");
      return false;
    }
    setMessage("Project plan updated.");
    router.refresh();
    return true;
  }

  async function createPhase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api(`/api/projects/${projectId}/phases`, "POST", {
      name: form.get("name"),
      description: form.get("description") || undefined,
      status: form.get("status"),
      startDate: form.get("startDate") || undefined,
      endDate: form.get("endDate") || undefined,
      sortOrder: planning.phases.length,
    });
    if (!error) formElement.reset();
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api(`/api/projects/${projectId}/tasks`, "POST", {
      title: form.get("title"),
      description: form.get("description") || undefined,
      phaseId: form.get("phaseId") || undefined,
      milestoneId: form.get("milestoneId") || undefined,
      assigneeId: form.get("assigneeId") || undefined,
      priority: form.get("priority"),
      status: form.get("status"),
      startDate: form.get("startDate") || undefined,
      deadline: form.get("deadline") || undefined,
    });
    if (!error) formElement.reset();
  }

  function clearFilters() {
    setStatusFilter("");
    setPriorityFilter("");
    setPhaseFilter("");
    setAssigneeFilter("");
  }

  const progress = planning.progress;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Planning</h2>
          <p className="mt-1 text-sm text-[#65676B]">Track real phases, tasks, milestones, blockers and completion.</p>
        </div>
        {(message || error) && (
          <p role={error ? "alert" : "status"} className={`text-sm ${error ? "text-red-700" : "text-[#16A36A]"}`}>
            {error || message}
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <Metric label="Completed" value={progress.completedTasks} />
        <Metric label="In progress" value={progress.inProgressTasks} />
        <Metric label="Pending" value={progress.pendingTasks} />
        <Metric label="Blocked" value={progress.blockedTasks} />
        <Metric label="Overdue" value={progress.overdueTasks} />
        <Metric label="Milestones" value={`${progress.completedMilestones}/${progress.totalMilestones}`} />
        <Metric label="Progress" value={`${progress.completionPercent}%`} />
      </div>

      {canManage && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <FormSection title="Create phase">
            <form onSubmit={createPhase} className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium sm:col-span-2">Name<input name="name" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-medium sm:col-span-2">Description<textarea name="description" maxLength={3000} rows={2} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-medium">Status<select name="status" defaultValue="planned" className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="planned">Planned</option><option value="in-progress">In progress</option><option value="completed">Completed</option><option value="archived">Archived</option></select></label>
              <span />
              <label className="grid gap-1 text-sm font-medium">Start date<input name="startDate" type="date" className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-medium">End date<input name="endDate" type="date" className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <button className="w-fit rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">Create phase</button>
            </form>
          </FormSection>

          <FormSection title="Create task">
            <form onSubmit={createTask} className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium sm:col-span-2">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-medium sm:col-span-2">Description<textarea name="description" maxLength={5000} rows={2} className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-medium">Phase<select name="phaseId" defaultValue="" className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="">No phase</option>{planning.phases.filter((phase) => phase.status !== "archived").map((phase) => <option key={phase.id} value={phase.id}>{phase.name}</option>)}</select></label>
              <label className="grid gap-1 text-sm font-medium">Milestone<select name="milestoneId" defaultValue="" className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="">No milestone</option>{planning.milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.title}</option>)}</select></label>
              <label className="grid gap-1 text-sm font-medium">Assignee<select name="assigneeId" defaultValue="" className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="">Unassigned</option>{members.filter((member) => member.status === "active").map((member) => <option key={member.id} value={member.userId}>{member.projectRole} · {member.userId.slice(0, 8)}</option>)}</select></label>
              <label className="grid gap-1 text-sm font-medium">Priority<select name="priority" defaultValue="medium" className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
              <label className="grid gap-1 text-sm font-medium">Status<select name="status" defaultValue="pending" className="rounded-md border border-[#D8DDE5] px-3 py-2"><option value="pending">Pending</option><option value="in-progress">In progress</option><option value="blocked">Blocked</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
              <label className="grid gap-1 text-sm font-medium">Start date<input name="startDate" type="date" className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <label className="grid gap-1 text-sm font-medium">Deadline<input name="deadline" type="date" className="rounded-md border border-[#D8DDE5] px-3 py-2" /></label>
              <button className="w-fit rounded-md bg-[#0866FF] px-4 py-2 text-sm font-semibold text-white">Create task</button>
            </form>
          </FormSection>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_2fr]">
        <section>
          <h3 className="font-semibold">Phases</h3>
          {planning.phases.length === 0 ? (
            <EmptyText text="No phases have been created." />
          ) : (
            <ul className="mt-3 space-y-2">{planning.phases.map((phase) => (
              <PhaseRow
                key={phase.id}
                phase={phase}
                canManage={canManage}
                onUpdate={(body) => api(`/api/projects/${projectId}/phases/${phase.id}`, "PATCH", body)}
              />
            ))}</ul>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-semibold">Tasks</h3>
            <div className="flex flex-wrap gap-2">
              <FilterSelect label="Status" value={statusFilter} onChange={setStatusFilter} options={[["pending", "Pending"], ["in-progress", "In progress"], ["blocked", "Blocked"], ["completed", "Completed"], ["cancelled", "Cancelled"]]} />
              <FilterSelect label="Priority" value={priorityFilter} onChange={setPriorityFilter} options={[["low", "Low"], ["medium", "Medium"], ["high", "High"], ["urgent", "Urgent"]]} />
              <FilterSelect label="Phase" value={phaseFilter} onChange={setPhaseFilter} options={planning.phases.map((phase) => [phase.id, phase.name])} />
              <FilterSelect label="Assignee" value={assigneeFilter} onChange={setAssigneeFilter} options={members.filter((member) => member.status === "active").map((member) => [member.userId, `${member.projectRole} · ${member.userId.slice(0, 8)}`])} />
              {(statusFilter || priorityFilter || phaseFilter || assigneeFilter) && <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#0866FF]">Clear</button>}
            </div>
          </div>
          {filteredTasks.length === 0 ? (
            <EmptyText text="No tasks match the current view." />
          ) : (
            <ul className="mt-3 space-y-2">{filteredTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                planning={planning}
                members={members}
                canManage={canManage}
                onUpdate={(body) => api(`/api/projects/${projectId}/tasks/${task.id}`, "PATCH", body)}
              />
            ))}</ul>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <MilestoneSection projectId={projectId} planning={planning} canManage={canManage} api={api} />
        <DependencySection projectId={projectId} planning={planning} canManage={canManage} api={api} />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-3 py-3">
      <p className="text-xs font-medium text-[#65676B]">{label}</p>
      <p className="mt-1 text-lg font-semibold text-[#171717]">{value}</p>
    </div>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-md border border-[#E4E7EC] p-4">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function EmptyText({ text }: { text: string }) {
  return <p className="mt-3 rounded-md border border-dashed border-[#D8DDE5] px-4 py-6 text-center text-sm text-[#65676B]">{text}</p>;
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly string[])[];
}) {
  return (
    <label className="grid gap-1 text-xs font-medium text-[#65676B]">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]">
        <option value="">All</option>
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>{optionLabel}</option>
        ))}
      </select>
    </label>
  );
}

function PhaseRow({
  phase,
  canManage,
  onUpdate,
}: {
  phase: ProjectPhase;
  canManage: boolean;
  onUpdate: (body: unknown) => Promise<boolean>;
}) {
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onUpdate({
      name: form.get("name"),
      description: form.get("description") || null,
      status: form.get("status"),
      sortOrder: Number(form.get("sortOrder")),
      startDate: form.get("startDate") || null,
      endDate: form.get("endDate") || null,
    });
  }

  if (!canManage) {
    return (
      <li className="rounded-md border border-[#E4E7EC] px-3 py-3">
        <p className="text-sm font-medium">{phase.name}</p>
        <p className="mt-1 text-xs text-[#65676B]">{phase.status} · order {phase.sortOrder + 1}</p>
      </li>
    );
  }

  return (
    <li className="rounded-md border border-[#E4E7EC] p-3">
      <form onSubmit={update} className="grid gap-2">
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Name<input name="name" required maxLength={200} defaultValue={phase.name} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Description<textarea name="description" maxLength={3000} rows={2} defaultValue={phase.description ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Status<select name="status" defaultValue={phase.status} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="planned">Planned</option><option value="in-progress">In progress</option><option value="completed">Completed</option><option value="archived">Archived</option></select></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Order<input name="sortOrder" type="number" min={0} defaultValue={phase.sortOrder} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Start<input name="startDate" type="date" defaultValue={phase.startDate ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">End<input name="endDate" type="date" defaultValue={phase.endDate ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
        </div>
        <button className="w-fit rounded-md border border-[#0866FF] px-3 py-1 text-xs font-semibold text-[#0866FF]">Save phase</button>
      </form>
    </li>
  );
}

function MilestoneSection({
  projectId,
  planning,
  canManage,
  api,
}: {
  projectId: string;
  planning: ProjectPlanningData;
  canManage: boolean;
  api: (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<boolean>;
}) {
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/projects/${projectId}/milestones`, "POST", {
      title: form.get("title"),
      description: form.get("description") || undefined,
      phaseId: form.get("phaseId") || undefined,
      targetDate: form.get("targetDate"),
      status: form.get("status"),
    });
  }

  return (
    <section>
      <h3 className="font-semibold">Milestones</h3>
      {canManage && (
        <form onSubmit={create} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Description<textarea name="description" maxLength={3000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Phase<select name="phaseId" defaultValue="" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">No phase</option>{planning.phases.map((phase) => <option key={phase.id} value={phase.id}>{phase.name}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Target date<input name="targetDate" type="date" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Status<select name="status" defaultValue="pending" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
          <button className="w-fit self-end rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Create milestone</button>
        </form>
      )}
      {planning.milestones.length === 0 ? (
        <EmptyText text="No milestones have been created." />
      ) : (
        <ul className="mt-3 space-y-2">{planning.milestones.map((milestone) => (
          <li key={milestone.id} className="rounded-md border border-[#E4E7EC] p-3">
            <p className="text-sm font-medium">{milestone.title}</p>
            <p className="mt-1 text-xs text-[#65676B]">{milestone.status} · target {milestone.targetDate}</p>
          </li>
        ))}</ul>
      )}
    </section>
  );
}

function DependencySection({
  projectId,
  planning,
  canManage,
  api,
}: {
  projectId: string;
  planning: ProjectPlanningData;
  canManage: boolean;
  api: (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<boolean>;
}) {
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await api(`/api/projects/${projectId}/dependencies`, "POST", {
      taskId: form.get("taskId"),
      dependsOnTaskId: form.get("dependsOnTaskId"),
    });
  }

  return (
    <section>
      <h3 className="font-semibold">Task dependencies</h3>
      {canManage && (
        <form onSubmit={create} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Dependent task<select name="taskId" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">Select task</option>{planning.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-medium text-[#65676B]">Blocked by<select name="dependsOnTaskId" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">Select blocker</option>{planning.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
          <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Add dependency</button>
        </form>
      )}
      {planning.dependencies.length === 0 ? (
        <EmptyText text="No task dependencies have been created." />
      ) : (
        <ul className="mt-3 space-y-2">{planning.dependencies.map((dependency) => {
          const task = planning.tasks.find((item) => item.id === dependency.taskId);
          const blocker = planning.tasks.find((item) => item.id === dependency.dependsOnTaskId);
          return (
            <li key={dependency.id} className="flex items-center justify-between gap-3 rounded-md border border-[#E4E7EC] px-3 py-3">
              <p className="text-sm"><strong>{task?.title ?? "Task"}</strong> depends on <strong>{blocker?.title ?? "task"}</strong></p>
              {canManage && (
                <button type="button" onClick={() => api(`/api/projects/${projectId}/dependencies?dependencyId=${dependency.id}`, "DELETE")} className="shrink-0 text-xs font-semibold text-[#D92D20]">Remove</button>
              )}
            </li>
          );
        })}</ul>
      )}
    </section>
  );
}

function TaskRow({
  task,
  planning,
  members,
  canManage,
  onUpdate,
}: {
  task: ProjectTask;
  planning: ProjectPlanningData;
  members: readonly ProjectMember[];
  canManage: boolean;
  onUpdate: (body: unknown) => Promise<boolean>;
}) {
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await onUpdate({
      title: form.get("title"),
      description: form.get("description") || null,
      status: form.get("status"),
      priority: form.get("priority"),
      phaseId: form.get("phaseId") || null,
      milestoneId: form.get("milestoneId") || null,
      assigneeId: form.get("assigneeId") || null,
      deadline: form.get("deadline") || null,
    });
  }

  const dependentCount = planning.dependencies.filter((dependency) => dependency.dependsOnTaskId === task.id).length;

  if (!canManage) {
    return (
      <li className="rounded-md border border-[#E4E7EC] px-3 py-3">
        <p className="text-sm font-medium">{task.title}</p>
        <p className="mt-1 text-xs text-[#65676B]">{task.status} · {task.priority}{task.deadline ? ` · due ${task.deadline}` : ""}{dependentCount ? ` · ${dependentCount} dependent task${dependentCount === 1 ? "" : "s"}` : ""}</p>
      </li>
    );
  }

  function MilestoneSection({
    projectId,
    planning,
    canManage,
    api,
  }: {
    projectId: string;
    planning: ProjectPlanningData;
    canManage: boolean;
    api: (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<boolean>;
  }) {
    async function create(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      await api(`/api/projects/${projectId}/milestones`, "POST", {
        title: form.get("title"),
        description: form.get("description") || undefined,
        phaseId: form.get("phaseId") || undefined,
        targetDate: form.get("targetDate"),
        status: form.get("status"),
      });
    }

    return (
      <section>
        <h3 className="font-semibold">Milestones</h3>
        {canManage && (
          <form onSubmit={create} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Title<input name="title" required maxLength={200} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Description<textarea name="description" maxLength={3000} rows={2} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Phase<select name="phaseId" defaultValue="" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">No phase</option>{planning.phases.map((phase) => <option key={phase.id} value={phase.id}>{phase.name}</option>)}</select></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Target date<input name="targetDate" type="date" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Status<select name="status" defaultValue="pending" className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
            <button className="w-fit self-end rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Create milestone</button>
          </form>
        )}
        {planning.milestones.length === 0 ? (
          <EmptyText text="No milestones have been created." />
        ) : (
          <ul className="mt-3 space-y-2">{planning.milestones.map((milestone) => (
            <li key={milestone.id} className="rounded-md border border-[#E4E7EC] p-3">
              {canManage ? (
                <form
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    await api(`/api/projects/${projectId}/milestones/${milestone.id}`, "PATCH", {
                      title: form.get("title"),
                      targetDate: form.get("targetDate"),
                      status: form.get("status"),
                      phaseId: form.get("phaseId") || null,
                    });
                  }}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  <label className="grid gap-1 text-xs font-medium text-[#65676B]">Title<input name="title" required maxLength={200} defaultValue={milestone.title} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                  <label className="grid gap-1 text-xs font-medium text-[#65676B]">Target date<input name="targetDate" type="date" required defaultValue={milestone.targetDate} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
                  <label className="grid gap-1 text-xs font-medium text-[#65676B]">Phase<select name="phaseId" defaultValue={milestone.phaseId ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">No phase</option>{planning.phases.map((phase) => <option key={phase.id} value={phase.id}>{phase.name}</option>)}</select></label>
                  <label className="grid gap-1 text-xs font-medium text-[#65676B]">Status<select name="status" defaultValue={milestone.status} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
                  <button className="w-fit rounded-md border border-[#0866FF] px-3 py-1 text-xs font-semibold text-[#0866FF]">Save milestone</button>
                </form>
              ) : (
                <>
                  <p className="text-sm font-medium">{milestone.title}</p>
                  <p className="mt-1 text-xs text-[#65676B]">{milestone.status} · target {milestone.targetDate}</p>
                </>
              )}
            </li>
          ))}</ul>
        )}
      </section>
    );
  }

  function DependencySection({
    projectId,
    planning,
    canManage,
    api,
  }: {
    projectId: string;
    planning: ProjectPlanningData;
    canManage: boolean;
    api: (path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<boolean>;
  }) {
    async function create(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      await api(`/api/projects/${projectId}/dependencies`, "POST", {
        taskId: form.get("taskId"),
        dependsOnTaskId: form.get("dependsOnTaskId"),
      });
    }

    return (
      <section>
        <h3 className="font-semibold">Task dependencies</h3>
        {canManage && (
          <form onSubmit={create} className="mt-3 grid gap-2 rounded-md border border-[#E4E7EC] p-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Dependent task<select name="taskId" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">Select task</option>{planning.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
            <label className="grid gap-1 text-xs font-medium text-[#65676B]">Blocked by<select name="dependsOnTaskId" required className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">Select blocker</option>{planning.tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
            <button className="w-fit rounded-md bg-[#0866FF] px-3 py-1 text-xs font-semibold text-white">Add dependency</button>
          </form>
        )}
        {planning.dependencies.length === 0 ? (
          <EmptyText text="No task dependencies have been created." />
        ) : (
          <ul className="mt-3 space-y-2">{planning.dependencies.map((dependency) => {
            const task = planning.tasks.find((item) => item.id === dependency.taskId);
            const blocker = planning.tasks.find((item) => item.id === dependency.dependsOnTaskId);
            return (
              <li key={dependency.id} className="flex items-center justify-between gap-3 rounded-md border border-[#E4E7EC] px-3 py-3">
                <p className="text-sm"><strong>{task?.title ?? "Task"}</strong> depends on <strong>{blocker?.title ?? "task"}</strong></p>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => api(`/api/projects/${projectId}/dependencies?dependencyId=${dependency.id}`, "DELETE")}
                    className="shrink-0 text-xs font-semibold text-[#D92D20]"
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}</ul>
        )}
      </section>
    );
  }

  return (
    <li className="rounded-md border border-[#E4E7EC] p-3">
      <form onSubmit={update} className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Title<input name="title" required maxLength={200} defaultValue={task.title} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B] sm:col-span-2">Description<textarea name="description" maxLength={5000} rows={2} defaultValue={task.description ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm text-[#171717]" /></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Status<select name="status" defaultValue={task.status} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="pending">Pending</option><option value="in-progress">In progress</option><option value="blocked">Blocked</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Priority<select name="priority" defaultValue={task.priority} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Phase<select name="phaseId" defaultValue={task.phaseId ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">No phase</option>{planning.phases.filter((phase) => phase.status !== "archived").map((phase) => <option key={phase.id} value={phase.id}>{phase.name}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Milestone<select name="milestoneId" defaultValue={task.milestoneId ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">No milestone</option>{planning.milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.title}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Assignee<select name="assigneeId" defaultValue={task.assigneeId ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm"><option value="">Unassigned</option>{members.filter((member) => member.status === "active").map((member) => <option key={member.id} value={member.userId}>{member.projectRole} · {member.userId.slice(0, 8)}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-[#65676B]">Deadline<input name="deadline" type="date" defaultValue={task.deadline ?? ""} className="rounded-md border border-[#D8DDE5] px-2 py-1 text-sm" /></label>
        <button className="w-fit rounded-md border border-[#0866FF] px-3 py-1 text-xs font-semibold text-[#0866FF]">Save task</button>
        {dependentCount > 0 && <p className="self-center text-xs text-[#65676B]">{dependentCount} dependent task{dependentCount === 1 ? "" : "s"}</p>}
      </form>
    </li>
  );
}
