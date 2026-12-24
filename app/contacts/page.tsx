"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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

      if (role !== "owner") {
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
}, [accessLoading, activeWedding, role, accessError]);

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
    setForm({ name: contact.name, role: contact.role, category: contact.category,
      phone: contact.phone, whatsapp: contact.whatsapp, notes: contact.notes });
    setEditingId(contact.id); setShowForm(true); setMessage("");
  }

  async function saveContact(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!weddingId) return;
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
        ? await supabase.from("wedding_contacts").update(payload).eq("id", editingId).eq("wedding_id", weddingId)
        : await supabase.from("wedding_contacts").insert(payload);
      if (result.error) throw result.error;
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
    if (!window.confirm(`Delete ${contact.name} from the contact directory?`)) return;
    const { error } = await supabase.from("wedding_contacts").delete()
      .eq("id", contact.id).eq("wedding_id", weddingId);
    if (error) setMessage(error.message);
    else { setContacts((old) => old.filter((c) => c.id !== contact.id)); setMessage("Contact deleted."); }
  }

  const whatsappUrl = (number: string) => `https://wa.me/91${number.replace(/\D/g, "").replace(/^91/, "")}`;

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4]">Loading contacts...</main>;
if (role !== "owner") {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-semibold">Access Restricted</h2>
        <p className="mt-3 text-sm text-[#82877f]">
          Only the wedding Owner can access the contact directory.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}

  return (
    <main className="min-h-screen bg-[#f8f7f4] p-5 text-[#292b28] md:p-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="text-sm text-[#829184]">← Back to Dashboard</Link>
          <p className="mt-3 text-sm text-[#82877f]">Vivah Wedding Workspace</p>
          <h1 className="mt-1 text-3xl font-semibold">Contact Directory</h1>
          <p className="mt-2 text-sm text-[#82877f]">Important family, vendor and emergency contacts in one place.</p>
        </div>
        <button onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); setMessage(""); }}
          className="rounded-xl bg-[#30483e] px-5 py-3 text-sm font-medium text-white">+ Add Contact</button>
      </header>

      {message && <div className="mb-5 rounded-xl border border-[#eae8e2] bg-white p-4 text-sm">{message}</div>}

      {showForm && (
        <form onSubmit={saveContact} className="mb-7 rounded-2xl border border-[#eae8e2] bg-white p-6">
          <h2 className="mb-5 text-lg font-semibold">{editingId ? "Edit Contact" : "Add a Contact"}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Contact name *" className="rounded-xl border p-3 text-sm" />
            <input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} placeholder="Role (e.g. Venue Manager)" className="rounded-xl border p-3 text-sm" />
            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="rounded-xl border p-3 text-sm">
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
            <input type="tel" inputMode="numeric" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="Phone number (10 digits)" className="rounded-xl border p-3 text-sm" />
            <input type="tel" inputMode="numeric" value={form.whatsapp} onChange={e => setForm({ ...form, whatsapp: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="WhatsApp number (10 digits)" className="rounded-xl border p-3 text-sm" />
            <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="Notes / additional details" className="min-h-20 rounded-xl border p-3 text-sm md:col-span-2" />
          </div>
          <div className="mt-5 flex gap-3">
            <button disabled={saving} className="rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Contact"}</button>
            <button type="button" onClick={resetForm} className="rounded-xl bg-[#f1f0ec] px-5 py-3 text-sm">Cancel</button>
          </div>
        </form>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <p className="mr-auto text-lg font-semibold">All Contacts ({filtered.length})</p>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contacts..." className="w-full rounded-xl border border-[#e6e4de] bg-white px-4 py-3 text-sm md:w-64" />
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="rounded-xl border border-[#e6e4de] bg-white px-3 py-3 text-sm">
          <option>All</option>{categories.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map(contact => (
          <article key={contact.id} className="rounded-2xl border border-[#eae8e2] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="font-semibold">{contact.name}</h2><p className="mt-1 text-sm text-[#82877f]">{contact.role || contact.category}</p></div>
              <span className="rounded-full bg-[#f1f0ec] px-3 py-1 text-xs">{contact.category}</span>
            </div>
            {contact.phone && <p className="mt-4 text-sm">Phone: {contact.phone}</p>}
            {contact.whatsapp && <p className="mt-1 text-sm">WhatsApp: {contact.whatsapp}</p>}
            {contact.notes && <p className="mt-3 text-sm text-[#82877f]">{contact.notes}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#f0efeb] pt-4">
              {contact.phone && <a href={`tel:${contact.phone}`} className="text-sm font-medium text-[#30483e] hover:underline">Call</a>}
              {contact.whatsapp && <a href={whatsappUrl(contact.whatsapp)} target="_blank" rel="noreferrer" className="text-sm font-medium text-[#24734b] hover:underline">WhatsApp ↗</a>}
              <button onClick={() => editContact(contact)} className="ml-auto text-sm text-[#30483e] hover:underline">Edit</button>
              <button onClick={() => deleteContact(contact)} className="text-sm text-red-600 hover:underline">Delete</button>
            </div>
          </article>
        ))}
        {filtered.length === 0 && <div className="rounded-2xl border border-[#eae8e2] bg-white p-10 text-center text-sm text-[#898d85] md:col-span-2 xl:col-span-3">No contacts found. Add a contact or adjust your search.</div>}
      </div>
    </main>
  );
}