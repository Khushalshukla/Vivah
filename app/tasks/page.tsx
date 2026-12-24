
"use client";

import { useEffect, useMemo, useState } from "react";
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
if (accessLoading) {
  return (
    <main className="p-10 text-sm text-[#82877f]">
      Loading wedding access...
    </main>
  );
}

if (accessError || !activeWedding || !role) {
  return (
    <main className="min-h-screen bg-[#f8f7f4] p-10">
      <h1 className="text-2xl font-semibold">
        Access Restricted
      </h1>
      <p className="mt-2 text-sm text-[#82877f]">
        {accessError || "You do not have access to this wedding."}
      </p>
    </main>
  );
}
  return (
    <main className="min-h-screen bg-[#f8f7f4] p-5 text-[#292b28] md:p-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-[#82877f]">Vivah Wedding Workspace</p>
          <h1 className="mt-1 text-3xl font-semibold">Tasks</h1>
          <p className="mt-2 text-sm text-[#82877f]">
            Keep every wedding preparation on track.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
        {canManageTasks && (
  <button
    onClick={() => setShowAssigneeManager(open => !open)}
    className="rounded-xl border border-[#30483e] px-5 py-3 text-sm font-medium text-[#30483e]"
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
    className="rounded-xl bg-[#30483e] px-5 py-3 text-sm font-medium text-white"
  >
    + Add Task
  </button>
)}
        </div>
      </header>

      <div className="mb-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total Tasks", value: tasks.length },
          { label: "Pending", value: pending },
          { label: "In Progress", value: inProgress },
          { label: "Completed", value: completed },
        ].map(item => (
          <div
            key={item.label}
            className="rounded-2xl border border-[#eae8e2] bg-white p-5"
          >
            <p className="text-sm text-[#81847d]">{item.label}</p>
            <p className="mt-3 text-3xl font-semibold">{item.value}</p>
          </div>
        ))}
      </div>

      {canManageTasks && showAssigneeManager && (
        <section className="mb-7 rounded-2xl border border-[#eae8e2] bg-white p-6">
          <h2 className="text-lg font-semibold">Assignee Directory</h2>
          <p className="mt-1 text-sm text-[#82877f]">
            Add each person once. Their name and WhatsApp number will be available in the task dropdown.
          </p>

          <form onSubmit={addAssignee} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <input
              required
              value={newAssigneeName}
              onChange={e => setNewAssigneeName(e.target.value)}
              placeholder="Person's name"
              className="rounded-xl border border-[#e5e3dc] p-3 text-sm"
            />
            <input
              required
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={newAssigneePhone}
              onChange={e => setNewAssigneePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit WhatsApp number"
              className="rounded-xl border border-[#e5e3dc] p-3 text-sm"
            />
            <button
              disabled={savingAssignee}
              className="rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white disabled:opacity-50"
            >
              {savingAssignee ? "Adding..." : "Add Person"}
            </button>
          </form>

          <div className="mt-5 divide-y divide-[#f0efeb]">
            {assignees.length === 0 ? (
              <p className="py-4 text-sm text-[#92958d]">No people added yet.</p>
            ) : assignees.map(person => (
              <div key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium">{person.name}</p>
                  <p className="text-xs text-[#82877f]">{person.phone}</p>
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
        <div className="mb-7 rounded-2xl border border-[#eae8e2] bg-white p-6">
          <h2 className="mb-5 text-xl font-semibold">
            {editingId ? "Edit Task" : "Create New Task"}
          </h2>

          <form onSubmit={saveTask} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium">Task Title *</label>
              <input
                required
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Finalize wedding invitations"
                className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm outline-none focus:border-[#788c7c]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-medium">Description</label>
              <textarea
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                rows={3}
                placeholder="Add details..."
                className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm outline-none focus:border-[#788c7c]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Assigned To</label>
              <select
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
  className="w-full rounded-xl border border-[#e5e3dc] bg-white p-3 text-sm"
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
                <p className="mt-2 text-xs text-[#68766b]">
                  WhatsApp number: {form.assignee_phone}
                </p>
              )}
              <button
                type="button"
                onClick={() => setShowAssigneeManager(open => !open)}
                className="mt-2 text-sm font-medium text-[#30483e] hover:underline"
              >
                {showAssigneeManager ? "Close assignee directory" : "+ Add / Manage Assignees"}
              </button>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Assignee Contact Number</label>
              <input
                value={form.assignee_phone}
                readOnly
                placeholder="Automatically filled from assignee"
                className="w-full rounded-xl border border-[#e5e3dc] bg-[#f8f7f4] p-3 text-sm text-[#68766b]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={e => setForm({ ...form, due_date: e.target.value })}
                className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Priority</label>
              <select
                value={form.priority}
                onChange={e => setForm({ ...form, priority: e.target.value as Task["priority"] })}
                className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">Status</label>
              <select
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value as Task["status"] })}
                className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm"
              >
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>
            </div>

            <div className="flex items-end gap-3">
              <button
                disabled={saving}
                className="rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white disabled:opacity-50"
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
                className="rounded-xl border border-[#e5e3dc] px-5 py-3 text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {message && (
        <p className="mb-5 rounded-xl bg-[#f3eee5] p-4 text-sm text-[#806c50]">
          {message}
        </p>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search tasks..."
          className="w-full max-w-sm rounded-xl border border-[#e5e3dc] bg-white p-3 text-sm"
        />

        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
          className="rounded-xl border border-[#e5e3dc] bg-white p-3 text-sm"
        >
          <option>All</option>
          <option>Pending</option>
          <option>In Progress</option>
          <option>Completed</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#eae8e2] bg-white">
        {loading ? (
          <p className="p-8 text-sm text-[#82877f]">Loading tasks...</p>
        ) : filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-lg font-medium">No tasks found</p>
            <p className="mt-2 text-sm text-[#92958d]">
              Add your first wedding preparation task.
            </p>
          </div>
        ) : (
          filteredTasks.map(task => (
            <div
              key={task.id}
              className="flex flex-wrap items-center gap-4 border-b border-[#f0efeb] p-5 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${task.status === "Completed" ? "text-[#a4a69f] line-through" : ""}`}>
                  {task.title}
                </p>
                {task.description && (
                  <p className="mt-1 text-sm text-[#92958d]">{task.description}</p>
                )}
                <p className="mt-2 text-xs text-[#92958d]">
                  Due: {formatDate(task.due_date)} · Priority: {task.priority}
                </p>
                {(task.assigned_to || task.assignee_phone) && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#68766b]">
                    <span>
                      {task.assigned_to ? `Assigned to: ${task.assigned_to}` : "Assignee not named"}
                      {task.assignee_phone ? ` · Contact: ${task.assignee_phone}` : ""}
                    </span>
                    {task.assignee_phone && task.assignee_phone.replace(/\D/g, "").length === 10 && (
                      <a
                        href={`https://wa.me/91${task.assignee_phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Message ${task.assigned_to || "assignee"} on WhatsApp`}
                        className="inline-flex items-center rounded-lg bg-[#e8f5ec] px-3 py-1.5 font-medium text-[#217346] hover:bg-[#d9efdf]"
                      >
                        WhatsApp ↗
                      </a>
                    )}
                  </div>
                )}
              </div>

              <select
                value={task.status}
                disabled={!canUpdateTaskStatus(task)}
                onChange={e => updateStatus(task, e.target.value as Task["status"])}
                className="rounded-lg border border-[#e5e3dc] bg-white p-2 text-xs"
              >
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>
{canManageTasks && (
  <>
              <button
                onClick={() => editTask(task)}
                className="text-sm text-[#788c7c]"
              >
                Edit
              </button>

              <button
                onClick={() => deleteTask(task)}
                className="text-sm text-red-500"
              >
                Delete
              </button>
                </>
)}
            </div>
          ))
        )}
      </div>

      <footer className="mt-8 text-center text-xs text-[#a1a39b]">
        Made with care · Vivah Wedding OS
      </footer>
    </main>
  );
}
