"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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

        const savedToken =
          sessionStorage.getItem(TOKEN_KEY) || "";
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#eae8e2] bg-white p-8 text-center shadow-sm">

        <h1 className="text-4xl font-semibold tracking-wide text-[#30483e]">
          Vivah<span className="text-[#d7b98a]">.</span>
        </h1>

        <p className="mt-2 text-xs tracking-[3px] text-[#92958d]">
          YOUR WEDDING, ORGANIZED
        </p>

        {loading ? (
          <p className="mt-8 text-sm text-[#526b5b]">
            Opening your invitation...
          </p>
        ) : claimed ? (
          <>
            <div className="mx-auto mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-[#f1f5ef] text-3xl text-[#30483e]">
              ✓
            </div>

            <h2 className="mt-5 text-xl font-semibold">
              Request Submitted
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-[#82877f]">
              Your invitation has been claimed successfully.
              The wedding Owner will review your request
              before granting workspace access.
            </p>

            <button
              onClick={() => router.replace("/setup")}
              className="mt-7 w-full rounded-xl bg-[#30483e] py-3 font-medium text-white"
            >
              Check Access
            </button>
          </>
        ) : token ? (
          <>
            <h2 className="mt-8 text-2xl font-semibold text-[#292b28]">
              You're Invited!
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-[#82877f]">
              You have received an invitation to join
              a wedding workspace on Vivah.
            </p>

            {authenticated ? (
              <>
                <div className="mt-6 rounded-xl bg-[#f8f7f4] p-4">
                  <p className="text-xs text-[#82877f]">
                    Signed in as
                  </p>

                  <p className="mt-1 break-all text-sm font-medium text-[#30483e]">
                    {email || "Authenticated account"}
                  </p>
                </div>

                <button
                  onClick={claimInvitation}
                  disabled={claiming}
                  className="mt-6 w-full rounded-xl bg-[#30483e] py-3 font-medium text-white disabled:opacity-50"
                >
                  {claiming
                    ? "Submitting Request..."
                    : "Request Access"}
                </button>

                <button
                  onClick={switchAccount}
                  disabled={claiming}
                  className="mt-4 text-sm font-medium text-[#526b5b] disabled:opacity-50"
                >
                  Use a Different Account
                </button>
              </>
            ) : (
              <button
                onClick={() => router.push("/login")}
                className="mt-7 w-full rounded-xl bg-[#30483e] py-3 font-medium text-white"
              >
                Sign In or Create Account
              </button>
            )}

            <p className="mt-6 text-xs leading-relaxed text-[#898d85]">
              Access is granted only after approval
              by the wedding Owner.
            </p>
          </>
        ) : (
          <>
            <h2 className="mt-8 text-xl font-semibold">
              Invitation Unavailable
            </h2>

            <button
              onClick={() => router.replace("/login")}
              className="mt-6 w-full rounded-xl bg-[#30483e] py-3 font-medium text-white"
            >
              Return to Login
            </button>
          </>
        )}

        {error && (
          <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

      </div>
    </main>
  );
}