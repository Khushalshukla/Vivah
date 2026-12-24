
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWeddingAccess } from "@/lib/useWeddingAccess";

const menu = [
  { name: "Dashboard", icon: "⌂", href: "/", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Guests", icon: "♙", href: "/guests", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Functions", icon: "✧", href: "/functions", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Expenses", icon: "₹", href: "/expenses", roles: ["owner", "admin"] },
  { name: "Vendors", icon: "▤", href: "/vendors", roles: ["owner", "admin"] },
  { name: "Tasks", icon: "✓", href: "/tasks", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Contacts", icon: "☎", href: "/contacts", roles: ["owner"] },
  { name: "Settings", icon: "⚙", href: "/settings", roles: ["owner"] },
];

export default function VivahSidebar() {
  const pathname = usePathname();
  const { role, loading } = useWeddingAccess();

  const visibleMenu = loading
    ? []
    : menu.filter((item) => role && item.roles.includes(role));

  return (
    <aside className="w-full bg-[#263c35] p-6 text-white md:fixed md:inset-y-0 md:left-0 md:z-50 md:w-64 md:overflow-y-auto">
      <div className="mb-9">
        <div className="text-3xl font-semibold tracking-wide">
          Vivah<span className="text-[#d7b98a]">.</span>
        </div>
        <p className="mt-1 text-xs tracking-[3px] text-[#c5d1c9]">
          YOUR WEDDING, ORGANIZED
        </p>
      </div>

      <p className="mb-3 text-xs uppercase tracking-widest text-[#aabbb0]">
        Workspace
      </p>

      <nav className="flex gap-2 overflow-x-auto md:flex-col">
        {visibleMenu.map((item) => {
          const active = pathname === item.href;

          return (
            <Link
  key={item.name}
  href={item.href}
  title={item.name}
  className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
    active
      ? "bg-[#d8bd95] font-semibold text-[#263c35]"
      : "text-[#e1e9e3] hover:bg-white/10"
  }`}
>
  <span className="text-lg">{item.icon}</span>
  {item.name}
</Link>
          );
        })}
      </nav>

      <div className="mt-10 hidden rounded-2xl border border-white/15 p-4 md:block">
        <p className="text-sm font-medium">Your wedding workspace</p>
        <p className="mt-2 text-xs leading-5 text-[#c5d1c9]">
          One place for all your wedding plans, people and memories.
        </p>
      </div>

      <div className="mt-8 hidden text-xs text-[#aabbb0] md:block">
        Vivah · Version 0.1
      </div>
    </aside>
  );
}
