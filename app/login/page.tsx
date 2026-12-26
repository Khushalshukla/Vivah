"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WeddingArt from "../components/ui/WeddingArt";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function redirectAfterLogin() {
    const invitationToken = sessionStorage.getItem("vivah_invitation_token");

    if (invitationToken && /^[0-9a-f]{64}$/.test(invitationToken)) {
      router.replace("/invite");
    } else {
      router.replace("/setup");
    }

    router.refresh();
  }

  async function handleGoogleLogin() {
    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) throw error;
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Google sign-in failed."
      );
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              full_name: name,
            },
          },
        });

        if (error) throw error;

        if (!data.session) {
          setMessage(
            sessionStorage.getItem("vivah_invitation_token")
              ? "Account created! Please verify your email, then reopen your original wedding invitation link to request access."
              : "Account created! Please verify your email to continue."
          );
          setMode("login");
          return;
        }

        redirectAfterLogin();
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        redirectAfterLogin();
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-6 sm:px-8 sm:py-10">
      <div className="grid w-full max-w-[1040px] overflow-hidden rounded-[28px] border border-border bg-white shadow-[0_12px_45px_rgba(80,38,56,0.08)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
        <aside className="relative isolate flex min-h-[164px] flex-col items-center justify-center overflow-hidden bg-[#502638] px-6 py-7 text-center text-[#fff6ed] lg:min-h-full lg:px-10 lg:py-14">
          <div className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#c8a878]/30 lg:inset-5" aria-hidden="true" />
          <WeddingArt variant="botanical" className="pointer-events-none absolute -bottom-12 -left-12 h-48 w-48 text-[#d8bd95] opacity-[0.11] lg:h-72 lg:w-72" />
          <WeddingArt variant="botanical" className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rotate-180 text-[#d8bd95] opacity-[0.11] lg:h-72 lg:w-72" />

          <div className="relative z-10 flex flex-col items-center">
            <WeddingArt variant="lotus" className="mb-2 h-12 w-16 text-[#d8bd95] lg:mb-7 lg:h-20 lg:w-28" />
            <p className="vivah-display text-5xl leading-none !text-[#fff6ed] lg:text-7xl">
              Vivah<span className="text-[#d8bd95]">.</span>
            </p>
            <p className="mt-3 text-[10px] font-medium uppercase tracking-[3px] text-[#e6cfd7] lg:text-xs">
              Your Wedding Journal
            </p>
            <div aria-hidden="true" className="my-7 hidden w-28 items-center justify-center gap-3 text-[#d8bd95] lg:flex">
              <span className="h-px flex-1 bg-[#d8bd95]/60" />
              <span>✧</span>
              <span className="h-px flex-1 bg-[#d8bd95]/60" />
            </div>
            <p className="vivah-display hidden text-3xl italic leading-snug !text-[#f3dce5] lg:block">
              Made for your forever.
            </p>
          </div>
        </aside>

        <section className="flex min-w-0 flex-col justify-center px-6 py-8 sm:px-12 sm:py-10 lg:px-12 lg:py-12">
          <div className="mx-auto w-full max-w-md">
            <h1 className="vivah-display text-4xl font-semibold leading-tight text-primary">
              {mode === "signup" ? "Create your account" : "Welcome back"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {mode === "signup"
                ? "Create an account to join your wedding workspace."
                : "Log in to your wedding workspace."}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === "signup" && (
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-primary">Full name</span>
                  <input
                    required
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="vivah-input w-full min-w-0"
                  />
                </label>
              )}
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-primary">Email address</span>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="vivah-input w-full min-w-0"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-primary">Password</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="vivah-input w-full min-w-0"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#502638] px-5 py-3.5 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Please wait..." : mode === "signup" ? "Create Account" : "Log In"}
              </button>
            </form>

            <div className="my-5 flex items-center gap-4">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs uppercase tracking-wider text-muted">or</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-white px-4 py-3.5 text-sm font-medium text-primary transition hover:bg-blush-light disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
                <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5.13h6.61c3.87-3.56 6.08-8.8 6.08-14.8z" />
                <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.74l-6.61-5.13c-1.83 1.23-4.17 1.96-6.9 1.96-5.33 0-9.85-3.6-11.47-8.44H5.71v5.29A20 20 0 0 0 24 44z" />
                <path fill="#FBBC05" d="M12.53 27.65a12 12 0 0 1 0-7.3v-5.29H5.71a20 20 0 0 0 0 17.88l6.82-5.29z" />
                <path fill="#EA4335" d="M24 11.91c3 0 5.69 1.03 7.81 3.05l5.85-5.85C34.12 5.81 29.51 4 24 4A20 20 0 0 0 5.71 15.06l6.82 5.29C14.15 15.51 18.67 11.91 24 11.91z" />
              </svg>
              Continue with Google
            </button>

            {message && (
              <p role="status" className={`mt-5 rounded-xl border p-3 text-sm leading-6 ${message.startsWith("Account created!") ? "border-green-100 bg-green-50 text-green-800" : "border-red-100 bg-red-50 text-red-700"}`}>
                {message}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-sm text-muted">
              <span>{mode === "signup" ? "Already have an account?" : "New to Vivah?"}</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setMode(mode === "signup" ? "login" : "signup");
                  setMessage("");
                }}
                className="font-semibold text-secondary hover:underline disabled:opacity-50"
              >
                {mode === "signup" ? "Log in" : "Create account"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
