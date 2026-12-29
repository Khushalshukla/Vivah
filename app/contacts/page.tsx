"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

type Contact = {
  id: string;
  name: string;
  role: string;
  category: string;
  phone: string;
  whatsapp: string;
  notes: string;
};

const categories = ["Family", "Vendor", "Transport", "Venue", "Medical", "Emergency", "Other"];
const emptyForm = { name: "", role: "", category: "Family", phone: "", whatsapp: "", notes: "" };

export default function ContactsPage() {
  const { wedding: activeWedding, role, loading: accessLoading, error: accessError } =
    useWeddingAccess();
  const canViewContacts =
    role === "owner" || role === "admin" || role === "member" || role === "viewer";
  const canManageContacts =
    !accessLoading && !accessError && !!activeWedding && (role === "owner" || role === "admin");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [weddingId, setWeddingId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

 useEffect(() => {
  async function init() {
    if (accessLoading) return;

    try {
      if (accessError) throw new Error(accessError);

      if (!activeWedding) {
        throw new Error("Wedding workspace not found.");
      }

      if (!canViewContacts) {
        throw new Error("You do not have permission to access wedding contacts.");
      }

      setWeddingId(activeWedding.id);
      await loadContacts(activeWedding.id);
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Could not load contacts."
      );
    } finally {
      setLoading(false);
    }
  }

  init();
}, [accessLoading, activeWedding, canViewContacts, accessError]);

 async function loadContacts(weddingIdToLoad: string) {
  setLoading(true);

  try {
    const { data, error } = await supabase
      .from("wedding_contacts")
      .select("*")
      .eq("wedding_id", weddingIdToLoad)
      .order("name", { ascending: true });

    if (error) throw error;

    setContacts((data || []).map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role || "",
      category: c.category || "Other",
      phone: c.phone || "",
      whatsapp: c.whatsapp || "",
      notes: c.notes || "",
    })));
  } catch (err) {
    setMessage(
      err instanceof Error ? err.message : "Could not load contacts."
    );
  } finally {
    setLoading(false);
  }
}

  const filtered = useMemo(() => contacts.filter((c) => {
    const q = search.toLowerCase();
    const matches = `${c.name} ${c.role} ${c.category} ${c.phone} ${c.whatsapp} ${c.notes}`.toLowerCase().includes(q);
    return matches && (categoryFilter === "All" || c.category === categoryFilter);
  }), [contacts, search, categoryFilter]);

  function resetForm() {
    setForm(emptyForm); setEditingId(null); setShowForm(false);
  }

  function editContact(contact: Contact) {
    if (!canManageContacts || saving || weddingId !== activeWedding?.id) return;
    setForm({ name: contact.name, role: contact.role, category: contact.category,
      phone: contact.phone, whatsapp: contact.whatsapp, notes: contact.notes });
    setEditingId(contact.id); setShowForm(true); setMessage("");
  }

  async function saveContact(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageContacts || !weddingId || weddingId !== activeWedding?.id || saving) return;
    setSaving(true); setMessage("");
    const payload = {
      wedding_id: weddingId,
      name: form.name.trim(),
      role: form.role.trim() || null,
      category: form.category,
      phone: form.phone.replace(/\D/g, "") || null,
      whatsapp: form.whatsapp.replace(/\D/g, "") || null,
      notes: form.notes.trim() || null,
    };

    try {
      const result = editingId
        ? await supabase.from("wedding_contacts").update(payload).eq("id", editingId).eq("wedding_id", weddingId).select("id").maybeSingle()
        : await supabase.from("wedding_contacts").insert(payload).select("id").maybeSingle();
      if (result.error) throw new Error(result.error.message);
      if (!result.data) throw new Error("Contact could not be saved. Check your workspace permissions.");
      resetForm();
      setMessage(editingId ? "Contact updated successfully." : "Contact added successfully.");
      await loadContacts(weddingId);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save contact.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteContact(contact: Contact) {
    if (!canManageContacts || !weddingId || weddingId !== activeWedding?.id || saving) return;
    if (!window.confirm(`Delete ${contact.name} from the contact directory?`)) return;
    setSaving(true);
    setMessage("");
    try {
      const { data, error } = await supabase.from("wedding_contacts").delete()
        .eq("id", contact.id).eq("wedding_id", weddingId).select("id").maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new Error("Contact could not be deleted. Check your workspace permissions.");
      setContacts((old) => old.filter((c) => c.id !== contact.id));
      setMessage("Contact deleted.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not delete contact.");
    } finally {
      setSaving(false);
    }
  }

  const whatsappUrl = (number: string) => {
    const digits = number.replace(/\D/g, "");
    const localNumber = digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits;
    return localNumber.length === 10 ? `https://wa.me/91${localNumber}` : null;
  };

  if (loading || accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-16 w-16 text-secondary" />
          <p className="text-sm text-muted">Loading contacts...</p>
        </div>
      </main>
    );
  }
if (accessError || !activeWedding || !canViewContacts) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="vivah-card max-w-md p-8 text-center">
        <h2 className="vivah-display text-3xl text-primary">Access Restricted</h2>
        <p className="mt-3 text-sm text-muted">
          You must be a member of this wedding workspace to access its contact directory.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-[#502638] px-5 py-3 text-sm text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-[1600px] px-5 pb-10 pt-7 md:px-8 xl:px-10">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="text-sm text-secondary">← Back to Dashboard</Link>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="vivah-page-title">Contact Directory</h1>
            <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
          </div>
          <p className="mt-2 text-sm text-muted">Important family, vendor and emergency contacts in one place.</p>
        </div>
        {canManageContacts && (
          <button disabled={saving} onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); setMessage(""); }}
            className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50">+ Add Contact</button>
        )}
      </header>

      {message && <div role="status" className="mb-5 rounded-xl border border-border bg-blush-light p-4 text-sm text-primary">{message}</div>}

      {canManageContacts && showForm && (
        <form onSubmit={saveContact} className="mb-7 vivah-card p-6">
          <h2 className="mb-5 vivah-display text-2xl font-semibold text-primary">{editingId ? "Edit Contact" : "Add a Contact"}</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Contact name</span>
              <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Contact name *" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Role</span>
              <input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="Role (e.g. Venue Manager)" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Category</span>
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="vivah-input w-full min-w-0">
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Phone number</span>
              <input type="tel" inputMode="numeric" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="Phone number (10 digits)" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">WhatsApp number</span>
              <input type="tel" inputMode="numeric" value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="WhatsApp number (10 digits)" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0 md:col-span-2 xl:col-span-3">
              <span className="mb-2 block text-sm font-medium text-primary">Notes / additional details</span>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Notes / additional details" className="min-h-20 vivah-input w-full min-w-0" />
            </label>
          </div>
          <div className="mt-5 flex gap-3">
            <button disabled={saving} className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Contact"}</button>
            <button type="button" onClick={resetForm} className="rounded-xl bg-blush-light px-5 py-3 text-sm font-medium text-primary hover:bg-[#ead1d9]">Cancel</button>
          </div>
        </form>
      )}

      <div className="mb-5">
        <h2 className="vivah-display mb-4 text-2xl font-semibold text-primary">All Contacts ({filtered.length})</h2>
        <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, role, phone..." aria-label="Search contacts" className="vivah-input w-full" />
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} aria-label="Filter contacts by category" className="vivah-input w-full">
            <option value="All">All categories</option>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map(contact => {
          const whatsapp = whatsappUrl(contact.whatsapp);
          const initials = contact.name.trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
          return (
            <article key={contact.id} className="vivah-card flex min-w-0 flex-col overflow-hidden">
              <div className="relative overflow-hidden border-b border-border bg-linear-to-br from-[#f4e1e7] to-[#fbf4ef] p-5">
                <WeddingArt variant="botanical" className="pointer-events-none absolute -bottom-5 -right-5 h-32 w-32 text-secondary opacity-[0.10]" />
                <div className="relative flex items-start gap-3">
                  <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#ead1d9] bg-white/80 text-lg font-semibold text-primary">
                    {initials || <VivahIcon name="guests" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="vivah-display break-words text-2xl font-semibold text-primary">{contact.name}</h3>
                    {contact.role && <p className="mt-1 break-words text-sm text-muted">{contact.role}</p>}
                    <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${contact.category === "Emergency" || contact.category === "Medical" ? "bg-rose-100 text-rose-800" : "bg-white/80 text-primary"}`}>
                      {contact.category}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-3 p-5">
                {contact.phone && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-muted">Phone</span>
                    <span className="font-medium text-primary">{contact.phone}</span>
                  </div>
                )}
                {contact.whatsapp && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-muted">WhatsApp</span>
                    <span className="font-medium text-primary">{contact.whatsapp}</span>
                  </div>
                )}
                {contact.whatsapp && !whatsapp && (
                  <p className="text-xs text-amber-800">This contact does not have a valid 10-digit WhatsApp number.</p>
                )}
                {contact.notes && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted">{contact.notes}</p>}

                <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  {contact.phone && (
                    <a href={`tel:${contact.phone}`} className="inline-flex items-center gap-2 rounded-lg bg-blush-light px-3 py-2 text-sm font-medium text-primary hover:bg-[#ead1d9]">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
                        <path d="M22 16.9v3a2 2 0 0 1-2.2 2A18.8 18.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 2.1l-1.3 1.3a15 15 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.6l3 .5a2 2 0 0 1 1.7 2Z" />
                      </svg>
                      Call
                    </a>
                  )}
                  {whatsapp && (
                    <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-lg bg-[#e8f5ec] px-3 py-2 text-sm font-medium text-[#217346] hover:bg-[#d9efdf]">
                      WhatsApp ↗
                    </a>
                  )}
                  {canManageContacts && (
                    <>
                      <button disabled={saving} onClick={() => { editContact(contact); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="ml-auto text-sm font-medium text-primary hover:underline disabled:opacity-50">Edit</button>
                      <button disabled={saving} onClick={() => deleteContact(contact)} className="text-sm font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="vivah-card p-10 text-center md:col-span-2 xl:col-span-3">
            <WeddingArt variant="lotus" className="mx-auto mb-3 h-12 w-12 text-secondary" />
            <h3 className="vivah-display text-2xl text-primary">No contacts found</h3>
            <p className="mt-2 text-sm text-muted">{canManageContacts ? "Add a contact or adjust your search." : "Try a different search or category."}</p>
          </div>
        )}
      </div>
      </div>
    </main>
  );
}
