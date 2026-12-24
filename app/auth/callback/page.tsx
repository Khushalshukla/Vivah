"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function completeAuthentication() {
      try {
        const params = new URLSearchParams(
          window.location.hash.substring(1)
        );

        const query = new URLSearchParams(
          window.location.search
        );

        const authError =
          params.get("error_description") ||
          query.get("error_description") ||
          params.get("error") ||
          query.get("error");

        if (authError) {
          throw new Error(authError);
        }

        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) throw error;

        if (!session) {
          throw new Error(
            "Authentication could not be completed. Please try again."
          );
        }

        if (active) {
  const invitationToken = sessionStorage.getItem(
    "vivah_invitation_token"
  );

  if (
    invitationToken &&
    /^[0-9a-f]{64}$/.test(invitationToken)
  ) {
    router.replace("/invite");
  } else {
    router.replace("/setup");
  }
}
      } catch (err) {
        if (active) {
          setMessage(
            err instanceof Error
              ? err.message
              : "Authentication failed."
          );
        }
      }
    }

    completeAuthentication();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] px-5">
      <div className="w-full max-w-md rounded-3xl border border-[#eae8e2] bg-white p-8 text-center shadow-sm">

        <h1 className="text-4xl font-semibold tracking-wide text-[#30483e]">
          Vivah<span className="text-[#d7b98a]">.</span>
        </h1>

        <p className="mt-2 text-xs tracking-[3px] text-[#92958d]">
          YOUR WEDDING, ORGANIZED
        </p>

        {message ? (
          <>
            <h2 className="mt-8 text-xl font-semibold">
              Authentication unsuccessful
            </h2>

            <p className="mt-3 text-sm text-[#858981]">
              {message}
            </p>

            <button
              onClick={() => router.replace("/login")}
              className="mt-7 w-full rounded-xl bg-[#30483e] py-3 font-medium text-white"
            >
              Return to Login
            </button>
          </>
        ) : (
          <p className="mt-8 text-sm text-[#526b5b]">
            Completing your sign-in...
          </p>
        )}

      </div>
    </main>
  );
}