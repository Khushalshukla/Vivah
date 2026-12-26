
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";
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
  const [showForm, setShowForm] = useState(false);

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
    setShowForm(false);
    await loadFunctions();
    setMessage("Function saved successfully.");
    setSaving(false);
  }

  function startEditing(item: WeddingFunction) {
    setShowForm(true);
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
    setShowForm(false);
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
  function formatTime(time: string | null) {
    if (!time) return "";
    const match = /^(\d{1,2}):(\d{2})/.exec(time);
    if (!match) return time;
    const hours = Number(match[1]);
    return `${hours % 12 || 12}:${match[2]} ${hours >= 12 ? "PM" : "AM"}`;
  }

  function eventArt(name: string): "fire" | "bells" | "kalash" | "botanical" | "lotus" | "arch" {
    const normalized = name.toLowerCase();
    if (/phera|phere|vivah|wedding|lagna/.test(normalized)) return "fire";
    if (/gruh|grih|grah|puja|pooja|shanti/.test(normalized)) return "kalash";
    if (/haldi|carnival|mehendi|mehndi/.test(normalized)) return "botanical";
    if (/sangeet|barat|baraat/.test(normalized)) return "bells";
    if (/reception|sagai|engagement/.test(normalized)) return "arch";
    return "lotus";
  }

  if (accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-16 w-16 text-secondary" />
          <p className="text-sm text-muted">Loading wedding workspace...</p>
        </div>
      </main>
    );
  }

  if (accessError || !activeWedding || !role) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="vivah-card max-w-md p-8 text-center">
          <h2 className="vivah-display text-3xl text-primary">Access Restricted</h2>
          <p className="mt-3 text-sm text-muted">
            You do not have permission to access this wedding workspace.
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
      <div className="mx-auto w-full max-w-[1600px] px-5 pb-10 pt-7 md:px-8 xl:px-10">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-5">
          <div>
            <Link href="/" className="text-sm text-secondary hover:underline">
              ← Back to Dashboard
            </Link>
            <div className="mt-2 flex items-center gap-3">
              <h1 className="vivah-page-title">Wedding Functions</h1>
              <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
            </div>
            <p className="mt-1 text-sm text-muted">Plan and organise every celebration.</p>
          </div>

          {canManageFunctions && (
            <button
              type="button"
              onClick={() => {
                if (showForm) {
                  cancelEditing();
                } else {
                  setShowForm(true);
                  setMessage("");
                }
              }}
              disabled={saving}
              aria-expanded={showForm}
              aria-controls="function-form"
              className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:opacity-50"
            >
              {showForm ? "Close Form" : "+ Add Function"}
            </button>
          )}
        </header>

        {message && (
          <div role="status" className="mb-5 rounded-xl border border-border bg-blush-light p-4 text-sm text-primary">
            {message}
          </div>
        )}

        {canManageFunctions && showForm && (
          <section id="function-form" className="vivah-card mb-7 p-5 md:p-6">
            <h2 className="vivah-display text-2xl font-semibold text-primary">
              {editingId ? "Edit Function" : "Add a Function"}
            </h2>

          <form onSubmit={handleSubmit} className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label htmlFor="function-name" className="mb-2 block text-sm font-medium text-primary">
                Function Name *
              </label>
              <input id="function-name"
                required
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g. Haldi, Sangeet, Wedding"
                className="vivah-input w-full min-w-0"
              />
            </div>

            <div>
              <label htmlFor="function-event_date" className="mb-2 block text-sm font-medium text-primary">
                Date
              </label>
              <input id="function-event_date"
                type="date"
                value={form.event_date}
                onChange={(e) => updateField("event_date", e.target.value)}
                className="vivah-input w-full min-w-0"
              />
            </div>

            <div>
              <label htmlFor="function-start_time" className="mb-2 block text-sm font-medium text-primary">
                Start Time
              </label>
              <input id="function-start_time"
                type="time"
                value={form.start_time}
                onChange={(e) => updateField("start_time", e.target.value)}
                className="vivah-input w-full min-w-0"
              />
            </div>

            <div>
              <label htmlFor="function-end_time" className="mb-2 block text-sm font-medium text-primary">
                End Time
              </label>
              <input id="function-end_time"
                type="time"
                value={form.end_time}
                onChange={(e) => updateField("end_time", e.target.value)}
                className="vivah-input w-full min-w-0"
              />
            </div>

            <div>
              <label htmlFor="function-venue" className="mb-2 block text-sm font-medium text-primary">
                Venue
              </label>
              <input id="function-venue"
                value={form.venue}
                onChange={(e) => updateField("venue", e.target.value)}
                placeholder="Enter venue"
                className="vivah-input w-full min-w-0"
              />
            </div>

            <div>
              <label htmlFor="function-description" className="mb-2 block text-sm font-medium text-primary">
                Description
              </label>
              <input id="function-description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Optional details"
                className="vivah-input w-full min-w-0"
              />
            </div>

            <div className="flex flex-wrap gap-3 md:col-span-2 xl:col-span-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#502638] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:opacity-60"
              >
                {saving ? "Saving..." : editingId ? "Update Function" : "Add Function"}
              </button>

              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="rounded-xl border border-border bg-white px-6 py-3 text-sm font-medium text-primary hover:bg-blush-light disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
          </section>
        )}

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="vivah-display text-3xl font-semibold text-primary">Celebration Schedule</h2>
            <span className="rounded-full border border-border bg-white px-4 py-2 text-sm text-primary">
              {loading ? "Loading..." : `${functions.length} ${functions.length === 1 ? "function" : "functions"}`}
            </span>
          </div>

          {loading ? (
            <div className="vivah-card p-8 text-center text-sm text-muted">Loading functions...</div>
          ) : functions.length === 0 ? (
            <div className="vivah-card p-10 text-center">
              <WeddingArt variant="lotus" className="mx-auto mb-4 h-14 w-14 text-secondary" />
              <h3 className="vivah-display text-2xl text-primary">No functions added yet</h3>
              {canManageFunctions && (
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="mt-4 rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a]"
                >
                  + Add Function
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {functions.map((item) => (
                <article key={item.id} className="vivah-card flex min-w-0 flex-col overflow-hidden">
                  <div className="relative overflow-hidden border-b border-border bg-linear-to-br from-[#f4e1e7] to-[#fbf4ef] p-5">
                    <WeddingArt
                      variant={eventArt(item.name)}
                      className="pointer-events-none absolute -bottom-4 -right-2 h-36 w-36 text-secondary opacity-[0.12]"
                    />
                    <div className="relative flex items-start gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#ead1d9] bg-white/70">
                        <WeddingArt
                          variant={eventArt(item.name)}
                          className="h-8 w-8 text-secondary"
                        />
                      </span>
                      <div className="min-w-0">
                        <h3 className="vivah-display break-words text-3xl leading-tight font-semibold text-primary">
                          {item.name}
                        </h3>
                        <p className="mt-2 text-sm font-medium text-secondary">
                          {formatDate(item.event_date)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-4 p-5">
                    {(item.start_time || item.end_time) && (
                      <div className="flex items-start gap-3">
                        <VivahIcon name="clock" className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
                        <div>
                          <p className="text-xs text-muted">Time</p>
                          <p className="mt-1 text-sm font-medium">
                            {item.start_time
                              ? formatTime(item.start_time)
                              : "Start time not set"}
                            {item.end_time ? ` – ${formatTime(item.end_time)}` : ""}
                          </p>
                        </div>
                      </div>
                    )}

                    {item.venue && (
                      <div className="flex items-start gap-3">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-secondary">
                          <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                          <circle cx="12" cy="10" r="2.5" />
                        </svg>
                        <div className="min-w-0">
                          <p className="text-xs text-muted">Venue</p>
                          <p className="mt-1 break-words text-sm font-medium">{item.venue}</p>
                        </div>
                      </div>
                    )}

                    {item.description && (
                      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted">
                        {item.description}
                      </p>
                    )}

                    {canManageFunctions && (
                      <div className="mt-auto flex flex-wrap items-center gap-4 border-t border-border pt-4">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => startEditing(item)}
                          className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => deleteFunction(item.id)}
                          className="text-sm font-medium text-red-600 hover:underline disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
