"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WeddingArt from "../../components/ui/WeddingArt";
import { AccessTimeoutError, friendlyOAuthError, hasPendingInvitation, readOAuthError, withAccessTimeout } from "@/lib/authRecovery";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [retryable, setRetryable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function completeAuthentication() {
      setMessage("");
      setRetryable(false);
      const code = readOAuthError();
      if (code) {
        if (active) setMessage(friendlyOAuthError(code));
        return;
      }
      if (!navigator.onLine) {
        if (active) {
          setMessage("You're offline. Reconnect to the internet and try again.");
          setRetryable(true);
        }
        return;
      }
      try {
        // Preserve the existing browser-client flow: Supabase processes the
        // callback URL and stores its session during client initialization.
        const { data: { session }, error } = await withAccessTimeout(supabase.auth.getSession());
        if (error) throw error;
        if (!session) {
          if (active) setMessage("Authentication could not be completed. Please return to login and try again.");
          return;
        }
        if (active) router.replace(hasPendingInvitation() ? "/invite" : "/setup");
      } catch (error) {
        if (!active) return;
        const timedOut = error instanceof AccessTimeoutError;
        setRetryable(timedOut || !navigator.onLine);
        setMessage(timedOut || !navigator.onLine
          ? "We couldn't connect to complete sign-in. Check your internet connection and try again."
          : "Authentication could not be completed. Please return to login and try again.");
      }
    }
    void completeAuthentication();
    function onOnline() { setAttempt((previous) => previous + 1); }
    window.addEventListener("online", onOnline);
    return () => {
      active = false;
      window.removeEventListener("online", onOnline);
    };
  }, [router, attempt]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5 py-8">
      <div className="vivah-card w-full max-w-md overflow-hidden text-center">
        <header className="relative isolate overflow-hidden bg-primary px-6 py-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-xl border border-gold/30" />
          <WeddingArt variant="lotus" className="mx-auto mb-2 h-14 w-20 text-gold" />
          <p className="font-display text-5xl leading-none text-background">Vivah<span className="text-gold">.</span></p>
          <p className="mt-3 text-[10px] font-medium uppercase tracking-[3px] text-blush">Your Wedding Journal</p>
        </header>
        <div className="p-6 sm:p-8">
          {message ? (
            <>
              <h1 className="vivah-display text-3xl font-semibold text-primary">Sign-in unsuccessful</h1>
              <p role="alert" className="mt-3 text-sm leading-relaxed text-muted">{message}</p>
              {retryable && (
                <button type="button" onClick={() => setAttempt((previous) => previous + 1)} className="mt-6 w-full rounded-xl bg-primary py-3 text-sm font-medium text-white hover:bg-primary-soft">Try Again</button>
              )}
              <button type="button" onClick={() => router.replace("/login")} className={`mt-4 w-full rounded-xl py-3 text-sm font-medium ${retryable ? "border border-border text-primary" : "bg-primary text-white hover:bg-primary-soft"}`}>Return to Login</button>
            </>
          ) : (
            <div role="status">
              <WeddingArt variant="lotus" className="mx-auto h-14 w-16 animate-pulse text-secondary" />
              <p className="mt-4 text-sm text-muted">Completing your sign-in...</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
