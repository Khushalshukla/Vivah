"use client";

import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { AccessTimeoutError, withAccessTimeout } from "@/lib/authRecovery";

export type WeddingRole = "owner" | "admin" | "member" | "viewer";
export type AccessStatus = "checking" | "ready" | "signed-out" | "no-membership" | "offline" | "error";

type AccessSnapshot = {
  wedding: any | null;
  role: WeddingRole | null;
  userId: string | null;
  status: AccessStatus;
  error: string | null;
};
type WeddingAccess = AccessSnapshot & { loading: boolean; retry: () => void };

const initial: AccessSnapshot = {
  wedding: null, role: null, userId: null, status: "checking", error: null,
};
const AccessContext = createContext<WeddingAccess | null>(null);

const isRole = (value: unknown): value is WeddingRole =>
  value === "owner" || value === "admin" || value === "member" || value === "viewer";

function isMissingSession(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { name?: string; code?: string };
  return e.name === "AuthSessionMissingError" || [
    "session_not_found", "session_expired", "refresh_token_not_found",
    "refresh_token_already_used", "bad_jwt", "user_not_found",
  ].includes(e.code || "");
}

function failureMessage(error: unknown): string {
  return error instanceof AccessTimeoutError
    ? "Vivah couldn't connect in time. Check your connection and try again."
    : "We couldn't verify your workspace access. Please try again.";
}

async function checkAccess(): Promise<AccessSnapshot> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) {
    if (isMissingSession(userError)) return { ...initial, status: "signed-out" };
    throw userError;
  }
  if (!user) return { ...initial, status: "signed-out" };

  const { data: membership, error: membershipError } = await supabase
    .from("wedding_members").select("wedding_id, role").eq("user_id", user.id).maybeSingle();
  if (membershipError) throw membershipError;
  if (!membership) return { ...initial, userId: user.id, status: "no-membership" };
  if (!isRole(membership.role)) throw new Error("Unrecognized workspace role.");

  const { data: wedding, error: weddingError } = await supabase
    .from("weddings").select("*").eq("id", membership.wedding_id).single();
  if (weddingError) throw weddingError;
  if (!wedding) throw new Error("Wedding workspace not found.");
  return { wedding, role: membership.role, userId: user.id, status: "ready", error: null };
}

export function WeddingAccessProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AccessSnapshot>(initial);
  const retryRef = useRef<() => void>(() => {});

  useEffect(() => {
    let active = true;
    let generation = 0;
    let checking = false;
    let current = initial;
    let latestAuthId: string | null | undefined;
    let deferred: ReturnType<typeof setTimeout> | undefined;

    function publish(next: AccessSnapshot) {
      if (!active) return;
      // Keep the existing wedding object on unchanged rechecks: forms depend on its identity.
      if (next.status === "ready" && current.status === "ready" &&
          next.userId === current.userId && next.role === current.role &&
          JSON.stringify(next.wedding) === JSON.stringify(current.wedding)) {
        return;
      }
      current = next;
      setSnapshot(next);
    }

    async function refresh(force = false, reset = false) {
      if (!active || (checking && !force)) return;
      const request = ++generation;
      checking = true;
      if (reset || current.status !== "ready") publish(initial);
      if (!navigator.onLine) {
        checking = false;
        publish({ ...initial, status: "offline", error: "You're offline. Reconnect to the internet to access Vivah." });
        return;
      }

      try {
        const result = await withAccessTimeout(checkAccess());
        if (!active || request !== generation) return;
        latestAuthId = result.userId;
        publish(result);
      } catch (error) {
        if (!active || request !== generation) return;
        publish({
          ...initial,
          status: navigator.onLine ? "error" : "offline",
          error: navigator.onLine ? failureMessage(error) : "You're offline. Reconnect to the internet to access Vivah.",
        });
      } finally {
        if (active && request === generation) checking = false;
      }
    }

    function schedule(force = false, reset = false) {
      if (deferred !== undefined) clearTimeout(deferred);
      // Do not await or call Supabase from inside its auth-event callback.
      deferred = setTimeout(() => { void refresh(force, reset); }, 0);
    }

    retryRef.current = () => { void refresh(false, false); };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        generation++;
        checking = false;
        if (deferred !== undefined) clearTimeout(deferred);
        latestAuthId = null;
        publish({ ...initial, status: "signed-out" });
        return;
      }
      if (event === "INITIAL_SESSION") {
        if (latestAuthId === undefined) latestAuthId = session?.user?.id ?? null;
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        const id = session?.user?.id ?? null;
        if (latestAuthId !== undefined && id !== latestAuthId) {
          latestAuthId = id;
          generation++;
          checking = false;
          publish(initial);
          schedule(true, true);
        } else if (event === "USER_UPDATED" && !checking) {
          schedule();
        }
      }
    });

    function onReturn() {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    }
    function onOffline() {
      if (!active) return;
      generation++;
      checking = false;
      if (deferred !== undefined) clearTimeout(deferred);
      // Fail closed rather than retaining visible workspace data indefinitely offline.
      publish({ ...initial, status: "offline", error: "You're offline. Reconnect to the internet to access Vivah." });
    }
    function onOnline() { void refresh(true); }

    window.addEventListener("focus", onReturn);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onReturn);
    // Also check periodically while the app is in the foreground.
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60000);

    void refresh();

    return () => {
      active = false;
      generation++;
      if (deferred !== undefined) clearTimeout(deferred);
      clearInterval(interval);
      subscription.unsubscribe();
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onReturn);
      retryRef.current = () => {};
    };
  }, []);

  const value: WeddingAccess = {
    ...snapshot,
    loading: snapshot.status === "checking",
    retry: () => retryRef.current(),
  };
  return createElement(AccessContext.Provider, { value }, children);
}

export function useWeddingAccess(): WeddingAccess {
  const access = useContext(AccessContext);
  if (!access) throw new Error("useWeddingAccess must be used inside WeddingAccessProvider.");
  return access;
}
