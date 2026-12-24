
"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

const menu = [
  { name: "Dashboard", icon: "⌂" },
  { name: "Guests", icon: "♙" },
  { name: "Functions", icon: "✧" },
  { name: "Expenses", icon: "₹" },
  { name: "Vendors", icon: "▤" },
  { name: "Tasks", icon: "✓" },
  { name: "Shagun", icon: "♡" },
  { name: "Settings", icon: "⚙" },
];


export default function Home() {
  const { wedding: activeWedding, role, loading: accessLoading, error: accessError } =
  useWeddingAccess();
  const canViewFinance = role === "owner" || role === "admin";
  const [active, setActive] = useState("Dashboard");
  const [wedding, setWedding] = useState<any>(null);
  const [weddingFunctions, setWeddingFunctions] = useState<any[]>([]);
  const [paidTotal, setPaidTotal] = useState(0);
const [pendingTotal, setPendingTotal] = useState(0);
const [totalGuests, setTotalGuests] = useState(0);
const [pendingTasks, setPendingTasks] = useState(0);
const [upcomingPayments, setUpcomingPayments] = useState<any[]>([]);

  useEffect(() => {
  async function loadWedding() {
    const data = activeWedding;

if (!data) return;

    

    setWedding(data);
  const { data: functionsData, error: functionsError } = await supabase
  .from("wedding_functions")
  .select("*")
  .eq("wedding_id", data.id)
  .order("event_date", { ascending: true });

if (functionsError) {
  console.error("Functions loading error:", functionsError);
  return;
}

setWeddingFunctions(functionsData || []);
// Load actual guest counts
const { data: guestFamilies, error: guestsError } = await supabase
  .from("guest_families")
  .select("adults_count, children_count")
  .eq("wedding_id", data.id);

if (guestsError) {
  console.error("Guest count loading error:", guestsError);
} else {
  const count = (guestFamilies || []).reduce(
    (sum, family) =>
      sum +
      Number(family.adults_count || 0) +
      Number(family.children_count || 0),
    0
  );

  setTotalGuests(count);
}
const today = new Date();
const todayString = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0"),
].join("-");

if (canViewFinance) {
  // Load actual expenses
  const { data: expensesData, error: expensesError } = await supabase
    .from("expenses")
    .select("amount, status")
    .eq("wedding_id", data.id);

  if (expensesError) {
    console.error("Expenses loading error:", expensesError);
  } else {
    const expenses = expensesData || [];

    setPaidTotal(
      expenses
        .filter((expense) => expense.status === "Paid")
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
    );

    setPendingTotal(
      expenses
        .filter((expense) => expense.status === "Pending")
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0)
    );
  }

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  // Load upcoming vendor payment milestones
  const { data: milestonesData, error: milestonesError } = await supabase
    .from("vendor_payment_milestones")
    .select("id, title, amount, due_date, vendor_id")
    .eq("wedding_id", data.id)
    .gte("due_date", todayString)
    .order("due_date", { ascending: true })
    .limit(10);

  if (milestonesError) {
    console.error("Milestones loading error:", milestonesError);
  } else {
    const milestones = milestonesData || [];

    const { data: vendorsData, error: vendorsError } = await supabase
      .from("vendors")
      .select("id, name")
      .eq("wedding_id", data.id);

    if (vendorsError) {
      console.error("Vendors loading error:", vendorsError);
    }

    const { data: milestoneExpenses, error: milestoneExpensesError } =
      await supabase
        .from("expenses")
        .select("milestone_id, amount, status")
        .eq("wedding_id", data.id)
        .eq("status", "Paid")
        .not("milestone_id", "is", null);

    if (milestoneExpensesError) {
      console.error("Milestone payment loading error:", milestoneExpensesError);
    }

    const vendorMap = new Map(
      (vendorsData || []).map((vendor) => [vendor.id, vendor.name])
    );

    const paidByMilestone = new Map<string, number>();

    (milestoneExpenses || []).forEach((expense) => {
      if (expense.milestone_id) {
        const previous = paidByMilestone.get(expense.milestone_id) || 0;
        paidByMilestone.set(
          expense.milestone_id,
          previous + Number(expense.amount || 0)
        );
      }
    });

    const upcoming = milestones
      .map((milestone) => ({
        ...milestone,
        vendor_name: vendorMap.get(milestone.vendor_id) || "Vendor",
        remaining:
          Number(milestone.amount || 0) -
          (paidByMilestone.get(milestone.id) || 0),
      }))
      .filter((milestone) => milestone.remaining > 0);

    setUpcomingPayments(upcoming);
  }
}
  // Load actual pending tasks
const { data: tasksData, error: tasksError } = await supabase
  .from("wedding_tasks")
  .select("id")
  .eq("wedding_id", data.id)
  .eq("status", "Pending");

if (tasksError) {
  console.error("Tasks loading error:", tasksError);
} else {
  setPendingTasks((tasksData || []).length);
}
  }

  if (!accessLoading && activeWedding) {
  loadWedding();
}
}, [activeWedding, accessLoading]);

  const formatCurrency = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  })}`;

const stats = [
  {
    label: "Total Guests",
    value: totalGuests.toLocaleString("en-IN"),
    note: "Adults and children registered",
    icon: "♙",
  },
  ...(canViewFinance
    ? [
        {
          label: "Expenses Paid",
          value: formatCurrency(paidTotal),
          note: "Actual payments recorded",
          icon: "↗",
        },
        {
          label: "Pending Payments",
          value: formatCurrency(pendingTotal),
          note: "Payments yet to be made",
          icon: "₹",
        },
      ]
    : []),
  {
    label: "Pending Tasks",
    value: String(pendingTasks),
    note: "Tasks awaiting completion",
    icon: "✓",
  },
];

if (accessLoading) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f8f7f4]">
      <p className="text-sm text-[#82877f]">Loading your wedding workspace...</p>
    </main>
  );
}

if (accessError || !activeWedding) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#f8f7f4] p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <h2 className="text-xl font-semibold">Wedding workspace unavailable</h2>
        <p className="mt-3 text-sm text-[#82877f]">
          {accessError || "Your wedding workspace could not be found."}
        </p>
      </div>
    </main>
  );
}  
return (
    <main className="min-h-screen bg-[#f8f7f4] text-[#292b28] md:flex">
      

      <section className="w-full min-w-0 p-5 md:p-10">
        <header className="mb-9 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[#82877f]">Wednesday, December 23, 2026</p>
            <h1 className="mt-1 text-2xl font-semibold">{active}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">Wedding Workspace</p>
              <p className="text-xs text-[#82877f]">
  {role ? role.charAt(0).toUpperCase() + role.slice(1) : "Loading..."} account
</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e8ddca] font-semibold text-[#52675b]">
              S
            </div>
          </div>
        </header>

        {active === "Dashboard" ? (
          <>
            <div className="mb-8 grid w-full gap-5 lg:grid-cols-[1.6fr_1fr]">
              <div className="rounded-3xl bg-[#e9e2d5] p-7 md:p-9">
                <p className="text-xs font-semibold uppercase tracking-[3px] text-[#7a796e]">
                  The beginning of forever
                </p>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
                  Your wedding,<br />beautifully organized.
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-6 text-[#72736a]">
                  Welcome to Vivah. Bring every little detail of your celebration together.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <span className="rounded-full bg-white/70 px-4 py-2 text-sm">♡ Your special day</span>
                  <span className="rounded-full bg-white/70 px-4 py-2 text-sm">✧ Wedding planner</span>
                </div>
              </div>

              <div className="flex flex-col justify-center rounded-3xl bg-[#30483e] p-7 text-white">
                <p className="text-xs uppercase tracking-[3px] text-[#c6d0c8]">Wedding countdown</p>
                <div className="my-4 text-6xl font-light tracking-tight">
  {wedding?.wedding_date
    ? Math.max(
        0,
        Math.ceil(
          (new Date(`${wedding.wedding_date}T00:00:00`).getTime() -
            new Date(new Date().toDateString()).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : "—"}
</div>
                <p className="text-sm text-[#d5ddd7]">Days to your big day</p>
                <div className="mt-7 border-t border-white/20 pt-5">
                  <p className="font-medium">Your Wedding Date</p>
                  <p className="mt-1 text-sm text-[#c6d0c8]">
  {wedding?.wedding_date
    ? new Date(`${wedding.wedding_date}T00:00:00`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        weekday: "long",
      })
    : "Loading wedding date..."}
</p>
                </div>
              </div>
            </div>

            <div className="mb-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
              {stats.map(stat => (
  <div
    key={stat.label}
    onClick={() => {
  if (stat.label === "Total Guests") {
    window.location.href = "/guests";
  } else if (
    stat.label === "Expenses Paid" ||
    stat.label === "Pending Payments"
  ) {
    window.location.href = "/expenses";
  } else if (stat.label === "Pending Tasks") {
    window.location.href = "/tasks";
  }
}}
    className={`rounded-2xl border border-[#eae8e2] bg-white p-5 ${
      ["Total Guests", "Expenses Paid", "Pending Payments", "Pending Tasks"].includes(stat.label)
  ? "cursor-pointer transition hover:border-[#30483e] hover:shadow-md"
  : ""
    }`}
  >
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[#81847d]">{stat.label}</span>
                    <span className="text-lg text-[#9c8768]">{stat.icon}</span>
                  </div>
                  <p className="mt-4 text-3xl font-semibold">{stat.value}</p>
                  <p className="mt-2 text-xs text-[#969990]">{stat.note}</p>
                </div>
              ))}
            </div>
{canViewFinance && (           
<div className="mb-8 rounded-2xl border border-[#eae8e2] bg-white p-6">
  <div className="mb-5 flex items-center justify-between">
    <div>
      <h3 className="text-lg font-semibold">Upcoming Vendor Payments</h3>
      <p className="mt-1 text-xs text-[#969990]">
        Remaining milestone amounts due
      </p>
    </div>
    <button
      onClick={() => {
        window.location.href = "/vendors";
      }}
      className="text-sm text-[#788c7c]"
    >
      View vendors →
    </button>
  </div>

  {upcomingPayments.length === 0 ? (
    <p className="border-t border-[#f0efeb] py-5 text-sm text-[#92958d]">
      No upcoming vendor payments.
    </p>
  ) : (
    upcomingPayments.slice(0, 5).map((payment) => (
      <div
        key={payment.id}
        className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f0efeb] py-4"
      >
        <div>
          <p className="text-sm font-medium">{payment.title}</p>
          <p className="mt-1 text-xs text-[#92958d]">
            {payment.vendor_name}
            {" · "}
            {new Date(`${payment.due_date}T00:00:00`).toLocaleDateString(
              "en-IN",
              {
                day: "numeric",
                month: "short",
                year: "numeric",
              }
            )}
          </p>
        </div>
        <p className="text-sm font-semibold text-[#30483e]">
          {formatCurrency(payment.remaining)}
        </p>
      </div>
    ))
  )}
</div>
)}
            <div className="grid w-full gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#eae8e2] bg-white p-6">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Wedding functions</h3>
                  <button
  onClick={() => {
    window.location.href = "/functions";
  }}
  className="text-sm text-[#788c7c]"
>
  View all →
</button>
                </div>
                {weddingFunctions.map((item) => {
  const name = item.name;
  const date = item.event_date
    ? new Date(`${item.event_date}T00:00:00`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date not set";

  return (
                  <div key={name} className="flex items-center justify-between border-t border-[#f0efeb] py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f3eee5] text-[#917b5e]">✧</span>
                      <span className="text-sm font-medium">{name}</span>
                    </div>
                    <span className="text-xs text-[#898d85]">{date}</span>
                  </div>
                );
})}
              </div>

              <div className="rounded-2xl border border-[#eae8e2] bg-white p-6">
  <div className="mb-6 flex items-center justify-between">
    <h3 className="text-lg font-semibold">Your tasks</h3>
    <button
      onClick={() => {
        window.location.href = "/tasks";
      }}
      className="text-sm text-[#788c7c]"
    >
      View all →
    </button>
  </div>

  <div className="border-t border-[#f0efeb] py-5">
    <p className="text-3xl font-semibold">{pendingTasks}</p>
    <p className="mt-2 text-sm text-[#92958d]">
      Tasks awaiting completion
    </p>
  </div>

  <button
    onClick={() => {
      window.location.href = "/tasks";
    }}
    className="mt-2 rounded-xl bg-[#f3eee5] px-4 py-3 text-sm font-medium text-[#526b5b]"
  >
    Manage tasks →
  </button>
</div>
            </div>

            <footer className="mt-10 pb-6 text-center text-xs text-[#a1a39b]">
              Made with care · Vivah Wedding OS
            </footer>
          </>
        ) : (
          <div className="rounded-3xl border border-[#eae8e2] bg-white p-8 md:p-12">
            <p className="text-3xl text-[#9c8768]">{menu.find(item => item.name === active)?.icon}</p>
            <h2 className="mt-4 text-2xl font-semibold">{active}</h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-[#81847d]">
              Your {active.toLowerCase()} workspace is ready for development.
              We'll build this module next and connect it to your wedding dashboard.
            </p>
            <button
              onClick={() => setActive("Dashboard")}
              className="mt-7 rounded-xl bg-[#30483e] px-5 py-3 text-sm text-white"
            >
              Back to dashboard
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
