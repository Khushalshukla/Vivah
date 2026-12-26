
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

type Assignee = {
  id: string;
  name: string;
  phone: string;
};
type RegisteredMember = {
  user_id: string;
  name: string;
  phone: string | null;
  role: "owner" | "admin" | "member" | "viewer";
};
type Task = {
  id: string;
  wedding_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: "Low" | "Medium" | "High";
  status: "Pending" | "In Progress" | "Completed";
  assigned_to: string | null;
  assignee_phone: string | null;
  assigned_user_id: string | null;
};

const emptyForm = {
  title: "",
  description: "",
  due_date: "",
  priority: "Medium" as Task["priority"],
  status: "Pending" as Task["status"],
  assigned_to: "",
  assignee_phone: "",
  assigned_user_id: null as string | null,
};

export default function TasksPage() {
    const {
  wedding: activeWedding,
  role,
  loading: accessLoading,
  error: accessError,
} = useWeddingAccess();

const canManageTasks = role === "owner" || role === "admin";
  const [tasks, setTasks] = useState<Task[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [registeredMembers, setRegisteredMembers] = useState<RegisteredMember[]>([]);
  const [weddingId, setWeddingId] = useState("");
  const [showAssigneeManager, setShowAssigneeManager] = useState(false);
  const [newAssigneeName, setNewAssigneeName] = useState("");
  const [newAssigneePhone, setNewAssigneePhone] = useState("");
  const [savingAssignee, setSavingAssignee] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
  if (!accessLoading) {
    loadTasks();
  }
}, [accessLoading, activeWedding, role, accessError]);

  async function loadTasks() {
    setLoading(true);
    setMessage("");

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setMessage("Please log in to view tasks.");
      setLoading(false);
      return;
    }
    setCurrentUserId(user.id);

    if (accessError || !activeWedding || !role) {
  setMessage(accessError || "Wedding workspace not found.");
  setLoading(false);
  return;
}

const id = activeWedding.id;
    setWeddingId(id);
setRegisteredMembers([]);

if (canManageTasks) {
  const { data: members, error: membersError } = await supabase
    .from("wedding_members")
    .select("user_id, role")
    .eq("wedding_id", id);

  if (membersError) {
    setMessage(membersError.message);
  } else if (members && members.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id, full_name, phone")
      .in("id", members.map(member => member.user_id));

    if (profilesError) {
      setMessage(profilesError.message);
    } else {
      setRegisteredMembers(
        members.map(member => {
          const profile = profiles?.find(
            person => person.id === member.user_id
          );

          return {
            user_id: member.user_id,
            name: profile?.full_name?.trim() || "Unnamed member",
            phone: profile?.phone || null,
            role: member.role as RegisteredMember["role"],
          };
        })
      );
    }
  }
}
    const { data: assigneeData, error: assigneeError } = await supabase
      .from("wedding_task_assignees")
      .select("id, name, phone")
      .eq("wedding_id", id)
      .order("name", { ascending: true });

    if (assigneeError) {
      console.error(assigneeError);
      setMessage(assigneeError.message);
    } else {
      setAssignees(assigneeData || []);
    }

    const { data, error } = await supabase
      .from("wedding_tasks")
      .select("*")
      .eq("wedding_id", id)
      .order("due_date", { ascending: true, nullsFirst: false });

    if (error) {
      console.error(error);
      setMessage(error.message);
    } else {
      setTasks(data || []);
    }

    setLoading(false);
  }
function canUpdateTaskStatus(task: Task) {
  return (
    canManageTasks ||
    (
      role === "member" &&
      currentUserId !== null &&
      task.assigned_user_id === currentUserId
    )
  );
}
  function selectAssignee(assigneeId: string) {
  const selected = assignees.find(
    person => person.id === assigneeId
  );

  setForm({
    ...form,
    assigned_to: selected?.name || "",
    assignee_phone: selected?.phone || "",
    assigned_user_id: null,
  });
}
function selectRegisteredMember(userId: string) {
  const selected = registeredMembers.find(
    person => person.user_id === userId
  );

  if (!canManageTasks || !selected) return;

  setForm({
    ...form,
    assigned_to: selected.name,
    assignee_phone: selected.phone || "",
    assigned_user_id: selected.user_id,
  });
}

  async function addAssignee(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManageTasks) {
  setMessage("You do not have permission to add assignees.");
  return;
}
    const name = newAssigneeName.trim();
    const phone = newAssigneePhone.replace(/\D/g, "");

    if (!name || !/^\d{10}$/.test(phone) || !weddingId) {
      setMessage("Enter a name and a valid 10-digit WhatsApp number.");
      return;
    }

    setSavingAssignee(true);
    setMessage("");

    const { data, error } = await supabase
      .from("wedding_task_assignees")
      .insert({ wedding_id: weddingId, name, phone })
      .select("id, name, phone")
      .single();

    if (error) {
      setMessage(error.message);
    } else {
      setAssignees(old => [...old, data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewAssigneeName("");
      setNewAssigneePhone("");
      setMessage("Assignee added to your directory.");
    }

    setSavingAssignee(false);
  }

  async function deleteAssignee(person: Assignee) {
    if (!canManageTasks) {
  setMessage("You do not have permission to delete assignees.");
  return;
}
    if (!window.confirm(`Remove ${person.name} from the assignee directory? Existing tasks will keep their saved contact details.`)) return;

    const { error } = await supabase
      .from("wedding_task_assignees")
      .delete()
      .eq("id", person.id)
      .eq("wedding_id", weddingId);

    if (error) {
      setMessage(error.message);
    } else {
      setAssignees(old => old.filter(item => item.id !== person.id));
      setMessage(`${person.name} removed from the directory.`);
    }
  }

  async function saveTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManageTasks) {
  setMessage("You do not have permission to create or edit tasks.");
  return;
}

    if (!form.title.trim() || !weddingId) return;

    setSaving(true);
    setMessage("");

    const { data: { user }, error: userError } =
  await supabase.auth.getUser();

if (userError || !user) {
  setMessage("Please log in to save tasks.");
  setSaving(false);
  return;
}

const payload = {
  ...form,
  title: form.title.trim(),
  description: form.description.trim() || null,
  due_date: form.due_date || null,
  wedding_id: weddingId,
  ...(!editingId ? { created_by: user.id } : {}),
};

    const result = editingId
      ? await supabase
          .from("wedding_tasks")
          .update(payload)
          .eq("id", editingId)
          .eq("wedding_id", weddingId)
      : await supabase.from("wedding_tasks").insert(payload);

    if (result.error) {
      setMessage(result.error.message);
    } else {
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      await loadTasks();
    }

    setSaving(false);
  }

  function editTask(task: Task) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description || "",
      due_date: task.due_date || "",
      priority: task.priority,
      status: task.status,
      assigned_to: task.assigned_to || "",
      assignee_phone: task.assignee_phone || "",
      assigned_user_id: task.assigned_user_id ?? null,
    });
    setShowForm(true);
    setMessage("");
  }

  async function deleteTask(task: Task) {
    if (!canManageTasks) {
  setMessage("You do not have permission to delete tasks.");
  return;
}
    if (!window.confirm(`Delete "${task.title}"?`)) return;

    const { error } = await supabase
      .from("wedding_tasks")
      .delete()
      .eq("id", task.id)
      .eq("wedding_id", weddingId);

    if (error) {
      setMessage(error.message);
    } else {
      await loadTasks();
    }
  }

  async function updateStatus(task: Task, status: Task["status"]) {
  if (!canUpdateTaskStatus(task)) {
    setMessage("You do not have permission to update this task.");
    return;
  }

  setMessage("");

  const { data, error } = await supabase
    .from("wedding_tasks")
    .update({ status })
    .eq("id", task.id)
    .eq("wedding_id", weddingId)
    .select("id, status")
    .maybeSingle();

  if (error) {
    setMessage(error.message);
    return;
  }

  if (!data) {
    setMessage("Task update failed. Please refresh and check your permissions.");
    return;
  }

  setTasks(old =>
    old.map(item =>
      item.id === task.id
        ? { ...item, status: data.status }
        : item
    )
  );
}

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const matchesSearch =
        task.title.toLowerCase().includes(search.toLowerCase()) ||
        (task.description || "").toLowerCase().includes(search.toLowerCase()) ||
        (task.assigned_to || "").toLowerCase().includes(search.toLowerCase()) ||
        (task.assignee_phone || "").toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        filter === "All" || task.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [tasks, search, filter]);

  const completed = tasks.filter(t => t.status === "Completed").length;
  const pending = tasks.filter(t => t.status === "Pending").length;
  const inProgress = tasks.filter(t => t.status === "In Progress").length;

  const formatDate = (date: string | null) =>
    date
      ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "No deadline";
  // Keep add/edit forms visible beneath the sticky navigation on phones.
  useEffect(() => {
    if (showForm && window.matchMedia("(max-width: 767px)").matches) {
      document.getElementById("task-form-panel")?.scrollIntoView({ block: "start" });
    }
  }, [showForm, editingId]);

  useEffect(() => {
    if (showAssigneeManager && window.matchMedia("(max-width: 767px)").matches) {
      document.getElementById("task-assignee-directory")?.scrollIntoView({ block: "start" });
    }
  }, [showAssigneeManager]);

if (accessLoading) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <WeddingArt variant="lotus" className="mx-auto mb-4 h-16 w-16 text-secondary" />
        <p className="text-sm text-muted">Loading wedding access...</p>
      </div>
    </main>
  );
}

if (accessError || !activeWedding || !role) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="vivah-card max-w-md p-8 text-center">
        <h1 className="vivah-display text-3xl text-primary">Access Restricted</h1>
        <p className="mt-2 text-sm text-muted">
          {accessError || "You do not have access to this wedding."}
        </p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-[#502638] px-5 py-3 text-sm text-white">
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-[1600px] px-4 pb-10 pt-4 md:px-8 md:pt-7 xl:px-10">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 md:mb-7 md:gap-4">
        <div>
          <Link href="/" className="text-sm text-secondary hover:underline">← Back to Dashboard</Link>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="vivah-page-title">Tasks</h1>
            <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
          </div>
          <p className="mt-1 text-sm text-muted md:mt-2">
            Keep every wedding preparation on track.
          </p>
        </div>

        <div className="flex w-full flex-wrap gap-2 empty:hidden sm:w-auto sm:gap-3">
        {canManageTasks && (
  <button
    onClick={() => setShowAssigneeManager(open => !open)}
    className="min-w-0 flex-1 rounded-xl border border-secondary bg-white px-2 py-3 text-sm font-medium text-primary hover:bg-blush-light sm:flex-none sm:px-5"
  >
    Manage Assignees
  </button>
)}
        {canManageTasks && (
  <button
    onClick={() => {
      setEditingId(null);
      setForm(emptyForm);
      setShowForm(true);
      setMessage("");
    }}
    className="min-w-0 flex-1 rounded-xl bg-[#502638] px-2 py-3 text-sm font-medium text-white hover:bg-[#6a354a] sm:flex-none sm:px-5"
  >
    + Add Task
  </button>
)}
        </div>
      </header>

      <div className="mb-5 grid grid-cols-2 gap-2 md:mb-7 md:gap-4 lg:grid-cols-4">
        {[
          { label: "Total Tasks", value: tasks.length },
          { label: "Pending", value: pending },
          { label: "In Progress", value: inProgress },
          { label: "Completed", value: completed },
        ].map(item => (
          <div
            key={item.label}
            className="vivah-card min-w-0 p-3 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted sm:text-sm">{item.label}</p>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blush-light text-secondary sm:h-9 sm:w-9 sm:rounded-xl">
                <VivahIcon name={item.label === "Pending" || item.label === "In Progress" ? "clock" : "tasks"} />
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-primary tabular-nums sm:mt-4 sm:text-3xl">{loading ? "—" : item.value}</p>
          </div>
        ))}
      </div>

      {canManageTasks && showAssigneeManager && (
        <section id="task-assignee-directory" className="mb-7 scroll-mt-24 vivah-card p-4 md:p-6">
          <h2 className="vivah-display text-2xl font-semibold text-primary">Assignee Directory</h2>
          <p className="mt-1 text-sm text-muted">
            Add each person once. Their name and WhatsApp number will be available in the task dropdown.
          </p>

          <form onSubmit={addAssignee} className="mt-4 grid items-end gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Person’s name</span>
              <input
              required
              value={newAssigneeName}
              onChange={e => setNewAssigneeName(e.target.value)}
              placeholder="Person's name"
              className="vivah-input min-w-0 w-full"
            />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">WhatsApp number</span>
              <input
              required
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={newAssigneePhone}
              onChange={e => setNewAssigneePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit WhatsApp number"
              className="vivah-input min-w-0 w-full"
            />
            </label>
            <button
              disabled={savingAssignee}
              className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50"
            >
              {savingAssignee ? "Adding..." : "Add Person"}
            </button>
          </form>

          <div className="mt-5 divide-y divide-border">
            {assignees.length === 0 ? (
              <p className="py-4 text-sm text-muted">No people added yet.</p>
            ) : assignees.map(person => (
              <div key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">{person.name}</p>
                  <p className="text-xs text-muted">{person.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAssignee(person)}
                  className="text-sm text-red-500 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {canManageTasks && showForm && (
        <div id="task-form-panel" className="mb-7 scroll-mt-24 vivah-card p-4 md:p-6">
          <h2 className="mb-5 vivah-display text-2xl font-semibold text-primary">
            {editingId ? "Edit Task" : "Create New Task"}
          </h2>

          <form onSubmit={saveTask} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor="task-title" className="mb-2 block text-sm font-medium text-primary">Task Title *</label>
              <input id="task-title"
                required
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Finalize wedding invitations"
                className="vivah-input min-w-0 w-full"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="task-description" className="mb-2 block text-sm font-medium text-primary">Description</label>
              <textarea id="task-description"
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                rows={3}
                placeholder="Add details..."
                className="vivah-input min-w-0 w-full"
              />
            </div>

            <div>
              <label htmlFor="task-assignee" className="mb-2 block text-sm font-medium text-primary">Assigned To</label>
              <select id="task-assignee"
  value={
    form.assigned_user_id
      ? `member:${form.assigned_user_id}`
      : assignees.find(
          person =>
            person.name === form.assigned_to &&
            person.phone === form.assignee_phone
        )?.id || ""
  }
  onChange={e => {
    const value = e.target.value;

    if (value.startsWith("member:")) {
      selectRegisteredMember(value.slice(7));
    } else {
      selectAssignee(value);
    }
  }}
  className="vivah-input min-w-0 w-full"
>
  <option value="">Select an assignee (optional)</option>

  {registeredMembers.length > 0 && (
    <optgroup label="Registered Wedding Members">
      {registeredMembers.map(person => (
        <option
          key={person.user_id}
          value={`member:${person.user_id}`}
        >
          {person.name} · {person.role}
        </option>
      ))}
    </optgroup>
  )}

  {assignees.length > 0 && (
    <optgroup label="External Assignees">
      {assignees.map(person => (
        <option key={person.id} value={person.id}>
          {person.name} · {person.phone}
        </option>
      ))}
    </optgroup>
  )}
</select>
              {form.assigned_to && (
                <p className="mt-2 text-xs text-secondary">
                  WhatsApp number: {form.assignee_phone}
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowAssigneeManager(open => !open)}
                className="mt-2 text-sm font-medium text-primary hover:underline"
              >
                {showAssigneeManager ? "Close assignee directory" : "+ Add / Manage Assignees"}
              </button>
            </div>

            <div>
              <label htmlFor="task-phone" className="mb-2 block text-sm font-medium text-primary">Assignee Contact Number</label>
              <input id="task-phone"
                value={form.assignee_phone}
                readOnly
                placeholder="Automatically filled from assignee"
                className="vivah-input min-w-0 w-full bg-background text-secondary"
              />
            </div>

            <div>
              <label htmlFor="task-date" className="mb-2 block text-sm font-medium text-primary">Due Date</label>
              <input id="task-date"
                type="date"
                value={form.due_date}
                onChange={e => setForm({ ...form, due_date: e.target.value })}
                className="vivah-input min-w-0 w-full"
              />
            </div>

            <div>
              <label htmlFor="task-priority" className="mb-2 block text-sm font-medium text-primary">Priority</label>
              <select id="task-priority"
                value={form.priority}
                onChange={e => setForm({ ...form, priority: e.target.value as Task["priority"] })}
                className="vivah-input min-w-0 w-full"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-status" className="mb-2 block text-sm font-medium text-primary">Status</label>
              <select id="task-status"
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value as Task["status"] })}
                className="vivah-input min-w-0 w-full"
              >
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>
            </div>

            <div className="flex items-end gap-3">
              <button
                disabled={saving}
                className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50"
              >
                {saving ? "Saving..." : editingId ? "Save Changes" : "Create Task"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setForm(emptyForm);
                }}
                className="rounded-xl border border-border bg-white px-5 py-3 text-sm text-primary hover:bg-blush-light"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {message && (
        <p role="status" className="mb-5 rounded-xl border border-border bg-blush-light p-4 text-sm text-primary">
          {message}
        </p>
      )}

      <div className="mb-5">
        <h2 className="vivah-display mb-3 text-2xl font-semibold text-primary md:mb-4">All Tasks ({filteredTasks.length})</h2>
        <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-3">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks or assignees..."
            aria-label="Search tasks"
            className="vivah-input w-full"
          />
          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
            aria-label="Filter by task status"
            className="vivah-input w-full"
          >
            <option>All</option>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Completed</option>
          </select>
        </div>
      </div>

      <div className="vivah-card overflow-hidden">
        {loading ? (
          <p className="p-8 text-sm text-muted">Loading tasks...</p>
        ) : filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <WeddingArt variant="lotus" className="mx-auto mb-3 h-12 w-12 text-secondary" />
            <p className="vivah-display text-2xl font-medium text-primary">No tasks found</p>
            <p className="mt-2 text-sm text-muted">
              {canManageTasks
                ? "Add a wedding preparation task or adjust the filters."
                : "No tasks match the selected filters."}
            </p>
          </div>
        ) : (
          filteredTasks.map(task => {
            const statusClass = task.status === "Completed"
              ? "bg-green-100 text-green-800 border-green-200"
              : task.status === "In Progress"
              ? "bg-[#f2e4eb] text-[#74394f] border-[#ead1d9]"
              : "bg-amber-50 text-amber-800 border-amber-200";

            const priorityClass = task.priority === "High"
              ? "bg-rose-100 text-rose-800"
              : task.priority === "Medium"
              ? "bg-amber-100 text-amber-800"
              : "bg-blush-light text-secondary";

            return (
              <article key={task.id} className="grid min-w-0 gap-3 border-b border-border p-3.5 last:border-0 transition hover:bg-[#fbf5f7] md:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-4">
                <div className="flex min-w-0 items-start gap-2.5 md:gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blush-light text-secondary md:h-10 md:w-10 md:rounded-xl">
                    <VivahIcon name={task.status === "Completed" ? "tasks" : "clock"} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`break-words text-base font-semibold ${task.status === "Completed" ? "text-muted line-through" : "text-primary"}`}>
                        {task.title}
                      </h3>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${priorityClass}`}>{task.priority} priority</span>
                    </div>
                    {task.description && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-muted">{task.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted md:mt-3 md:gap-x-5">
                      <span className="inline-flex min-w-0 items-center gap-1.5 break-words">
                        <VivahIcon name="clock" className="h-4 w-4 shrink-0 text-secondary" />
                        {task.due_date ? `Due: ${formatDate(task.due_date)}` : "No deadline"}
                      </span>
                      <span className="inline-flex min-w-0 items-center gap-1.5 break-words">
                        <VivahIcon name="guests" className="h-4 w-4 shrink-0 text-secondary" />
                        {task.assigned_to || "Unassigned"}
                      </span>
                      {task.assignee_phone && <span className="break-all">{task.assignee_phone}</span>}
                      {task.assignee_phone && task.assignee_phone.replace(/\D/g, "").length === 10 && (
                        <a
                          href={`https://wa.me/91${task.assignee_phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Message ${task.assigned_to || "assignee"} on WhatsApp`}
                          className="inline-flex min-h-9 items-center rounded-lg bg-[#e8f5ec] px-3 py-1.5 font-medium text-[#217346] hover:bg-[#d9efdf] md:min-h-0"
                        >
                          WhatsApp ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex min-w-0 flex-wrap items-center gap-3 border-t border-border pt-2 lg:justify-end lg:gap-4 lg:border-0 lg:pt-0">
                  {canUpdateTaskStatus(task) ? (
                    <select
                      value={task.status}
                      onChange={e => updateStatus(task, e.target.value as Task["status"])}
                      aria-label={`Status for ${task.title}`}
                      className={`min-h-10 max-w-full rounded-lg border px-3 py-2 text-xs font-medium lg:min-h-0 ${statusClass}`}
                    >
                      <option>Pending</option>
                      <option>In Progress</option>
                      <option>Completed</option>
                    </select>
                  ) : (
                    <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-medium ${statusClass}`}>
                      {task.status}
                    </span>
                  )}
                  {canManageTasks && (
                    <>
                      <button type="button" onClick={() => { editTask(task); if (window.matchMedia("(min-width: 768px)").matches) window.scrollTo({ top: 0, behavior: "smooth" }); }} className="ml-auto min-h-10 px-1 text-sm font-medium text-primary hover:underline lg:ml-0 lg:min-h-0 lg:px-0">
                        Edit
                      </button>
                      <button type="button" onClick={() => deleteTask(task)} className="min-h-10 px-1 text-sm font-medium text-red-600 hover:underline lg:min-h-0 lg:px-0">
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      <footer className="mt-8 text-center text-xs text-muted">
        Made with care · Vivah Wedding OS
      </footer>
      </div>
    </main>
  );
}
