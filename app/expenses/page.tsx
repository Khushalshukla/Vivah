"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

type Vendor = { id: string; name: string; category: string };
type Expense = {
  id: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string | null;
  payment_method: string;
  status: string;
  notes: string;
  paid_by: string;
  vendor_id: string | null;
  milestone_id: string | null;
};

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n || 0);

const categories = [
  "Venue", "Catering", "Photography", "Videography", "Decor",
  "Makeup", "Clothing", "Jewellery", "Transport", "Accommodation",
  "Entertainment", "Invitations", "Gifts", "Miscellaneous",
];

export default function ExpensesPage() {
    const { wedding: activeWedding, role, loading: accessLoading, error: accessError } =
  useWeddingAccess();
  const [weddingId, setWeddingId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [vendorFilter, setVendorFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Miscellaneous");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [status, setStatus] = useState("Paid");
  const [paidBy, setPaidBy] = useState("");
  const [vendorId, setVendorId] = useState("");
  const [notes, setNotes] = useState("");

  // Bring the existing add/edit form into view below the sticky mobile header.
  useEffect(() => {
    if (showForm && window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("expense-form")?.scrollIntoView({ block: "start" });
    }
  }, [showForm, editingId]);

  async function loadData(id?: string) {
    const wid = id || weddingId;
    if (!wid) return;

    const [expenseResult, vendorResult] = await Promise.all([
      supabase.from("expenses")
        .select("id,title,category,amount,expense_date,payment_method,status,notes,paid_by,vendor_id,milestone_id")
        .eq("wedding_id", wid)
        .order("expense_date", { ascending: false }),
      supabase.from("vendors")
        .select("id,name,category")
        .eq("wedding_id", wid)
        .order("name"),
    ]);

    if (expenseResult.error) throw expenseResult.error;
    if (vendorResult.error) throw vendorResult.error;

    setExpenses((expenseResult.data || []).map((e) => ({
      id: e.id,
      title: e.title || "Expense",
      category: e.category || "Miscellaneous",
      amount: Number(e.amount || 0),
      expense_date: e.expense_date,
      payment_method: e.payment_method || "",
      status: e.status || "Pending",
      notes: e.notes || "",
      paid_by: e.paid_by || "",
      vendor_id: e.vendor_id,
      milestone_id: e.milestone_id,
    })));
    setVendors((vendorResult.data || []).map((v) => ({
      id: v.id, name: v.name, category: v.category || "",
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
        throw new Error("You do not have permission to access expenses.");
      }

      setWeddingId(activeWedding.id);
      await loadData(activeWedding.id);
    } catch (err) {
      console.error("Expense loading error:", err);
      setMessage(
        err instanceof Error ? err.message : "Could not load expenses."
      );
    } finally {
      setLoading(false);
    }
  }

  init();
}, [accessLoading, activeWedding, role, accessError]);

  const vendorName = (id: string | null) =>
    id ? vendors.find((v) => v.id === id)?.name || "Vendor (deleted)" : "Independent expense";

  const filteredExpenses = useMemo(() => expenses.filter((e) => {
    const matchesSearch = `${e.title} ${e.category} ${e.notes} ${vendorName(e.vendor_id)}`
      .toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === "All" || e.category === categoryFilter;
    const matchesStatus = statusFilter === "All" || e.status === statusFilter;
    const matchesVendor = vendorFilter === "All" ||
      (vendorFilter === "Independent" ? !e.vendor_id : e.vendor_id === vendorFilter);
    return matchesSearch && matchesCategory && matchesStatus && matchesVendor;
  }), [expenses, vendors, search, categoryFilter, statusFilter, vendorFilter]);

  const totalPaid = expenses.filter((e) => e.status === "Paid").reduce((s, e) => s + e.amount, 0);
  const totalPending = expenses.filter((e) => e.status === "Pending").reduce((s, e) => s + e.amount, 0);
  const totalRecorded = expenses.reduce((s, e) => s + e.amount, 0);

  function resetForm() {
    setTitle(""); setCategory("Miscellaneous"); setAmount(""); setExpenseDate("");
    setPaymentMethod("Bank Transfer"); setStatus("Paid"); setPaidBy(""); setVendorId(""); setNotes("");
    setEditingId(null); setShowForm(false);
  }

  function openEdit(e: Expense) {
    setEditingId(e.id); setTitle(e.title); setCategory(e.category);
    setAmount(String(e.amount)); setExpenseDate(e.expense_date || "");
    setPaymentMethod(e.payment_method || "Bank Transfer"); setStatus(e.status);
    setPaidBy(e.paid_by || "");
    setVendorId(e.vendor_id || ""); setNotes(e.notes);
    setShowForm(true); setMessage("");
  }

  async function saveExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!weddingId) return;
    setSaving(true); setMessage("");

    const selectedVendor = vendors.find((v) => v.id === vendorId);
    const payload = {
      title: title.trim(),
      category,
      amount: Number(amount),
      expense_date: expenseDate || null,
      payment_method: paymentMethod,
      status,
      paid_by: paidBy.trim() || null,
      vendor_id: vendorId || null,
      notes: notes.trim() || null,
    };

    try {
      const result = editingId
        ? await supabase.from("expenses").update(payload)
            .eq("id", editingId).eq("wedding_id", weddingId)
        : await supabase.from("expenses").insert({ wedding_id: weddingId, ...payload });

      if (result.error) throw result.error;
      const wasEditing = Boolean(editingId);
      resetForm();
      setMessage(wasEditing ? "Expense updated successfully." : "Expense added successfully.");
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save expense.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(e: Expense) {
    if (!window.confirm(
      `Delete "${e.title}" (${money(e.amount)})? This also removes the payment from its vendor's payment history, if linked.`
    )) return;

    setSaving(true); setMessage("");
    try {
      const { error } = await supabase.from("expenses")
        .delete().eq("id", e.id).eq("wedding_id", weddingId);
      if (error) throw error;
      setMessage("Expense deleted. Linked vendor totals have been updated.");
      await loadData();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not delete expense.");
    } finally {
      setSaving(false);
    }
  }

  function exportToExcel() {
    const rows = filteredExpenses.map((e) => ({
      Date: e.expense_date || "",
      Expense: e.title,
      Category: e.category,
      Vendor: vendorName(e.vendor_id),
      Amount: e.amount,
      Status: e.status,
      "Paid By": e.paid_by,
      "Payment Method": e.payment_method,
      Notes: e.notes,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!cols"] = [
      { wch: 14 }, { wch: 30 }, { wch: 20 }, { wch: 25 },
      { wch: 16 }, { wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 35 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Expenses");
    XLSX.writeFile(workbook, "Vivah-Expenses.xlsx");
  }

  if (loading || accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-16 w-16 text-secondary" />
          <p className="text-sm text-muted">Loading your expenses...</p>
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
          You do not have permission to view wedding expenses.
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
        <div>
          <Link href="/" className="text-sm text-secondary">← Back to Dashboard</Link>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="vivah-page-title">Expense Management</h1>
            <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
          </div>
          <p className="mt-1 text-sm text-muted">Track vendor payments and all other wedding expenses in one place.</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto sm:flex-wrap">
          <button onClick={exportToExcel} className="min-w-0 flex-1 rounded-xl border border-secondary bg-white px-2 py-3 text-sm font-medium text-primary transition hover:bg-blush-light sm:flex-none sm:px-4">Export Excel</button>
          <button onClick={() => { resetForm(); setShowForm(true); setMessage(""); }} className="min-w-0 flex-1 rounded-xl bg-[#502638] px-2 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] sm:flex-none sm:px-5">+ Add Expense</button>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1600px] px-4 pb-10 md:px-8 xl:px-10">
        {message && <div role="status" className="mb-5 rounded-xl border border-border bg-blush-light p-4 text-sm text-primary">{message}</div>}

        {/* Compact financial overview for narrow screens */}
        <div className="mb-5 grid grid-cols-2 gap-2 sm:hidden">
          <div className="col-span-2 min-w-0 rounded-xl bg-[#502638] p-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#ead1d9]">Total Recorded</p>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-gold">
                <VivahIcon name="wallet" />
              </span>
            </div>
            <p className="mt-1 break-words text-3xl font-semibold tracking-tight tabular-nums">{money(totalRecorded)}</p>
          </div>
          {[
            ["Paid", money(totalPaid)],
            ["Pending", money(totalPending)],
          ].map(([label, value]) => (
            <div key={label} className="vivah-card min-w-0 p-3">
              <p className="text-xs font-medium text-muted">{label}</p>
              <p className="mt-1.5 break-words text-xl font-semibold tracking-tight text-primary tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {/* Original desktop summary */}
        <div className="mb-7 hidden gap-4 sm:grid sm:grid-cols-3">
          {[
            ["Total Recorded", money(totalRecorded)],
            ["Paid", money(totalPaid)],
            ["Pending", money(totalPending)],
          ].map(([label, value]) => (
            <div key={label} className="vivah-card min-w-0 p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-muted">{label}</p>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blush-light text-secondary">
                  <VivahIcon name={label === "Pending" ? "clock" : label === "Paid" ? "tasks" : "wallet"} />
                </span>
              </div>
              <p className="mt-4 break-words text-3xl font-semibold tracking-tight text-primary">{value}</p>
            </div>
          ))}
        </div>

        {showForm && (
          <form id="expense-form" onSubmit={saveExpense} className="mb-7 scroll-mt-24 vivah-card p-4 md:p-6">
            <h2 className="mb-5 vivah-display text-2xl font-semibold text-primary">{editingId ? "Edit Expense" : "Add an Expense"}</h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Expense title</span>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Expense title / description" className="vivah-input w-full min-w-0" />
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="vivah-input w-full min-w-0">
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Amount (₹)</span>
              <input required type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="vivah-input w-full min-w-0" />
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Expense date</span>
              <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="vivah-input w-full min-w-0" />
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Vendor / Source</span>
              <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="vivah-input w-full min-w-0">
                <option value="">Independent expense (not linked to a vendor)</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="vivah-input w-full min-w-0">
                <option value="Paid">Paid</option><option value="Pending">Pending</option>
              </select>
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Paid by</span>
              <input
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                placeholder="Paid by (person's name)"
                className="vivah-input w-full min-w-0"
              />
              </label>
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Payment method</span>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="vivah-input w-full min-w-0">
                <option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option><option>Card</option><option>Other</option>
              </select>
              </label>
              <label className="block min-w-0 md:col-span-2 xl:col-span-4">
                <span className="mb-2 block text-sm font-medium text-primary">Notes (optional)</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className="min-h-20 vivah-input w-full min-w-0" />
              </label>
            </div>
            <p className="mt-3 text-xs text-muted">Vendor payments recorded in the Vendors page appear here automatically. Editing or deleting a linked payment here also updates the vendor's totals.</p>
            <div className="mt-5 flex gap-3">
              <button disabled={saving} className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Expense"}</button>
              <button type="button" onClick={resetForm} disabled={saving} className="rounded-xl bg-blush-light px-5 py-3 text-sm font-medium text-primary hover:bg-[#ead1d9]">Cancel</button>
            </div>
          </form>
        )}

        <div className="mb-5">
          <h2 className="vivah-display mb-3 text-2xl font-semibold text-primary md:mb-4">All Expenses ({filteredExpenses.length})</h2>
          <div className="grid grid-cols-2 items-center gap-2 sm:gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,180px)_minmax(0,160px)_minmax(0,220px)]">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses..." className="vivah-input col-span-2 w-full min-w-0 sm:col-span-1" aria-label="Search expenses" />
          <select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="vivah-input w-full min-w-0">
            <option value="All">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="vivah-input w-full min-w-0">
            <option value="All">All statuses</option><option value="Paid">Paid</option><option value="Pending">Pending</option>
          </select>
          <select aria-label="Filter by vendor or source" value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)} className="vivah-input col-span-2 w-full min-w-0 sm:col-span-1">
            <option value="All">All sources</option><option value="Independent">Independent expenses</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
          </div>
        </div>

        {/* Mobile and tablet expense cards: same filtered data and actions */}
        <div className="grid gap-3 lg:grid-cols-2 xl:hidden">
          {filteredExpenses.map((e) => (
            <article key={e.id} className="vivah-card min-w-0 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="break-words text-base font-semibold leading-snug text-primary">{e.title}</h3>
                  <p className="mt-1 break-words text-xs text-muted">
                    {e.category} · {e.expense_date
                      ? new Date(e.expense_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
                      : "Date not specified"}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                  e.status === "Paid"
                    ? "bg-green-100 text-green-800"
                    : e.status === "Pending"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-blush-light text-primary"
                }`}>
                  {e.status}
                </span>
              </div>

              <p className="mt-3 break-words text-2xl font-semibold tracking-tight text-primary tabular-nums">{money(e.amount)}</p>

              <dl className="mt-3 space-y-2 border-t border-border pt-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-muted">Vendor / Source</dt>
                  <dd className="min-w-0 break-words text-right font-medium text-primary">{vendorName(e.vendor_id)}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="shrink-0 text-muted">Paid by</dt>
                  <dd className="min-w-0 break-words text-right">{e.paid_by || "—"}</dd>
                </div>
              </dl>
              {e.notes && <p className="mt-3 whitespace-pre-wrap break-words text-xs text-muted">{e.notes}</p>}
              <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                <button type="button" disabled={saving} onClick={() => openEdit(e)} className="min-h-10 px-1 text-sm font-medium text-primary hover:underline disabled:opacity-50">Edit</button>
                <button type="button" disabled={saving} onClick={() => deleteExpense(e)} className="min-h-10 px-1 text-sm font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button>
              </div>
            </article>
          ))}
          {filteredExpenses.length === 0 && (
            <div className="vivah-card p-6 text-center text-sm text-muted lg:col-span-2">
              No expenses found. Add your first expense or adjust the filters.
            </div>
          )}
        </div>

        {/* Original desktop table */}
        <div className="vivah-card hidden overflow-x-auto xl:block">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-[#f4e8eb] text-primary">
              <tr><th className="p-4">Date</th><th className="p-4">Expense</th><th className="p-4">Category</th><th className="p-4">Vendor / Source</th><th className="p-4">Amount</th><th className="p-4">Paid By</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr>
            </thead>
            <tbody>
              {filteredExpenses.map((e) => (
                <tr key={e.id} className="border-t border-border transition hover:bg-[#fbf5f7]">
                  <td className="p-4">{e.expense_date || "—"}</td>
                  <td className="p-4"><span className="font-medium">{e.title}</span>{e.notes && <div className="mt-1 max-w-xs text-xs text-muted">{e.notes}</div>}</td>
                  <td className="p-4">{e.category}</td>
                  <td className="p-4">{vendorName(e.vendor_id)}</td>
                  <td className="whitespace-nowrap p-4 font-semibold text-primary">{money(e.amount)}</td>
                  <td className="p-4">{e.paid_by || "—"}</td>
                  <td className="p-4">
                    <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                      e.status === "Paid"
                        ? "bg-green-100 text-green-800"
                        : e.status === "Pending"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-blush-light text-primary"
                    }`}>
                      {e.status}
                    </span>
                  </td>
                  <td className="p-4"><div className="flex gap-3"><button disabled={saving} onClick={() => openEdit(e)} className="font-medium text-primary hover:underline">Edit</button><button disabled={saving} onClick={() => deleteExpense(e)} className="font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button></div></td>
                </tr>
              ))}
              {filteredExpenses.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-muted">No expenses found. Add your first expense or adjust the filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
