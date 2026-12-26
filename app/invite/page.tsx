"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";

const TOKEN_KEY = "vivah_invitation_token";

export default function InvitePage() {
  const router = useRouter();

  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function initialize() {
      try {
        const params = new URLSearchParams(
          window.location.hash.substring(1)
        );

        const incomingToken = params.get("token");

        if (incomingToken !== null) {
          sessionStorage.removeItem(TOKEN_KEY);

          window.history.replaceState(
            null,
            "",
            window.location.pathname
          );

          if (!/^[0-9a-f]{64}$/.test(incomingToken)) {
            throw new Error("Invalid invitation link.");
          }

          sessionStorage.setItem(TOKEN_KEY, incomingToken);
        }

        const savedToken = sessionStorage.getItem(TOKEN_KEY) || "";
        if (!savedToken) {
          const {
            data: { user },
            error: userError,
          } = await supabase.auth.getUser();

          if (user && !userError) {
            router.replace("/setup");
            return;
          }
        }

        if (!/^[0-9a-f]{64}$/.test(savedToken)) {
          throw new Error(
            "No valid invitation found. Please open your original invitation link."
          );
        }

        setToken(savedToken);

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (session) {
          const {
            data: { user },
            error: userError,
          } = await supabase.auth.getUser();

          if (userError) throw userError;

          if (user) {
            setAuthenticated(true);
            setEmail(user.email || "");
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to open invitation."
        );
      } finally {
        setLoading(false);
      }
    }

    initialize();
  }, []);

  async function claimInvitation() {
    if (!token || claiming || claimed || !authenticated) {
      return;
    }

    setClaiming(true);
    setError("");

    try {
      const { data, error } = await supabase.rpc(
        "claim_wedding_invitation",
        {
          p_token: token,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error("Invitation could not be claimed.");
      }

      sessionStorage.removeItem(TOKEN_KEY);
      setToken("");
      setClaimed(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : typeof err === "object" &&
              err !== null &&
              "message" in err
            ? String(err.message)
            : "Could not claim invitation."
      );
    } finally {
      setClaiming(false);
    }
  }

  async function switchAccount() {
    setError("");

    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
      return;
    }

    router.replace("/login");
  }

  const primaryButton =
    "w-full rounded-xl bg-[#502638] px-4 py-3.5 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div className="w-full max-w-[540px] overflow-hidden rounded-[28px] border border-border bg-white shadow-[0_12px_45px_rgba(80,38,56,0.08)]">
        <header className="relative isolate flex flex-col items-center overflow-hidden bg-[#502638] px-6 py-8 text-center sm:py-10">
          <div aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#d8bd95]/35" />
          <WeddingArt variant="botanical" className="pointer-events-none absolute -bottom-14 -left-12 h-44 w-44 text-[#d8bd95] opacity-[0.12] sm:h-56 sm:w-56" />
          <WeddingArt variant="botanical" className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rotate-180 text-[#d8bd95] opacity-[0.12] sm:h-56 sm:w-56" />
          <WeddingArt variant="lotus" className="relative mb-2 h-14 w-20 text-[#d8bd95]" />
          <p className="vivah-display relative text-5xl leading-none !text-[#fff6ed]">
            Vivah<span className="text-[#d8bd95]">.</span>
          </p>
          <p className="relative mt-3 text-[10px] font-medium uppercase tracking-[3px] text-[#e6cfd7]">
            Your Wedding Journal
          </p>
        </header>

        <section className="px-6 pb-8 pt-7 text-center sm:px-10 sm:pb-10 sm:pt-9">
          {loading ? (
            <div role="status" className="py-5">
              <WeddingArt variant="lotus" className="mx-auto h-14 w-16 animate-pulse text-secondary" />
              <p className="mt-4 text-sm text-muted">Opening your invitation...</p>
            </div>
          ) : claimed ? (
            <>
              <div aria-hidden="true" className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-2xl font-medium text-green-700">
                ✓
              </div>
              <h1 className="vivah-display mt-4 text-3xl font-semibold text-primary sm:text-4xl">
                Request Submitted
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted">
                Your invitation has been claimed successfully. The wedding Owner will review your request before granting workspace access.
              </p>
              <button onClick={() => router.replace("/setup")} className={`mt-7 ${primaryButton}`}>
                Check Access
              </button>
            </>
          ) : token ? (
            <>
              <h1 className="vivah-display text-4xl font-semibold text-primary sm:text-5xl">
                You're Invited!
              </h1>
              <div aria-hidden="true" className="mx-auto my-4 flex w-24 items-center gap-2 text-[#b79a67]">
                <span className="h-px flex-1 bg-[#b79a67]/60" />
                <span>✧</span>
                <span className="h-px flex-1 bg-[#b79a67]/60" />
              </div>
              <p className="text-sm leading-6 text-muted">
                You have received an invitation to join a wedding workspace on Vivah.
              </p>

              {authenticated ? (
                <>
                  <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-blush-light p-4 text-left">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-secondary">
                      <VivahIcon name="guests" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs text-muted">Signed in as</p>
                      <p className="mt-1 break-all text-sm font-medium text-primary">
                        {email || "Authenticated account"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={claimInvitation}
                    disabled={claiming}
                    className={`mt-5 ${primaryButton}`}
                  >
                    {claiming ? "Submitting Request..." : "Request Access"}
                  </button>
                  <button
                    onClick={switchAccount}
                    disabled={claiming}
                    className="mt-4 text-sm font-medium text-secondary hover:underline disabled:opacity-50"
                  >
                    Use a Different Account
                  </button>
                </>
              ) : (
                <button onClick={() => router.push("/login")} className={`mt-7 ${primaryButton}`}>
                  Sign In or Create Account
                </button>
              )}

              <p className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted">
                Access is granted only after approval by the wedding Owner.
              </p>
            </>
          ) : (
            <>
              <h1 className="vivah-display text-3xl font-semibold text-primary sm:text-4xl">
                Invitation Unavailable
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted">
                Open your original invitation link to request access.
              </p>
              <button onClick={() => router.replace("/login")} className={`mt-6 ${primaryButton}`}>
                Return to Login
              </button>
            </>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-red-100 bg-red-50 p-3 text-left text-sm leading-6 text-red-700">
              {error}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
