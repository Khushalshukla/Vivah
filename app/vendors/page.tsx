"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";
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

  function toggleVendorDetails(id: string) {
    resetMilestoneForm();
    resetPaymentForm();
    setSelectedVendor(selectedVendor === id ? null : id);
  }

  useEffect(() => {
    if (selectedVendor) {
      document.getElementById("vendor-payment-schedule")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [selectedVendor]);

  // Scroll to the active form on phones, leaving the desktop workflow intact.
  useEffect(() => {
    if (showForm && window.matchMedia("(max-width: 767px)").matches) {
      document.getElementById("vendor-form")?.scrollIntoView({ block: "start" });
    }
  }, [showForm, editingId]);

  useEffect(() => {
    if (showMilestoneForm && window.matchMedia("(max-width: 767px)").matches) {
      document.getElementById("vendor-milestone-form")?.scrollIntoView({ block: "start" });
    }
  }, [showMilestoneForm, editingMilestoneId]);

  useEffect(() => {
    if (showPaymentForm && window.matchMedia("(max-width: 767px)").matches) {
      document.getElementById("vendor-payment-form")?.scrollIntoView({ block: "start" });
    }
  }, [showPaymentForm, editingPaymentId]);

  if (loading || accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-16 w-16 text-secondary" />
          <p className="text-sm text-muted">Loading your vendors...</p>
        </div>
      </main>
    );
  }
if (accessError || !activeWedding || (role !== "owner" && role !== "admin")) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="vivah-card max-w-md p-8 text-center">
        <h2 className="vivah-display text-3xl text-primary">Access Restricted</h2>
        <p className="mt-3 text-sm text-muted">
          You do not have permission to view wedding vendors.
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
      <header className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-4 md:gap-5 md:px-8 md:pb-6 md:pt-7 xl:px-10">
        <div><Link href="/" className="text-sm text-secondary">← Back to Dashboard</Link>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="vivah-page-title">Vendor Management</h1>
            <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
          </div>
          <p className="mt-1 text-sm text-muted">Manage wedding vendors, contracts and payment schedules.</p>
        </div>
        <button disabled={saving} onClick={() => { resetVendorForm(); setShowForm(true); setMessage(""); }} className="w-full rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50 sm:w-auto">+ Add Vendor</button>
      </header>
      <section className="mx-auto w-full max-w-[1600px] px-4 pb-10 md:px-8 xl:px-10">
        {message && <div role="status" className="mb-5 rounded-xl border border-border bg-blush-light p-4 text-sm text-primary">{message}</div>}
        {/* Compact mobile summary */}
        <div className="mb-5 grid grid-cols-2 gap-2 sm:hidden">
          <div className="col-span-2 min-w-0 rounded-xl bg-[#502638] p-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#ead1d9]">Agreed Vendor Amount</p>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-gold">
                <VivahIcon name="wallet" />
              </span>
            </div>
            <p className="mt-1 break-words text-3xl font-semibold tracking-tight tabular-nums">{money(totalAgreed)}</p>
          </div>
          {[
            ["Payments Made", money(totalPaid)],
            ["Outstanding", money(totalOutstanding)],
          ].map(([label, value]) => (
            <div key={label} className="vivah-card min-w-0 p-3">
              <p className="text-xs font-medium text-muted">{label}</p>
              <p className="mt-1.5 break-words text-xl font-semibold tracking-tight text-primary tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {/* Original desktop summary */}
        <div className="mb-7 hidden gap-4 sm:grid sm:grid-cols-3">
          {[["Agreed Vendor Amount", money(totalAgreed)], ["Vendor Payments Made", money(totalPaid)], ["Outstanding Balance", money(totalOutstanding)]].map(([label, value]) =>
            <div key={label} className="vivah-card min-w-0 p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-muted">{label}</p>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blush-light text-secondary">
                  <VivahIcon name={label === "Outstanding Balance" ? "clock" : label === "Vendor Payments Made" ? "tasks" : "wallet"} />
                </span>
              </div>
              <p className="mt-4 break-words text-3xl font-semibold tracking-tight text-primary">{value}</p>
            </div>)}
        </div>
        {showForm && <form id="vendor-form" onSubmit={saveVendor} className="mb-7 scroll-mt-24 vivah-card p-4 md:p-6">
          <h2 className="mb-5 vivah-display text-2xl font-semibold text-primary">{editingId ? "Edit Vendor" : "Add a Vendor"}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Vendor name</span>
              <input required placeholder="Vendor / business name" value={name} onChange={(e) => setName(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Category</span>
              <input placeholder="Category (e.g. Photographer, Decor)" value={category} onChange={(e) => setCategory(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Phone number</span>
              <input type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Email address</span>
              <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Agreed contract amount (₹)</span>
              <input required type="number" min="0" step="0.01" placeholder="Agreed contract amount (₹)" value={agreedAmount} onChange={(e) => setAgreedAmount(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Booking status</span>
              <select value={bookingStatus} onChange={(e) => setBookingStatus(e.target.value)} className="vivah-input w-full min-w-0"><option>Enquiry</option><option>Shortlisted</option><option>Booked</option><option>Completed</option><option>Cancelled</option></select>
            </label>
            <label className="block min-w-0 md:col-span-2">
              <span className="mb-2 block text-sm font-medium text-primary">Notes / contract details</span>
              <textarea placeholder="Notes / contract details" value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-24 vivah-input w-full min-w-0" />
            </label>
          </div>
          <div className="mt-5 flex gap-3"><button disabled={saving} className="rounded-xl bg-[#502638] px-5 py-3 text-sm text-white disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Vendor"}</button><button type="button" disabled={saving} onClick={resetVendorForm} className="rounded-xl bg-blush-light px-5 py-3 text-sm font-medium text-primary">Cancel</button></div>
        </form>}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 md:mb-5 md:gap-3">
          <h2 className="vivah-display text-2xl font-semibold text-primary">All Vendors ({filtered.length})</h2>
          <div className="w-full sm:w-80">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search vendors or category..." aria-label="Search vendors" className="vivah-input w-full" />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="vivah-card p-8 text-center text-sm text-muted">
            No vendors found. Add your first vendor or adjust your search.
          </div>
        ) : (
          <div className="grid gap-3 md:gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {filtered.map((v) => {
              const paymentProgress = v.agreed_amount > 0
                ? Math.min(100, Math.max(0, (v.paid / v.agreed_amount) * 100))
                : 0;
              const isSelected = selectedVendor === v.id;
              return (
                <article key={v.id} className={`vivah-card flex min-w-0 flex-col overflow-hidden ${isSelected ? "ring-2 ring-[#94556f]" : ""}`}>
                  <div className="relative overflow-hidden border-b border-border bg-linear-to-br from-[#f4e1e7] to-[#fbf4ef] p-4 md:p-5">
                    <WeddingArt variant="botanical" className="pointer-events-none absolute -bottom-8 -right-3 h-32 w-32 text-secondary opacity-[0.12]" />
                    <div className="relative flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => toggleVendorDetails(v.id)}
                          aria-expanded={isSelected}
                          className="vivah-display break-words text-left text-3xl font-semibold text-primary hover:underline"
                        >
                          {v.name}
                        </button>
                        <p className="mt-1 text-sm text-secondary">{v.category || "Uncategorized"}</p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                        v.booking_status === "Booked" || v.booking_status === "Completed"
                          ? "bg-green-100 text-green-800"
                          : v.booking_status === "Cancelled"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-white text-primary"
                      }`}>
                        {v.booking_status}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-4 md:gap-4 md:p-5">
                    {(v.phone || v.email) && (
                      <div className="space-y-1 text-sm text-muted">
                        {v.phone && <p>Phone: <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`} className="break-all text-secondary hover:underline">{v.phone}</a></p>}
                        {v.email && <p className="break-words">Email: <a href={`mailto:${v.email}`} className="text-secondary hover:underline">{v.email}</a></p>}
                      </div>
                    )}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-muted">Agreed amount</span>
                        <span className="font-semibold text-primary">{money(v.agreed_amount)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-muted">Paid</span>
                        <span className="font-semibold text-primary">{money(v.paid)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-muted">Outstanding</span>
                        <span className="font-semibold text-primary">{money(v.outstanding)}</span>
                      </div>
                      {v.agreed_amount > 0 && (
                        <div>
                          <div className="mb-2 flex justify-between text-xs text-muted">
                            <span>Payment progress</span>
                            <span>{Math.round(paymentProgress)}%</span>
                          </div>
                          <div role="progressbar" aria-label={`Payment progress for ${v.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(paymentProgress)} className="h-2 overflow-hidden rounded-full bg-blush-light">
                            <div className="h-full rounded-full bg-[#94556f]" style={{ width: `${paymentProgress}%` }} />
                          </div>
                        </div>
                      )}
                    </div>
                    {v.notes && <p className="whitespace-pre-wrap break-words text-sm text-muted">{v.notes}</p>}
                    <div className="mt-auto border-t border-border pt-4">
                      <button type="button" disabled={saving} onClick={() => toggleVendorDetails(v.id)} aria-expanded={isSelected} className="w-full rounded-xl bg-[#502638] px-4 py-3 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50">
                        {isSelected ? "Close Payment Schedule" : "View Payment Schedule →"}
                      </button>
                      <div className="mt-3 flex gap-4 text-sm">
                        <button type="button" disabled={saving} onClick={() => { editVendor(v); if (window.matchMedia("(min-width: 768px)").matches) window.scrollTo({ top: 0, behavior: "smooth" }); }} className="font-medium text-primary hover:underline disabled:opacity-50">Edit</button>
                        <button type="button" disabled={saving} onClick={() => deleteVendor(v)} className="font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {selected && <section id="vendor-payment-schedule" className="mt-5 scroll-mt-24 vivah-card p-3 sm:p-5 md:mt-7 md:scroll-mt-6 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex w-full items-start justify-between gap-2 sm:w-auto">
              <div className="min-w-0">
                <h2 className="vivah-display break-words text-2xl font-semibold text-primary">{selected.name} – Payment Schedule</h2>
                <p className="mt-1 text-sm text-muted">Planned milestones and linked expense records.</p>
              </div>
              <button type="button" disabled={saving} onClick={() => toggleVendorDetails(selected.id)} className="shrink-0 rounded-lg border border-border px-2.5 py-2 text-xs text-secondary hover:bg-blush-light disabled:opacity-50 sm:hidden">Close</button>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
              <button type="button" disabled={saving} onClick={() => toggleVendorDetails(selected.id)} className="hidden rounded-xl border border-border px-4 py-2 text-sm text-secondary hover:bg-blush-light sm:block">Close</button>
              <button type="button" disabled={saving} onClick={() => { resetMilestoneForm(); setShowMilestoneForm(true); setShowPaymentForm(false); }} className="min-w-0 rounded-xl border border-secondary bg-white px-2 py-3 text-sm font-medium text-primary hover:bg-blush-light disabled:opacity-50 sm:px-4 sm:py-2">+ Add Milestone</button>
              <button type="button" disabled={saving} onClick={() => { resetPaymentForm(); setShowPaymentForm(true); setShowMilestoneForm(false); }} className="min-w-0 rounded-xl bg-[#502638] px-2 py-3 text-sm font-medium text-white disabled:opacity-50 sm:px-4 sm:py-2">Record Payment</button>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-background p-3 sm:mt-5 sm:grid-cols-3 sm:p-4">
            {[
              ["Agreed amount", money(selected.agreed_amount)],
              ["Paid", money(selected.paid)],
              ["Outstanding", money(selected.outstanding)],
            ].map(([label, value], index) => (
              <div key={label} className={`min-w-0 ${index === 0 ? "col-span-2 border-b border-border pb-2 sm:col-span-1 sm:border-0 sm:pb-0" : ""}`}>
                <p className="text-xs text-muted">{label}</p>
                <p className={`mt-1 break-words font-semibold text-primary tabular-nums ${index === 0 ? "text-2xl sm:text-xl" : "text-lg sm:text-xl"}`}>{value}</p>
              </div>
            ))}
          </div>
          {message && <p className="mt-4 rounded-xl bg-blush-light p-3 text-sm text-primary">{message}</p>}
          {showMilestoneForm && <form id="vendor-milestone-form" onSubmit={saveMilestone} className="mt-5 grid scroll-mt-24 gap-3 rounded-xl bg-background p-3 md:grid-cols-2 md:p-4">
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Milestone title</span>
              <input required value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} placeholder="Milestone (e.g. Advance)" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Scheduled amount (₹)</span>
              <input required type="number" min="0.01" step="0.01" value={milestoneAmount} onChange={(e) => setMilestoneAmount(e.target.value)} placeholder="Scheduled amount (₹)" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Due date</span>
              <input type="date" value={milestoneDueDate} onChange={(e) => setMilestoneDueDate(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Notes (optional)</span>
              <input value={milestoneNotes} onChange={(e) => setMilestoneNotes(e.target.value)} placeholder="Notes (optional)" className="vivah-input w-full min-w-0" />
            </label>
            <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-xl bg-[#502638] px-4 py-2 text-sm text-white hover:bg-[#6a354a] disabled:opacity-50">{saving ? "Saving..." : editingMilestoneId ? "Update Milestone" : "Save Milestone"}</button><button type="button" disabled={saving} onClick={resetMilestoneForm} className="rounded-xl border border-border bg-white px-4 py-2 text-sm text-primary hover:bg-blush-light">Cancel</button></div>
          </form>}
          {showPaymentForm && <form id="vendor-payment-form" onSubmit={savePayment} className="mt-5 grid scroll-mt-24 gap-3 rounded-xl bg-background p-3 md:grid-cols-2 md:p-4">
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Payment milestone</span>
              <select value={paymentMilestoneId} onChange={(e) => setPaymentMilestoneId(e.target.value)} className="vivah-input w-full min-w-0"><option value="">General vendor payment (not linked to milestone)</option>{selectedMilestones.map((m) => <option key={m.id} value={m.id}>{m.title} – {money(m.amount)}</option>)}</select>
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Actual amount paid (₹)</span>
              <input required type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="Actual amount paid (₹)" className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Payment date</span>
              <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="vivah-input w-full min-w-0" />
            </label>
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-medium text-primary">Payment method</span>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="vivah-input w-full min-w-0"><option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option><option>Card</option><option>Other</option></select>
            </label>
            <label className="block min-w-0 md:col-span-2">
              <span className="mb-2 block text-sm font-medium text-primary">Notes (optional)</span>
              <input value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} placeholder="Notes (optional)" className="vivah-input w-full min-w-0" />
            </label>
            <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-xl bg-[#502638] px-4 py-2 text-sm text-white hover:bg-[#6a354a] disabled:opacity-50">{saving ? "Saving..." : editingPaymentId ? "Update Payment" : "Save Payment"}</button><button type="button" disabled={saving} onClick={resetPaymentForm} className="rounded-xl border border-border bg-white px-4 py-2 text-sm text-primary hover:bg-blush-light">Cancel</button></div>
            <p className="text-xs text-muted md:col-span-2">This payment is also recorded in Expenses. Editing or deleting it here updates that same expense record.</p>
          </form>}

          <h3 className="mt-6 mb-3 vivah-display text-2xl font-semibold text-primary">Planned payment milestones</h3>
          {/* Milestone cards on phones and narrow tablets */}
          <div className="grid gap-3 lg:hidden">
            {selectedMilestones.map((m) => {
              const paid = selectedPayments.filter((e) => e.milestone_id === m.id && e.status === "Paid").reduce((s, e) => s + e.amount, 0);
              const remaining = Math.max(0, m.amount - paid);
              const progress = m.amount > 0 ? Math.min(100, Math.max(0, paid / m.amount * 100)) : 0;
              const fullyPaid = remaining === 0;
              return (
                <article key={m.id} className="min-w-0 rounded-xl border border-border bg-white p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="break-words text-base font-semibold text-primary">{m.title}</h4>
                      <p className="mt-1 text-xs text-muted">
                        {m.due_date ? "Due: " + new Date(m.due_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "No due date"}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${fullyPaid ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                      {fullyPaid ? "Paid" : paid > 0 ? "Partially paid" : "Pending"}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-muted">Scheduled amount</p>
                  <p className="mt-0.5 break-words text-2xl font-semibold tracking-tight text-primary tabular-nums">{money(m.amount)}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-muted">Paid</p>
                      <p className="mt-1 break-words text-sm font-semibold text-primary">{money(paid)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted">Remaining</p>
                      <p className="mt-1 break-words text-sm font-semibold text-primary">{money(remaining)}</p>
                    </div>
                  </div>
                  <div role="progressbar" aria-label={`Payment progress for ${m.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="mt-3 h-2 overflow-hidden rounded-full bg-blush-light">
                    <div className="h-full rounded-full bg-[#94556f]" style={{ width: `${progress}%` }} />
                  </div>
                  {m.notes && <p className="mt-3 whitespace-pre-wrap break-words text-xs text-muted">{m.notes}</p>}
                  <div className="mt-3 flex items-center justify-between border-t border-border pt-1">
                    <button type="button" disabled={saving} onClick={() => editMilestone(m)} className="min-h-10 px-1 text-sm font-medium text-primary hover:underline disabled:opacity-50">Edit</button>
                    <button type="button" disabled={saving} onClick={() => deleteMilestone(m)} className="min-h-10 px-1 text-sm font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button>
                  </div>
                </article>
              );
            })}
            {selectedMilestones.length === 0 && <p className="rounded-xl border border-border p-5 text-center text-sm text-muted">No payment milestones added yet.</p>}
          </div>
          <div className="hidden overflow-x-auto lg:block rounded-xl border border-border"><table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-[#f4e8eb] text-primary"><tr><th className="p-3">Milestone</th><th className="p-3">Due Date</th><th className="p-3">Scheduled</th><th className="p-3">Paid</th><th className="p-3">Remaining</th><th className="p-3">Actions</th></tr></thead>
            <tbody>{selectedMilestones.map((m) => { const paid = selectedPayments.filter((e) => e.milestone_id === m.id && e.status === "Paid").reduce((s, e) => s + e.amount, 0); return <tr key={m.id} className="border-t border-border transition hover:bg-[#fbf5f7]"><td className="p-3 font-medium">{m.title}<div className="text-xs text-muted">{m.notes}</div></td><td className="p-3">{m.due_date || "—"}</td><td className="p-3">{money(m.amount)}</td><td className="p-3">{money(paid)}</td><td className="p-3">{money(Math.max(0, m.amount - paid))}</td><td className="p-3"><div className="flex gap-3"><button disabled={saving} onClick={() => editMilestone(m)} className="text-primary hover:underline">Edit</button><button disabled={saving} onClick={() => deleteMilestone(m)} className="text-red-600 hover:underline disabled:opacity-50">Delete</button></div></td></tr>; })}
              {selectedMilestones.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted">No payment milestones added yet.</td></tr>}</tbody>
          </table></div>

          <h3 className="mt-6 mb-3 vivah-display text-2xl font-semibold text-primary">Linked payment records</h3>
          <p className="mb-3 text-xs text-muted">Only paid records count toward the amount paid.</p>
          {/* Linked payment cards on smaller screens */}
          <div className="grid gap-3 lg:hidden">
            {selectedPayments.map((e) => (
              <article key={e.id} className="min-w-0 rounded-xl border border-border bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="break-words text-base font-semibold leading-snug text-primary">{e.title || "Vendor payment"}</h4>
                    <p className="mt-1 break-words text-xs text-muted">
                      {e.expense_date ? new Date(e.expense_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "No payment date"}
                      {e.payment_method ? " · " + e.payment_method : ""}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${e.status === "Paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{e.status}</span>
                </div>
                <p className="mt-3 break-words text-2xl font-semibold tracking-tight text-primary tabular-nums">{money(e.amount)}</p>
                {e.notes && <p className="mt-2 whitespace-pre-wrap break-words text-xs text-muted">{e.notes}</p>}
                <div className="mt-3 flex items-center justify-between border-t border-border pt-1">
                  <button type="button" disabled={saving} onClick={() => editPayment(e)} className="min-h-10 px-1 text-sm font-medium text-primary hover:underline disabled:opacity-50">{e.status === "Pending" ? "Record as paid" : "Edit"}</button>
                  <button type="button" disabled={saving} onClick={() => deletePayment(e)} className="min-h-10 px-1 text-sm font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button>
                </div>
              </article>
            ))}
            {selectedPayments.length === 0 && <p className="rounded-xl border border-border p-5 text-center text-sm text-muted">No payments recorded yet.</p>}
          </div>
          <div className="hidden overflow-x-auto lg:block rounded-xl border border-border"><table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-[#f4e8eb] text-primary"><tr><th className="p-3">Payment</th><th className="p-3">Date</th><th className="p-3">Amount</th><th className="p-3">Method</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
            <tbody>{selectedPayments.map((e) => <tr key={e.id} className="border-t border-border transition hover:bg-[#fbf5f7]"><td className="p-3 font-medium">{e.title || "Vendor payment"}<div className="text-xs text-muted">{e.notes}</div></td><td className="p-3">{e.expense_date || "—"}</td><td className="p-3">{money(e.amount)}</td><td className="p-3">{e.payment_method || "—"}</td><td className="p-3"><span className={`rounded-full px-3 py-1 text-xs font-medium ${e.status === "Paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{e.status}</span></td><td className="p-3"><div className="flex gap-3"><button disabled={saving} onClick={() => editPayment(e)} className="text-primary hover:underline">{e.status === "Pending" ? "Record as paid" : "Edit"}</button><button disabled={saving} onClick={() => deletePayment(e)} className="text-red-600 hover:underline disabled:opacity-50">Delete</button></div></td></tr>)}
              {selectedPayments.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted">No payments recorded yet.</td></tr>}</tbody>
          </table></div>
        </section>}
      </section>
    </main>
  );
}
