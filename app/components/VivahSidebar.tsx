"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useWeddingAccess, type WeddingRole } from "@/lib/useWeddingAccess";
import { supabase } from "@/lib/supabase";
import { INVITATION_TOKEN_KEY, withAccessTimeout } from "@/lib/authRecovery";

type IconName = "dashboard" | "guests" | "functions" | "expenses" | "vendors" | "tasks" | "contacts" | "settings";
const menu: { name: string; icon: IconName; href: string; roles: WeddingRole[] }[] = [
  { name: "Dashboard", icon: "dashboard", href: "/", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Guests", icon: "guests", href: "/guests", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Functions", icon: "functions", href: "/functions", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Expenses", icon: "expenses", href: "/expenses", roles: ["owner", "admin"] },
  { name: "Vendors", icon: "vendors", href: "/vendors", roles: ["owner", "admin"] },
  { name: "Tasks", icon: "tasks", href: "/tasks", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Contacts", icon: "contacts", href: "/contacts", roles: ["owner", "admin", "member", "viewer"] },
  { name: "Settings", icon: "settings", href: "/settings", roles: ["owner"] },
];

function matchesPath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function canAccessWorkspacePath(pathname: string, role: WeddingRole): boolean {
  const item = menu.find((entry) => matchesPath(pathname, entry.href));
  // Unknown routes retain their own existing page checks or Next.js 404.
  return !item || item.roles.includes(role);
}

function NavIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    dashboard: (
      <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9v12h14V9" /><path d="M9 21v-7h6v7" /></>
    ),
    guests: (
      <><circle cx="9" cy="7" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3" /><path d="M16 4a3 3 0 0 1 0 6" /><path d="M18 14a5 5 0 0 1 3 5v2" /></>
    ),
    functions: (
      <><path d="M12 20C6 15 6 8 12 3c6 5 6 12 0 17Z" /><path d="M12 20C5 20 2 14 2 8c6 0 9 5 10 12Z" /><path d="M12 20c7 0 10-6 10-12-6 0-9 5-10 12Z" /></>
    ),
    expenses: (
      <><rect x="3" y="5" width="18" height="15" rx="3" /><path d="M3 10h18" /><path d="M15 15h3" /></>
    ),
    vendors: (
      <><path d="M3 10h18L19 4H5l-2 6Z" /><path d="M5 10v11h14V10" /><path d="M9 21v-7h6v7" /><path d="M9 4l-1 6M15 4l1 6" /></>
    ),
    tasks: (
      <><rect x="4" y="4" width="16" height="18" rx="2" /><path d="M9 4V2h6v2" /><path d="m8 12 2 2 5-5" /><path d="M8 18h8" /></>
    ),
    contacts: (
      <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M5 16a4 4 0 0 1 8 0" /><path d="M15 9h3M15 13h3" /></>
    ),
    settings: (
      <><path d="M10 3h4l1 3 3 1 3 3-2 3 1 3-3 3-3-1-2 3-4-1-1-3-3-1-1-4 3-2V7l3-2Z" /><circle cx="12" cy="12" r="3" /></>
    ),
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">{paths[name]}</svg>;
}

function LotusMark() {
  return (
    <svg viewBox="0 0 80 60" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" className="h-12 w-16" aria-hidden="true">
      <path d="M40 45C23 30 24 16 40 5c16 11 17 25 0 40Z" />
      <path d="M40 45C20 42 12 26 13 15c16 1 24 15 27 30Z" />
      <path d="M40 45c20-3 28-19 27-30-16 1-24 15-27 30Z" />
      <path d="M40 45C19 51 6 37 3 28c16-2 28 7 37 17Z" />
      <path d="M40 45c21 6 34-8 37-17-16-2-28 7-37 17Z" />
      <path d="M25 52h30" />
    </svg>
  );
}

function SidebarContents({ pathname, visibleMenu, role }: {
  pathname: string; visibleMenu: typeof menu; role: WeddingRole | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const menuButton = useRef<HTMLButtonElement>(null);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await withAccessTimeout(supabase.auth.signOut({ scope: "local" }));
      if (error) throw error;
      try { sessionStorage.removeItem(INVITATION_TOKEN_KEY); } catch { /* storage may be disabled */ }
      setOpen(false);
      router.replace("/login");
    } catch {
      setSignOutError("Couldn't sign out. Check your connection and try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <aside
      className="sticky top-0 z-50 flex w-full min-w-0 flex-col bg-primary px-4 py-2.5 text-white shadow-sm md:fixed md:inset-y-0 md:left-0 md:w-64 md:overflow-y-auto md:px-5 md:py-7 md:shadow-none"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) { setOpen(false); menuButton.current?.focus(); }
      }}
    >
      <div className="flex min-w-0 items-center justify-between gap-3 px-1 md:mb-8 md:block md:px-2">
        <div className="min-w-0">
          <Link href="/" onClick={() => setOpen(false)} className="inline-block" aria-label="Vivah Dashboard">
            <div className="font-display text-4xl font-semibold leading-none tracking-tight text-background md:text-5xl">
              Vivah<span className="text-gold">.</span>
            </div>
          </Link>
          <p className="mt-2 hidden text-[9px] font-medium uppercase tracking-[0.2em] text-blush md:block">Your wedding journal</p>
        </div>
        <button ref={menuButton} type="button" aria-controls="vivah-main-navigation" aria-expanded={open} aria-label={open ? "Close navigation" : "Open navigation"} onClick={() => setOpen((previous) => !previous)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/30 text-background transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d8bd95] md:hidden">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
        </button>
      </div>
      <div className="mb-5 hidden border-t border-gold/25 md:block" />
      <p className="mb-3 hidden px-3 text-[10px] font-medium uppercase tracking-[0.18em] text-blush/80 md:block">Workspace</p>
      <nav id="vivah-main-navigation" aria-label="Main navigation" className={`${open ? "flex" : "hidden"} mt-3 max-h-[65dvh] flex-col gap-1.5 overflow-y-auto overscroll-contain border-t border-gold/25 pb-2 pt-3 md:mt-0 md:flex md:max-h-none md:overflow-visible md:border-0 md:p-0`}>
        {visibleMenu.map((item) => {
          const active = matchesPath(pathname, item.href);
          return (
            <Link key={item.name} href={item.href} title={item.name} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}
              className={`relative flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3.5 py-3 text-sm transition-colors ${active ? "bg-primary-soft font-medium text-background" : "text-blush hover:bg-white/5 hover:text-white"}`}>
              {active && <span className="absolute inset-y-2.5 left-0 w-0.5 rounded-full bg-gold" />}
              <span className={active ? "text-gold" : "text-blush"}><NavIcon name={item.icon} /></span>
              {item.name}
            </Link>
          );
        })}
        {role && (
          <div className="mt-3 shrink-0 border-t border-gold/25 pt-3">
            <p className="px-3.5 text-xs capitalize text-blush/80">{role} access</p>
            <button type="button" onClick={handleSignOut} disabled={signingOut} className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-lg px-3.5 py-3 text-left text-sm text-blush transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden="true">
                <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M9 12h12m-4-4 4 4-4 4" />
              </svg>
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
            {signOutError && <p role="alert" className="px-3.5 py-2 text-xs leading-relaxed text-blush">{signOutError}</p>}
          </div>
        )}
      </nav>
      <div className="mt-auto hidden pt-8 md:block">
        <div className="flex flex-col items-center border-t border-gold/20 px-3 pt-7 text-center">
          <div className="text-gold/80"><LotusMark /></div>
          <p className="mt-3 font-display text-lg italic text-blush">Made for your forever.</p>
          <p className="mt-2 text-[10px] leading-relaxed text-blush/70">All your plans, people and celebrations, beautifully together.</p>
          <p className="mt-6 text-[9px] tracking-wider text-blush/50">Vivah · Version 0.1</p>
        </div>
      </div>
    </aside>
  );
}

export default function VivahSidebar() {
  const pathname = usePathname();
  const { role, loading } = useWeddingAccess();
  const visibleMenu = loading ? [] : menu.filter((item) => role && item.roles.includes(role));
  return <SidebarContents key={pathname} pathname={pathname} visibleMenu={visibleMenu} role={role} />;
}
