"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4]">Loading your expenses...</main>;
  }
if (role !== "owner" && role !== "admin") {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-semibold">Access Restricted</h2>
        <p className="mt-3 text-sm text-[#82877f]">
          You do not have permission to view wedding expenses.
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
        <div>
          <Link href="/" className="text-sm text-[#829184]">← Back to Dashboard</Link>
          <h1 className="mt-2 text-2xl font-semibold">Expense Management</h1>
          <p className="mt-1 text-sm text-[#898d85]">Track vendor payments and all other wedding expenses in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportToExcel} className="rounded-xl border border-[#30483e] px-4 py-3 text-sm font-medium text-[#30483e]">Export Excel</button>
          <button onClick={() => { resetForm(); setShowForm(true); setMessage(""); }} className="rounded-xl bg-[#30483e] px-5 py-3 text-sm font-medium text-white">+ Add Expense</button>
        </div>
      </header>

      <section className="p-6 md:p-10">
        {message && <div className="mb-5 rounded-xl border border-[#eae8e2] bg-white p-4 text-sm">{message}</div>}

        <div className="mb-7 grid gap-4 sm:grid-cols-3">
          {[
            ["Total Recorded", money(totalRecorded)],
            ["Paid", money(totalPaid)],
            ["Pending", money(totalPending)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-[#eae8e2] bg-white p-5">
              <p className="text-sm text-[#858981]">{label}</p>
              <p className="mt-3 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </div>

        {showForm && (
          <form onSubmit={saveExpense} className="mb-7 rounded-2xl border border-[#eae8e2] bg-white p-6">
            <h2 className="mb-5 text-lg font-semibold">{editingId ? "Edit Expense" : "Add an Expense"}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Expense title / description" className="rounded-xl border p-3 text-sm" />
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border p-3 text-sm">
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input required type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="rounded-xl border p-3 text-sm" />
              <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className="rounded-xl border p-3 text-sm" />
              <select value={vendorId} onChange={(e) => setVendorId(e.target.value)} className="rounded-xl border p-3 text-sm">
                <option value="">Independent expense (not linked to a vendor)</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border p-3 text-sm">
                <option value="Paid">Paid</option><option value="Pending">Pending</option>
              </select>
              <input
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                placeholder="Paid by (person's name)"
                className="rounded-xl border p-3 text-sm"
              />
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="rounded-xl border p-3 text-sm">
                <option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option><option>Card</option><option>Other</option>
              </select>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className="min-h-20 rounded-xl border p-3 text-sm md:col-span-2" />
            </div>
            <p className="mt-3 text-xs text-[#898d85]">Vendor payments recorded in the Vendors page appear here automatically. Editing or deleting a linked payment here also updates the vendor's totals.</p>
            <div className="mt-5 flex gap-3">
              <button disabled={saving} className="rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white disabled:opacity-50">{saving ? "Saving..." : editingId ? "Save Changes" : "Save Expense"}</button>
              <button type="button" onClick={resetForm} className="rounded-xl bg-[#f1f0ec] px-5 py-3 text-sm">Cancel</button>
            </div>
          </form>
        )}

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-semibold">All Expenses ({filteredExpenses.length})</h2>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses..." className="w-full rounded-xl border border-[#e6e4de] bg-white px-4 py-3 text-sm md:w-64" />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-xl border border-[#e6e4de] bg-white px-3 py-3 text-sm">
            <option value="All">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-[#e6e4de] bg-white px-3 py-3 text-sm">
            <option value="All">All statuses</option><option value="Paid">Paid</option><option value="Pending">Pending</option>
          </select>
          <select value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)} className="rounded-xl border border-[#e6e4de] bg-white px-3 py-3 text-sm">
            <option value="All">All sources</option><option value="Independent">Independent expenses</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#eae8e2] bg-white">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-[#f5f3ee] text-[#777d73]">
              <tr><th className="p-4">Date</th><th className="p-4">Expense</th><th className="p-4">Category</th><th className="p-4">Vendor / Source</th><th className="p-4">Amount</th><th className="p-4">Paid By</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr>
            </thead>
            <tbody>
              {filteredExpenses.map((e) => (
                <tr key={e.id} className="border-t border-[#efeee9]">
                  <td className="p-4">{e.expense_date || "—"}</td>
                  <td className="p-4"><span className="font-medium">{e.title}</span>{e.notes && <div className="mt-1 max-w-xs text-xs text-[#898d85]">{e.notes}</div>}</td>
                  <td className="p-4">{e.category}</td>
                  <td className="p-4">{vendorName(e.vendor_id)}</td>
                  <td className="p-4 font-medium">{money(e.amount)}</td>
                  <td className="p-4">{e.paid_by || "—"}</td>
                  <td className="p-4">{e.status}</td>
                  <td className="p-4"><div className="flex gap-3"><button onClick={() => openEdit(e)} className="font-medium text-[#30483e] hover:underline">Edit</button><button disabled={saving} onClick={() => deleteExpense(e)} className="font-medium text-red-600 hover:underline disabled:opacity-50">Delete</button></div></td>
                </tr>
              ))}
              {filteredExpenses.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-[#898d85]">No expenses found. Add your first expense or adjust the filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
