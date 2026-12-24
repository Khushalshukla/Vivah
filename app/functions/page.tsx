
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

type WeddingFunction = {
  id: string;
  wedding_id: string;
  name: string;
  event_date: string | null;
  start_time: string | null;
  end_time: string | null;
  venue: string | null;
  description: string | null;
};

export default function FunctionsPage() {
    const {
  wedding: activeWedding,
  role,
  loading: accessLoading,
  error: accessError,
} = useWeddingAccess();

const canManageFunctions = role === "owner" || role === "admin";
  const [weddingId, setWeddingId] = useState<string | null>(null);
  const [functions, setFunctions] = useState<WeddingFunction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const emptyForm = {
    name: "",
    event_date: "",
    start_time: "",
    end_time: "",
    venue: "",
    description: "",
  };

  const [form, setForm] = useState(emptyForm);

 useEffect(() => {
  if (!accessLoading) {
    loadFunctions();
  }
}, [accessLoading, activeWedding, role, accessError]);

  async function loadFunctions() {
    setLoading(true);
    setMessage("");

    if (accessError || !activeWedding || !role) {
  setMessage(accessError || "Could not find your wedding workspace.");
  setLoading(false);
  return;
}

const wedding = activeWedding;

    setWeddingId(wedding.id);

    const { data, error } = await supabase
      .from("wedding_functions")
      .select("*")
      .eq("wedding_id", wedding.id)
      .order("event_date", { ascending: true });

    if (error) {
      console.error(error);
      setMessage("Could not load wedding functions.");
    } else {
      setFunctions(data || []);
    }

    setLoading(false);
  }

  function updateField(
    field: keyof typeof emptyForm,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManageFunctions) {
  setMessage("You do not have permission to modify wedding functions.");
  return;
}

    if (!weddingId) {
      setMessage("Wedding workspace not found.");
      return;
    }

    if (!form.name.trim()) {
      setMessage("Please enter a function name.");
      return;
    }

    setSaving(true);
    setMessage("");

    const payload = {
      wedding_id: weddingId,
      name: form.name.trim(),
      event_date: form.event_date || null,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      venue: form.venue.trim() || null,
      description: form.description.trim() || null,
    };

    const { error } = editingId
      ? await supabase
          .from("wedding_functions")
          .update(payload)
          .eq("id", editingId)
          .eq("wedding_id", weddingId)
      : await supabase
          .from("wedding_functions")
          .insert(payload);

    if (error) {
      console.error(error);
      setMessage(error.message);
      setSaving(false);
      return;
    }

    setForm(emptyForm);
    setEditingId(null);
    await loadFunctions();
    setMessage("Function saved successfully.");
    setSaving(false);
  }

  function startEditing(item: WeddingFunction) {
    setEditingId(item.id);
    setForm({
      name: item.name || "",
      event_date: item.event_date || "",
      start_time: item.start_time || "",
      end_time: item.end_time || "",
      venue: item.venue || "",
      description: item.description || "",
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteFunction(id: string) {
    if (!canManageFunctions) {
  setMessage("You do not have permission to delete functions.");
  return;
}
    const confirmed = window.confirm(
      "Are you sure you want to delete this function?"
    );

    if (!confirmed || !weddingId) return;

    const { error } = await supabase
      .from("wedding_functions")
      .delete()
      .eq("id", id)
      .eq("wedding_id", weddingId);

    if (error) {
      setMessage(error.message);
      return;
    }

    await loadFunctions();
    setMessage("Function deleted.");
  }

  function cancelEditing() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
  }

  function formatDate(date: string | null) {
    if (!date) return "Date not set";

    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      weekday: "short",
    });
  }
if (accessLoading) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4]">
      Loading wedding workspace...
    </main>
  );
}

if (accessError || !activeWedding || !role) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-semibold">
          Access Restricted
        </h2>
        <p className="mt-3 text-sm text-[#82877f]">
          You do not have permission to access this wedding workspace.
        </p>
        <a
          href="/"
          className="mt-6 inline-block rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white"
        >
          Back to Dashboard
        </a>
      </div>
    </main>
  );
}
  return (
    <main className="min-h-screen bg-[#f8f7f4] px-6 py-8 text-[#292b28] md:px-10">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-[#898d85]">Wedding Workspace</p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">Wedding Functions</h1>
            <p className="mt-2 text-sm text-[#898d85]">
              Plan and organise every celebration.
            </p>
          </div>

          <div className="rounded-xl bg-[#30483e] px-5 py-3 text-white">
            <p className="text-xs text-white/70">Total functions</p>
            <p className="text-2xl font-semibold">{functions.length}</p>
          </div>
        </div>
{canManageFunctions && (
        <section className="mt-8 rounded-2xl border border-[#eae8e2] bg-white p-6">
          <h2 className="text-xl font-semibold">
            {editingId ? "Edit Function" : "Add a Function"}
          </h2>

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Function Name *
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g. Haldi, Sangeet, Wedding"
                className="w-full rounded-lg border border-[#deded8] px-4 py-3 outline-none focus:border-[#30483e]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Date
              </label>
              <input
                type="date"
                value={form.event_date}
                onChange={(e) => updateField("event_date", e.target.value)}
                className="w-full rounded-lg border border-[#deded8] px-4 py-3 outline-none focus:border-[#30483e]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Start Time
              </label>
              <input
                type="time"
                value={form.start_time}
                onChange={(e) => updateField("start_time", e.target.value)}
                className="w-full rounded-lg border border-[#deded8] px-4 py-3 outline-none focus:border-[#30483e]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                End Time
              </label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => updateField("end_time", e.target.value)}
                className="w-full rounded-lg border border-[#deded8] px-4 py-3 outline-none focus:border-[#30483e]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Venue
              </label>
              <input
                value={form.venue}
                onChange={(e) => updateField("venue", e.target.value)}
                placeholder="Enter venue"
                className="w-full rounded-lg border border-[#deded8] px-4 py-3 outline-none focus:border-[#30483e]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Description
              </label>
              <input
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Optional details"
                className="w-full rounded-lg border border-[#deded8] px-4 py-3 outline-none focus:border-[#30483e]"
              />
            </div>

            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#30483e] px-6 py-3 font-medium text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : editingId ? "Update Function" : "Add Function"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="rounded-lg border border-[#deded8] px-6 py-3"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {message && (
            <p className="mt-4 text-sm text-[#788c7c]">{message}</p>
          )}
        </section>
)}
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Your Functions</h2>

          {loading ? (
            <p className="mt-5 text-sm text-[#898d85]">Loading functions...</p>
          ) : functions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#d9d7d0] bg-white p-10 text-center">
              <h3 className="text-lg font-medium">No functions added yet</h3>
              <p className="mt-2 text-sm text-[#898d85]">
                Add your first wedding function using the form above.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {functions.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#eae8e2] bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">{item.name}</h3>
                      <p className="mt-2 text-sm text-[#898d85]">
                        {formatDate(item.event_date)}
                      </p>
                    </div>

                    <span className="rounded-full bg-[#f3eee4] px-3 py-1 text-xs text-[#917b5e]">
                      Wedding Event
                    </span>
                  </div>

                  {(item.start_time || item.end_time) && (
                    <p className="mt-3 text-sm text-[#62665f]">
                      {item.start_time || "Time not set"}
                      {item.end_time ? ` – ${item.end_time}` : ""}
                    </p>
                  )}

                  {item.venue && (
                    <p className="mt-2 text-sm text-[#62665f]">
                      Venue: {item.venue}
                    </p>
                  )}

                  {item.description && (
                    <p className="mt-2 text-sm text-[#898d85]">
                      {item.description}
                    </p>
                  )}
{canManageFunctions && (
                  <div className="mt-5 flex gap-3 border-t border-[#f0efeb] pt-4">
                    <button
                      onClick={() => startEditing(item)}
                      className="text-sm font-medium text-[#30483e]"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => deleteFunction(item.id)}
                      className="text-sm font-medium text-red-600"
                    >
                      Delete
                    </button>
                  </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
