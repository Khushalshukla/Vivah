"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";
import WeddingArt from "./components/ui/WeddingArt";
import VivahIcon from "./components/ui/VivahIcon";

type WeddingFunction = {
  id: string;
  name: string;
  event_date: string | null;
  venue: string | null;
};

type Task = {
  id: string;
  title: string;
  assigned_to: string | null;
  due_date: string | null;
};

type UpcomingPayment = {
  id: string;
  title: string;
  vendor_name: string;
  due_date: string;
  remaining: number;
};

type DashboardData = {
  key: string;
  totalGuests: number | null;
  paidTotal: number | null;
  pendingTotal: number | null;
  pendingTasks: number | null;
  functions: WeddingFunction[] | null;
  tasks: Task[] | null;
  payments: UpcomingPayment[] | null;
  errors: string[];
};

function formatCurrency(amount: number | null) {
  if (amount === null) return "—";

  return `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(date: string | null | undefined) {
  if (!date) return "Date not set";

  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function todayString() {
  const today = new Date();

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
}

function getCountdown(date: string | null | undefined) {
  if (!date) return "—";

  const difference =
    Date.parse(date) - Date.parse(todayString());

  if (!Number.isFinite(difference)) return "—";

  return Math.max(0, Math.ceil(difference / 86400000));
}

export default function Home() {
  const {
    wedding,
    role,
    loading: accessLoading,
    error: accessError,
  } = useWeddingAccess();

  const canViewFinance = role === "owner" || role === "admin";
  const weddingId = wedding?.id;
  const dataKey = `${weddingId}:${role}`;

  const [dashboard, setDashboard] =
    useState<DashboardData | null>(null);

  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!weddingId || accessLoading || accessError || !role) return;

    let active = true;

    async function loadDashboard() {
      const result: DashboardData = {
        key: dataKey,
        totalGuests: null,
        paidTotal: null,
        pendingTotal: null,
        pendingTasks: null,
        functions: null,
        tasks: null,
        payments: null,
        errors: [],
      };

      try {
        const [functionsResult, guestsResult, tasksResult] =
          await Promise.all([
            supabase
              .from("wedding_functions")
              .select("id, name, event_date, venue")
              .eq("wedding_id", weddingId)
              .order("event_date", { ascending: true }),

            supabase
              .from("guest_families")
              .select("adults_count, children_count")
              .eq("wedding_id", weddingId),

            supabase
              .from("wedding_tasks")
              .select("id, title, assigned_to, due_date", {
                count: "exact",
              })
              .eq("wedding_id", weddingId)
              .eq("status", "Pending")
              .order("due_date", {
                ascending: true,
                nullsFirst: false,
              })
              .limit(3),
          ]);

        if (functionsResult.error) {
          result.errors.push("Wedding functions");
        } else {
          result.functions = functionsResult.data || [];
        }

        if (guestsResult.error) {
          result.errors.push("Guest count");
        } else {
          result.totalGuests = (guestsResult.data || []).reduce(
            (sum, family) =>
              sum +
              Number(family.adults_count || 0) +
              Number(family.children_count || 0),
            0
          );
        }

        if (tasksResult.error) {
          result.errors.push("Pending tasks");
        } else {
          result.pendingTasks = tasksResult.count;
          result.tasks = tasksResult.data || [];
        }

        if (canViewFinance) {
          const [expensesResult, milestonesResult, vendorsResult] =
            await Promise.all([
              supabase
                .from("expenses")
                .select("amount, status, milestone_id")
                .eq("wedding_id", weddingId),

              supabase
                .from("vendor_payment_milestones")
                .select("id, title, amount, due_date, vendor_id")
                .eq("wedding_id", weddingId)
                .gte("due_date", todayString())
                .order("due_date", { ascending: true }),

              supabase
                .from("vendors")
                .select("id, name")
                .eq("wedding_id", weddingId),
            ]);

          if (expensesResult.error) {
            result.errors.push("Expenses");
          } else {
            const expenses = expensesResult.data || [];

            result.paidTotal = expenses
              .filter((expense) => expense.status === "Paid")
              .reduce(
                (sum, expense) => sum + Number(expense.amount || 0),
                0
              );

            result.pendingTotal = expenses
              .filter((expense) => expense.status === "Pending")
              .reduce(
                (sum, expense) => sum + Number(expense.amount || 0),
                0
              );
          }

          if (
            expensesResult.error ||
            milestonesResult.error ||
            vendorsResult.error
          ) {
            result.errors.push("Upcoming vendor payments");
          } else {
            const vendorMap = new Map(
              (vendorsResult.data || []).map((vendor) => [
                vendor.id,
                vendor.name,
              ])
            );

            const paidByMilestone = new Map<string, number>();

            (expensesResult.data || [])
              .filter(
                (expense) =>
                  expense.status === "Paid" &&
                  expense.milestone_id
              )
              .forEach((expense) => {
                const id = expense.milestone_id;

                paidByMilestone.set(
                  id,
                  (paidByMilestone.get(id) || 0) +
                    Number(expense.amount || 0)
                );
              });

            result.payments = (milestonesResult.data || [])
              .map((milestone) => ({
                id: milestone.id,
                title: milestone.title,
                due_date: milestone.due_date,
                vendor_name:
                  vendorMap.get(milestone.vendor_id) || "Vendor",
                remaining:
                  Number(milestone.amount || 0) -
                  (paidByMilestone.get(milestone.id) || 0),
              }))
              .filter((milestone) => milestone.remaining > 0)
              .slice(0, 5);
          }
        }

        if (active) {
          setDashboard(result);
          setFailedKey(null);
        }
      } catch (error) {
        console.error("Dashboard loading error:", error);

        if (active) {
          setFailedKey(dataKey);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [
    weddingId,
    role,
    canViewFinance,
    accessLoading,
    accessError,
    dataKey,
  ]);

  const data =
    dashboard?.key === dataKey ? dashboard : null;

  const dataFailed = failedKey === dataKey;
  const dataLoading = !data && !dataFailed;

  const stats = [
    {
      label: "Total Guests",
      value: data?.totalGuests?.toLocaleString("en-IN") ?? "—",
      note: "Adults and children",
      icon: "guests" as const,
      href: "/guests",
    },
    ...(canViewFinance
      ? [
          {
            label: "Expenses Paid",
            value: formatCurrency(data?.paidTotal ?? null),
            note: "Recorded payments",
            icon: "wallet" as const,
            href: "/expenses",
          },
          {
            label: "Pending Expenses",
            value: formatCurrency(data?.pendingTotal ?? null),
            note: "Unpaid expense entries",
            icon: "clock" as const,
            href: "/expenses",
          },
        ]
      : []),
    {
      label: "Pending Tasks",
      value: data?.pendingTasks?.toString() ?? "—",
      note: "Tasks marked pending",
      icon: "tasks" as const,
      href: "/tasks",
    },
  ];

  if (accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <WeddingArt
            variant="lotus"
            className="mx-auto mb-4 h-16 w-16 text-secondary"
          />
          <p className="text-sm text-muted">
            Loading your wedding workspace...
          </p>
        </div>
      </main>
    );
  }

  if (accessError || !wedding) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="vivah-card max-w-md p-8 text-center">
          <h2 className="vivah-display text-3xl">
            Workspace unavailable
          </h2>
          <p className="mt-3 text-sm text-muted">
            {accessError || "Wedding workspace not found."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto w-full max-w-400 min-w-0 px-4 py-4 md:p-8 xl:p-10">

        {/* Page header */}

        <header className="mb-4 flex flex-wrap items-center justify-between gap-3 md:mb-7 md:gap-4">
          <div>
            <p className="text-xs text-muted md:text-sm">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>

            <h1 className="vivah-page-title mt-1 max-md:!text-3xl">
              Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-3">

            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">
                Wedding Workspace
              </p>
              <p className="text-xs capitalize text-muted">
                {role} account
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-blush-light md:h-11 md:w-11">
              <WeddingArt
                variant="lotus"
                className="h-7 w-7 text-secondary"
              />
            </div>

          </div>
        </header>

        {/* Wedding identity and countdown */}

        <div className="mb-4 grid gap-3 md:mb-7 md:gap-5 lg:grid-cols-[1.65fr_1fr]">

          <div className="relative flex min-w-0 flex-col justify-center overflow-hidden rounded-2xl border border-border bg-linear-to-br from-[#f4e1e7] to-[#fbf4ef] px-4 py-5 md:min-h-56 md:rounded-3xl md:p-9">

            <WeddingArt
              variant="botanical"
              className="pointer-events-none absolute -bottom-8 -right-5 h-32 w-32 rotate-[-12deg] text-[#94556f] opacity-[0.13] md:h-64 md:w-64"
            />

            <div className="relative z-10 min-w-0 md:max-w-[85%]">

              <p className="vivah-eyebrow hidden text-secondary md:block">
                The beginning of forever
              </p>

              <h2 className="vivah-display break-words text-[clamp(1.75rem,7.4vw,2.1rem)] leading-[1.06] text-primary md:mt-4 md:text-5xl">
                {wedding.couple_names || wedding.name}
              </h2>

              <div className="my-2 flex items-center gap-2 text-gold md:my-5 md:gap-3">
                <span className="h-px w-7 bg-current md:w-12" />
                <span className="text-xs md:text-sm">✧</span>
                <span className="h-px w-7 bg-current md:w-12" />
              </div>

              <p className="text-xs leading-5 text-muted md:text-sm md:leading-6">
                {formatDate(wedding.wedding_date)}
                {wedding.city && ` · ${wedding.city}`}
              </p>

            </div>
          </div>

          <div className="relative flex min-w-0 flex-col justify-center overflow-hidden rounded-2xl bg-[#502638] px-4 py-4 text-white md:min-h-56 md:rounded-3xl md:p-8">

            <WeddingArt
              variant="arch"
              className="pointer-events-none absolute -right-5 -top-8 h-40 w-32 text-[#bfa06a] opacity-20 md:-right-9 md:-top-5 md:h-72 md:w-56"
            />

            <div className="relative z-10 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 md:block">
              <p className="col-start-2 row-start-1 self-end text-[10px] uppercase tracking-[1.6px] text-[#dfc1cc] md:text-xs md:tracking-[3px]">
                Wedding countdown
              </p>

              <div
  className="vivah-display col-start-1 row-span-2 row-start-1 text-5xl leading-none md:my-3 md:text-8xl"
  style={{ color: "#F7E5DA" }}
>
                {getCountdown(wedding.wedding_date)}
              </div>

              <p className="col-start-2 row-start-2 self-start text-xs text-[#e5cdd6] md:text-sm">
                Days to your big day
              </p>

              <div className="mt-6 hidden border-t border-white/20 pt-5 md:block">
                <p className="text-sm text-[#f4e2e8]">
                  {formatDate(wedding.wedding_date)}
                </p>
              </div>
            </div>

          </div>
        </div>

        {/* Loading and error information */}

        {dataFailed && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            Dashboard information could not be loaded.
            Please refresh the page.
          </div>
        )}

        {data && data.errors.length > 0 && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Could not load: {data.errors.join(", ")}.
          </div>
        )}

        {/* Overview cards */}

        <div
          className={`mb-4 grid gap-2.5 md:mb-7 md:gap-4 ${
            canViewFinance
              ? "grid-cols-2 xl:grid-cols-4"
              : "grid-cols-2"
          }`}
        >
          {stats.map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className="vivah-card min-w-0 p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:shadow-md md:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted sm:text-sm">
                  {stat.label}
                </p>

                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blush-light text-base text-secondary md:h-9 md:w-9 md:rounded-xl md:text-lg">
                  <VivahIcon name={stat.icon} />
                </span>
              </div>

              <p className="mt-2 break-words text-[clamp(1.125rem,5.7vw,1.5rem)] font-semibold tracking-tight text-primary md:mt-4 md:text-3xl">
                {stat.value}
              </p>

              <div className="mt-1.5 flex items-center justify-between gap-1 md:mt-2 md:gap-2">
                <p className="text-xs text-muted">
                  {stat.note}
                </p>
                <span className="text-sm text-secondary">
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Financial information: owner and admin only */}

        {canViewFinance && (
          <div className="vivah-card mb-4 p-4 md:mb-7 md:p-6">

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="vivah-display text-xl font-semibold text-primary md:text-2xl">
                  Upcoming Vendor Payments
                </h3>

                <p className="mt-1 text-xs text-muted">
                  Outstanding milestones due today or later
                </p>
              </div>

              <Link
                href="/vendors"
                className="text-sm font-medium text-secondary hover:underline"
              >
                View vendors →
              </Link>
            </div>

            {dataLoading ? (
              <p className="py-4 text-sm text-muted">
                Loading payments...
              </p>
            ) : !data?.payments ? (
              <p className="py-4 text-sm text-muted">
                Payments unavailable.
              </p>
            ) : data.payments.length === 0 ? (
              <p className="border-t border-border py-5 text-sm text-muted">
                No upcoming vendor payments.
              </p>
            ) : (
              data.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blush-light text-secondary">
                      ₹
                    </div>

                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium">
                        {payment.title}
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {payment.vendor_name} ·{" "}
                        {formatDate(payment.due_date)}
                      </p>
                    </div>
                  </div>

                  <p className="font-semibold text-primary">
                    {formatCurrency(payment.remaining)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* Wedding functions and tasks */}

        <div className="grid gap-3 md:gap-5 lg:grid-cols-2">

          {/* Wedding functions */}

          <div className="vivah-card p-4 md:p-6">

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 md:mb-5 md:flex-nowrap md:gap-3">
              <div className="flex items-center gap-3">
                <WeddingArt
                  variant="kalash"
                  className="h-10 w-10 shrink-0 text-secondary"
                />

                <h3 className="vivah-display text-xl font-semibold text-primary md:text-2xl">
                  Wedding Functions
                </h3>
              </div>

              <Link
                href="/functions"
                className="shrink-0 text-sm text-secondary hover:underline"
              >
                View all →
              </Link>
            </div>

            {dataLoading ? (
              <p className="py-4 text-sm text-muted">
                Loading functions...
              </p>
            ) : !data?.functions ? (
              <p className="py-4 text-sm text-muted">
                Functions unavailable.
              </p>
            ) : data.functions.length === 0 ? (
              <p className="border-t border-border py-5 text-sm text-muted">
                No wedding functions added yet.
              </p>
            ) : (
              data.functions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 border-t border-border py-3 md:gap-4 md:py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">

                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blush-light">
                      <WeddingArt
                        variant="lotus"
                        className="h-6 w-6 text-secondary"
                      />
                    </span>

                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium">
                        {item.name}
                      </p>

                      {item.venue && (
                        <p className="mt-1 text-xs text-muted">
                          {item.venue}
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="shrink-0 whitespace-nowrap text-right text-xs text-muted">
                    {formatDate(item.event_date)}
                  </span>

                </div>
              ))
            )}

          </div>

          {/* Tasks */}

          <div className="vivah-card p-4 md:p-6">

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 md:mb-5 md:flex-nowrap md:gap-3">
              <div className="flex items-center gap-3">

                <WeddingArt
                  variant="bells"
                  className="h-10 w-10 shrink-0 text-secondary"
                />

                <h3 className="vivah-display text-xl font-semibold text-primary md:text-2xl">
                  Pending Tasks
                </h3>

              </div>

              <Link
                href="/tasks"
                className="shrink-0 text-sm text-secondary hover:underline"
              >
                View all →
              </Link>
            </div>

            {dataLoading ? (
              <p className="py-4 text-sm text-muted">
                Loading tasks...
              </p>
            ) : !data?.tasks ? (
              <p className="py-4 text-sm text-muted">
                Tasks unavailable.
              </p>
            ) : data.tasks.length === 0 ? (
              <div className="border-t border-border py-7 text-center">
                <p className="text-lg font-medium text-primary">
                  No pending tasks
                </p>

                <p className="mt-2 text-sm text-muted">
                  You're all caught up.
                </p>
              </div>
            ) : (
              data.tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-2 border-t border-border py-3 md:gap-3 md:py-4"
                >
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">
                      {task.title}
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      {task.assigned_to || "Unassigned"}
                    </p>
                  </div>

                  <span className="shrink-0 whitespace-nowrap text-right text-xs text-muted">
                    {formatDate(task.due_date)}
                  </span>
                </div>
              ))
            )}

            <Link
              href="/tasks"
              className="mt-4 inline-flex rounded-xl bg-blush-light px-4 py-3 text-sm font-medium text-secondary transition hover:bg-[#ead1d9]"
            >
              Manage tasks →
            </Link>

          </div>
        </div>

        {/* Footer */}

        <footer className="mt-6 pb-4 text-center md:mt-9">
          <WeddingArt
            variant="lotus"
            className="mx-auto mb-2 h-9 w-9 text-gold"
          />
          <p className="text-xs tracking-widest text-muted">
            VIVAH · MADE WITH CARE
          </p>
        </footer>

      </section>
    </main>
  );
}