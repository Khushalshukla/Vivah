"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

type Vendor = {
  id: string; name: string; category: string; phone: string; email: string;
  agreed_amount: number; booking_status: string; notes: string;
};
type Milestone = {
  id: string; vendor_id: string; title: string; amount: number; due_date: string | null; notes: string;
};
type Expense = {
  id: string; vendor_id: string | null; milestone_id: string | null; title: string;
  amount: number; status: string; expense_date: string | null; payment_method: string; notes: string;
};
const money = (n: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(n || 0);

export default function VendorsPage() {
      const { wedding: activeWedding, role, loading: accessLoading, error: accessError } =
    useWeddingAccess();
  const [weddingId, setWeddingId] = useState<string | null>(null);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [agreedAmount, setAgreedAmount] = useState("");
  const [bookingStatus, setBookingStatus] = useState("Enquiry");
  const [notes, setNotes] = useState("");

  const [selectedVendor, setSelectedVendor] = useState<string | null>(null);
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState("Advance");
  const [milestoneAmount, setMilestoneAmount] = useState("");
  const [milestoneDueDate, setMilestoneDueDate] = useState("");
  const [milestoneNotes, setMilestoneNotes] = useState("");

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [paymentMilestoneId, setPaymentMilestoneId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentNotes, setPaymentNotes] = useState("");

  async function loadData(id?: string) {
    const wid = id || weddingId;
    if (!wid) return;
    const [v, m, e] = await Promise.all([
      supabase.from("vendors").select("*").eq("wedding_id", wid).order("created_at", { ascending: false }),
      supabase.from("vendor_payment_milestones").select("*").eq("wedding_id", wid).order("due_date"),
      supabase.from("expenses").select("id,vendor_id,milestone_id,title,amount,status,expense_date,payment_method,notes").eq("wedding_id", wid),
    ]);
    if (v.error) throw v.error;
    if (m.error) throw m.error;
    if (e.error) throw e.error;
    setVendors((v.data || []).map((x) => ({
      id: x.id, name: x.name, category: x.category || "", phone: x.phone || "",
      email: x.email || "", agreed_amount: Number(x.agreed_amount || 0),
      booking_status: x.booking_status || "Enquiry", notes: x.notes || "",
    })));
    setMilestones((m.data || []).map((x) => ({
      id: x.id, vendor_id: x.vendor_id, title: x.title, amount: Number(x.amount || 0),
      due_date: x.due_date, notes: x.notes || "",
    })));
    setExpenses((e.data || []).map((x) => ({
      id: x.id, vendor_id: x.vendor_id, milestone_id: x.milestone_id, title: x.title || "",
      amount: Number(x.amount || 0), status: x.status, expense_date: x.expense_date,
      payment_method: x.payment_method || "", notes: x.notes || "",
    })));
  }

  useEffect(() => {
  async function init() {
    if (accessLoading) return;

    try {
      if (accessError) throw new Error(accessError);

      if (!activeWedding) {
        throw new Error("Wedding workspace not found.");
      }

      if (role !== "owner" && role !== "admin") {
        throw new Error("You do not have permission to access vendors.");
      }

      setWeddingId(activeWedding.id);
      await loadData(activeWedding.id);
    } catch (err) {
      console.error("Vendor loading error:", err);
      setMessage(
        err instanceof Error ? err.message : "Could not load vendors."
      );
    } finally {
      setLoading(false);
    }
  }

  init();
}, [accessLoading, activeWedding, role, accessError]);

  const financials = useMemo(() => vendors.map((v) => {
    const paid = expenses.filter((e) => e.vendor_id === v.id && e.status === "Paid")
      .reduce((s, e) => s + e.amount, 0);
    return { ...v, paid, outstanding: Math.max(0, v.agreed_amount - paid) };
  }), [vendors, expenses]);
  const filtered = financials.filter((v) =>
    `${v.name} ${v.category} ${v.phone}`.toLowerCase().includes(search.toLowerCase()));
  const selected = financials.find((v) => v.id === selectedVendor);
  const selectedMilestones = milestones.filter((m) => m.vendor_id === selectedVendor);
  const selectedPayments = expenses.filter((e) => e.vendor_id === selectedVendor);
  const totalAgreed = vendors.reduce((s, v) => s + v.agreed_amount, 0);
  const totalPaid = financials.reduce((s, v) => s + v.paid, 0);
  const totalOutstanding = financials.reduce((s, v) => s + v.outstanding, 0);

  function resetVendorForm() {
    setName(""); setCategory(""); setPhone(""); setEmail(""); setAgreedAmount("");
    setBookingStatus("Enquiry"); setNotes(""); setEditingId(null); setShowForm(false);
  }
  function editVendor(v: Vendor) {
    setEditingId(v.id); setName(v.name); setCategory(v.category); setPhone(v.phone);
    setEmail(v.email); setAgreedAmount(String(v.agreed_amount));
    setBookingStatus(v.booking_status); setNotes(v.notes); setShowForm(true); setMessage("");
  }
  async function saveVendor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!weddingId) return;
    setSaving(true); setMessage("");
    const payload = { name: name.trim(), category: category.trim() || null, phone: phone.trim() || null,
      email: email.trim() || null, agreed_amount: Number(agreedAmount || 0),
      booking_status: bookingStatus, notes: notes.trim() || null };
    try {
      const result = editingId
        ? await supabase.from("vendors").update(payload).eq("id", editingId).eq("wedding_id", weddingId)
        : await supabase.from("vendors").insert({ wedding_id: weddingId, ...payload });
      if (result.error) throw result.error;
      const wasEditing = Boolean(editingId);
      resetVendorForm(); setMessage(wasEditing ? "Vendor updated successfully." : "Vendor added successfully.");
      await loadData();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save vendor."); }
    finally { setSaving(false); }
  }
  
async function deleteVendor(v: Vendor) {
  if (!window.confirm(
    `Delete ${v.name}? Existing payment records will be retained as general expenses, but unlinked from this vendor.`
  )) return;

  setSaving(true);
  setMessage("");

  try {
    // Preserve expense records but remove their vendor/milestone links.
    const { error: expenseError } = await supabase
      .from("expenses")
      .update({ vendor_id: null, milestone_id: null })
      .eq("vendor_id", v.id)
      .eq("wedding_id", weddingId);

    if (expenseError) throw expenseError;

    // Delete the vendor's milestones.
    const { error: milestoneError } = await supabase
      .from("vendor_payment_milestones")
      .delete()
      .eq("vendor_id", v.id)
      .eq("wedding_id", weddingId);

    if (milestoneError) throw milestoneError;

    // Finally delete the vendor.
    const { error: vendorError } = await supabase
      .from("vendors")
      .delete()
      .eq("id", v.id)
      .eq("wedding_id", weddingId);

    if (vendorError) throw vendorError;

    setSelectedVendor(null);
    setMessage("Vendor deleted. Existing payments have been retained in Expenses.");
    await loadData();
  } catch (err) {
    console.error("Vendor deletion error:", err);
    setMessage(
      err instanceof Error ? err.message : "Could not delete vendor."
    );
  } finally {
    setSaving(false);
  }
}


  function resetMilestoneForm() {
    setEditingMilestoneId(null); setMilestoneTitle("Advance"); setMilestoneAmount("");
    setMilestoneDueDate(""); setMilestoneNotes(""); setShowMilestoneForm(false);
  }
  function editMilestone(m: Milestone) {
    setEditingMilestoneId(m.id); setMilestoneTitle(m.title); setMilestoneAmount(String(m.amount));
    setMilestoneDueDate(m.due_date || ""); setMilestoneNotes(m.notes); setShowMilestoneForm(true);
    setShowPaymentForm(false);
  }
  async function saveMilestone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!weddingId || !selectedVendor) return;
    setSaving(true); setMessage("");
    const payload = { title: milestoneTitle.trim(), amount: Number(milestoneAmount),
      due_date: milestoneDueDate || null, notes: milestoneNotes.trim() || null };
    try {
      const result = editingMilestoneId
        ? await supabase.from("vendor_payment_milestones").update(payload)
            .eq("id", editingMilestoneId).eq("wedding_id", weddingId)
        : await supabase.from("vendor_payment_milestones").insert({
            wedding_id: weddingId, vendor_id: selectedVendor, ...payload });
      if (result.error) throw result.error;
      const wasEditing = Boolean(editingMilestoneId);
      resetMilestoneForm(); setMessage(wasEditing ? "Milestone updated." : "Payment milestone added.");
      await loadData();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save milestone."); }
    finally { setSaving(false); }
  }
  async function deleteMilestone(m: Milestone) {
    const linkedPayments = expenses.filter((e) => e.milestone_id === m.id);
    const warning = linkedPayments.length
      ? `This milestone has ${linkedPayments.length} linked payment(s). Deleting it will keep those expense records but unlink them from the milestone. Continue?`
      : `Delete the "${m.title}" milestone?`;
    if (!window.confirm(warning)) return;
    setSaving(true);
    try {
      if (linkedPayments.length) {
        const { error: unlinkError } = await supabase.from("expenses").update({ milestone_id: null })
          .eq("milestone_id", m.id).eq("wedding_id", weddingId);
        if (unlinkError) throw unlinkError;
      }
      const { error } = await supabase.from("vendor_payment_milestones").delete()
        .eq("id", m.id).eq("wedding_id", weddingId);
      if (error) throw error;
      setMessage("Milestone deleted. Existing payment records were retained.");
      await loadData();
    } catch (err: any) {
  console.error("Milestone deletion error:", err);
  setMessage(err?.message || JSON.stringify(err) || "Could not delete milestone.");
}
    finally { setSaving(false); }
  }

  function resetPaymentForm() {
    setEditingPaymentId(null); setPaymentMilestoneId(""); setPaymentAmount("");
    setPaymentDate(""); setPaymentMethod("Bank Transfer"); setPaymentNotes(""); setShowPaymentForm(false);
  }
  function editPayment(e: Expense) {
    setEditingPaymentId(e.id); setPaymentMilestoneId(e.milestone_id || "");
    setPaymentAmount(String(e.amount)); setPaymentDate(e.expense_date || "");
    setPaymentMethod(e.payment_method || "Bank Transfer"); setPaymentNotes(e.notes || "");
    setShowPaymentForm(true); setShowMilestoneForm(false);
  }
  async function savePayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!weddingId || !selectedVendor) return;
    setSaving(true); setMessage("");
    const vendor = vendors.find((v) => v.id === selectedVendor);
    const milestone = milestones.find((m) => m.id === paymentMilestoneId);
    const payload = {
      milestone_id: paymentMilestoneId || null,
      title: milestone ? `${vendor?.name || "Vendor"} – ${milestone.title}` : `Payment to ${vendor?.name || "Vendor"}`,
      category: vendor?.category || "Vendor", amount: Number(paymentAmount),
      expense_date: paymentDate || null, payment_method: paymentMethod,
      status: "Paid", notes: paymentNotes.trim() || null,
    };
    try {
      const result = editingPaymentId
        ? await supabase.from("expenses").update(payload).eq("id", editingPaymentId).eq("wedding_id", weddingId)
        : await supabase.from("expenses").insert({ wedding_id: weddingId, vendor_id: selectedVendor, ...payload });
      if (result.error) throw result.error;
      const wasEditing = Boolean(editingPaymentId);
      resetPaymentForm(); setMessage(wasEditing ? "Payment updated in Expenses." : "Payment recorded and added to Expenses.");
      await loadData();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save payment."); }
    finally { setSaving(false); }
  }
  async function deletePayment(e: Expense) {
    if (!window.confirm(`Delete this payment of ${money(e.amount)}? It will also be removed from Expenses and the vendor balance will update.`)) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", e.id).eq("wedding_id", weddingId);
      if (error) throw error;
      setMessage("Payment deleted from Expenses."); await loadData();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not delete payment."); }
    finally { setSaving(false); }
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4]">Loading your vendors...</main>;
if (role !== "owner" && role !== "admin") {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-semibold">Access Restricted</h2>
        <p className="mt-3 text-sm text-[#82877f]">
          You do not have permission to view wedding vendors.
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
    <main className="min-h-screen bg-[#f8f7f4] text-[#292b28]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eae8e2] bg-white px-6 py-5 md:px-10">
        <div><Link href="/" className="text-sm text-[#829184]">← Back to Dashboard</Link>
          <h1 className="mt-2 text-2xl font-semibold">Vendor Management</h1>
          <p className="mt-1 text-sm text-[#898d85]">Manage wedding vendors, contracts and payment schedules.</p>
        </div>
        <button onClick={() => { resetVendorForm(); setShowForm(true); setMessage(""); }} className="rounded-xl bg-[#30483e] px-5 py-3 text-sm font-medium text-white">+ Add Vendor</button>
      </header>
      <section className="p-6 md:p-10">
        {message && <div className="mb-5 rounded-xl border border-[#eae8e2] bg-white p-4 text-sm">{message}</div>}
        <div className="mb-7 grid gap-4 sm:grid-cols-3">
          {[["Agreed Vendor Amount", money(totalAgreed)], ["Vendor Payments Made", money(totalPaid)], ["Outstanding Balance", money(totalOutstanding)]].map(([label, value]) =>
            <div key={label} className="rounded-2xl border border-[#eae8e2] bg-white p-5"><p className="text-sm text-[#858981]">{label}</p><p className="mt-3 text-2xl font-semibold">{value}</p></div>)}
        </div>
        {showForm && <form onSubmit={saveVendor} className="mb-7 rounded-2xl border border-[#eae8e2] bg-white p-6">
          <h2 className="mb-5 text-lg font-semibold">{editingId ? "Edit Vendor" : "Add a Vendor"}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <input required placeholder="Vendor / business name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border p-3 text-sm" />
            <input placeholder="Category (e.g. Photographer, Decor)" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border p-3 text-sm" />
            <input type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-xl border p-3 text-sm" />
            <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border p-3 text-sm" />
            <input required type="number" min="0" step="0.01" placeholder="Agreed contract amount (₹)" value={agreedAmount} onChange={(e) => setAgreedAmount(e.target.value)} className="rounded-xl border p-3 text-sm" />
            <select value={bookingStatus} onChange={(e) => setBookingStatus(e.target.value)} className="rounded-xl border p-3 text-sm"><option>Enquiry</option><option>Shortlisted</option><option>Booked</option><option>Completed</option><option>Cancelled</option></select>
            <textarea placeholder="Notes / contract details" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-24 rounded-xl border p-3 text-sm md:col-span-2" />
          </div>
          <div className="mt-5 flex gap-3"><button disabled={saving} className="rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Vendor"}</button><button type="button" onClick={resetVendorForm} className="rounded-xl bg-[#f1f0ec] px-5 py-3 text-sm">Cancel</button></div>
        </form>}
        <div className="mb-5 flex flex-wrap items-center gap-3"><h2 className="mr-auto text-lg font-semibold">All Vendors</h2><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search vendors or category..." className="w-full rounded-xl border border-[#e6e4de] bg-white px-4 py-3 text-sm md:w-72" /></div>
        <div className="overflow-x-auto rounded-2xl border border-[#eae8e2] bg-white"><table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-[#f5f3ee] text-[#777d73]"><tr><th className="p-4">Vendor</th><th className="p-4">Category</th><th className="p-4">Agreed Amount</th><th className="p-4">Paid</th><th className="p-4">Outstanding</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
          <tbody>{filtered.map((v) => <tr key={v.id} className="border-t border-[#efeee9]">
            <td className="p-4"><button onClick={() => setSelectedVendor(selectedVendor === v.id ? null : v.id)} className="text-left font-medium text-[#30483e] hover:underline">{v.name}</button><div className="mt-1 text-xs text-[#898d85]">{v.phone || v.email || "—"}</div></td>
            <td className="p-4">{v.category || "—"}</td><td className="p-4">{money(v.agreed_amount)}</td><td className="p-4">{money(v.paid)}</td><td className="p-4 font-medium">{money(v.outstanding)}</td><td className="p-4">{v.booking_status}</td>
            <td className="p-4"><div className="flex gap-3"><button onClick={() => editVendor(v)} className="font-medium text-[#30483e] hover:underline">Edit</button><button onClick={() => deleteVendor(v)} className="font-medium text-red-600 hover:underline">Delete</button></div></td>
          </tr>)}{filtered.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-[#898d85]">No vendors found. Add your first vendor to get started.</td></tr>}</tbody>
        </table></div>

        {selected && <section className="mt-7 rounded-2xl border border-[#eae8e2] bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{selected.name} – Payment Schedule</h2><p className="mt-1 text-sm text-[#898d85]">Milestones are planned payments; payments below are money actually paid. Agreed: {money(selected.agreed_amount)} · Paid: {money(selected.paid)} · Balance: {money(selected.outstanding)}</p></div>
            <div className="flex flex-wrap gap-2"><button onClick={() => { resetMilestoneForm(); setShowMilestoneForm(true); setShowPaymentForm(false); }} className="rounded-xl border border-[#30483e] px-4 py-2 text-sm font-medium text-[#30483e]">+ Add Milestone</button><button onClick={() => { resetPaymentForm(); setShowPaymentForm(true); setShowMilestoneForm(false); }} className="rounded-xl bg-[#30483e] px-4 py-2 text-sm font-medium text-white">Record Payment</button></div>
          </div>
          {showMilestoneForm && <form onSubmit={saveMilestone} className="mt-5 grid gap-3 rounded-xl bg-[#f8f7f4] p-4 md:grid-cols-2">
            <input required value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} placeholder="Milestone (e.g. Advance)" className="rounded-lg border bg-white p-3 text-sm" />
            <input required type="number" min="0.01" step="0.01" value={milestoneAmount} onChange={(e) => setMilestoneAmount(e.target.value)} placeholder="Scheduled amount (₹)" className="rounded-lg border bg-white p-3 text-sm" />
            <input type="date" value={milestoneDueDate} onChange={(e) => setMilestoneDueDate(e.target.value)} className="rounded-lg border bg-white p-3 text-sm" />
            <input value={milestoneNotes} onChange={(e) => setMilestoneNotes(e.target.value)} placeholder="Notes (optional)" className="rounded-lg border bg-white p-3 text-sm" />
            <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-lg bg-[#30483e] px-4 py-2 text-sm text-white">{saving ? "Saving..." : editingMilestoneId ? "Update Milestone" : "Save Milestone"}</button><button type="button" onClick={resetMilestoneForm} className="rounded-lg bg-white px-4 py-2 text-sm">Cancel</button></div>
          </form>}
          {showPaymentForm && <form onSubmit={savePayment} className="mt-5 grid gap-3 rounded-xl bg-[#f8f7f4] p-4 md:grid-cols-2">
            <select value={paymentMilestoneId} onChange={(e) => setPaymentMilestoneId(e.target.value)} className="rounded-lg border bg-white p-3 text-sm"><option value="">General vendor payment (not linked to milestone)</option>{selectedMilestones.map((m) => <option key={m.id} value={m.id}>{m.title} – {money(m.amount)}</option>)}</select>
            <input required type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="Actual amount paid (₹)" className="rounded-lg border bg-white p-3 text-sm" />
            <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="rounded-lg border bg-white p-3 text-sm" />
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="rounded-lg border bg-white p-3 text-sm"><option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option><option>Card</option><option>Other</option></select>
            <input value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} placeholder="Notes (optional)" className="rounded-lg border bg-white p-3 text-sm md:col-span-2" />
            <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-lg bg-[#30483e] px-4 py-2 text-sm text-white">{saving ? "Saving..." : editingPaymentId ? "Update Payment" : "Save Payment"}</button><button type="button" onClick={resetPaymentForm} className="rounded-lg bg-white px-4 py-2 text-sm">Cancel</button></div>
            <p className="text-xs text-[#898d85] md:col-span-2">This payment is also recorded in Expenses. Editing or deleting it here updates that same expense record.</p>
          </form>}

          <h3 className="mt-6 mb-2 text-sm font-semibold text-[#555b53]">Planned payment milestones</h3>
          <div className="overflow-x-auto rounded-xl border border-[#eae8e2]"><table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-[#f5f3ee] text-[#777d73]"><tr><th className="p-3">Milestone</th><th className="p-3">Due Date</th><th className="p-3">Scheduled</th><th className="p-3">Paid</th><th className="p-3">Remaining</th><th className="p-3">Actions</th></tr></thead>
            <tbody>{selectedMilestones.map((m) => { const paid = selectedPayments.filter((e) => e.milestone_id === m.id && e.status === "Paid").reduce((s, e) => s + e.amount, 0); return <tr key={m.id} className="border-t border-[#efeee9]"><td className="p-3 font-medium">{m.title}<div className="text-xs text-[#898d85]">{m.notes}</div></td><td className="p-3">{m.due_date || "—"}</td><td className="p-3">{money(m.amount)}</td><td className="p-3">{money(paid)}</td><td className="p-3">{money(Math.max(0, m.amount - paid))}</td><td className="p-3"><div className="flex gap-3"><button onClick={() => editMilestone(m)} className="text-[#30483e] hover:underline">Edit</button><button disabled={saving} onClick={() => deleteMilestone(m)} className="text-red-600 hover:underline disabled:opacity-50">Delete</button></div></td></tr>; })}
              {selectedMilestones.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-[#898d85]">No payment milestones added yet.</td></tr>}</tbody>
          </table></div>

          <h3 className="mt-6 mb-2 text-sm font-semibold text-[#555b53]">Actual payments recorded</h3>
          <div className="overflow-x-auto rounded-xl border border-[#eae8e2]"><table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-[#f5f3ee] text-[#777d73]"><tr><th className="p-3">Payment</th><th className="p-3">Date</th><th className="p-3">Amount</th><th className="p-3">Method</th><th className="p-3">Actions</th></tr></thead>
            <tbody>{selectedPayments.map((e) => <tr key={e.id} className="border-t border-[#efeee9]"><td className="p-3 font-medium">{e.title || "Vendor payment"}<div className="text-xs text-[#898d85]">{e.notes}</div></td><td className="p-3">{e.expense_date || "—"}</td><td className="p-3">{money(e.amount)}</td><td className="p-3">{e.payment_method || "—"}</td><td className="p-3"><div className="flex gap-3"><button onClick={() => editPayment(e)} className="text-[#30483e] hover:underline">Edit</button><button disabled={saving} onClick={() => deletePayment(e)} className="text-red-600 hover:underline disabled:opacity-50">Delete</button></div></td></tr>)}
              {selectedPayments.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-[#898d85]">No payments recorded yet.</td></tr>}</tbody>
          </table></div>
        </section>}
      </section>
    </main>
  );
}
