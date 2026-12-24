
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  function redirectAfterLogin() {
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
      err instanceof Error
        ? err.message
        : "Google sign-in failed."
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
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#eae8e2] bg-white p-8 shadow-sm">

        <div className="mb-8 text-center">
          <h1 className="text-4xl font-semibold tracking-wide text-[#30483e]">
            Vivah<span className="text-[#d7b98a]">.</span>
          </h1>
          <p className="mt-2 text-xs tracking-[3px] text-[#92958d]">
            YOUR WEDDING, ORGANIZED
          </p>
        </div>

        <h2 className="text-2xl font-semibold text-[#292b28]">
          {mode === "signup" ? "Create your account" : "Welcome back"}
        </h2>

        <p className="mt-2 text-sm text-[#858981]">
          {mode === "signup"
            ? "Let's start organizing your celebration."
            : "Log in to your wedding workspace."}
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">

          {mode === "signup" && (
            <input
              required
              type="text"
              placeholder="Your full name"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm outline-none focus:border-[#526b5b]"
            />
          )}

          <input
            required
            type="email"
            placeholder="Email address"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm outline-none focus:border-[#526b5b]"
          />

          <input
            required
            type="password"
            minLength={8}
            placeholder="Password (minimum 8 characters)"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="w-full rounded-xl border border-[#e5e3dc] p-3 text-sm outline-none focus:border-[#526b5b]"
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#30483e] py-3 font-medium text-white transition hover:bg-[#405b4d] disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "signup"
                ? "Create Account"
                : "Log In"}
          </button>

        </form>
<div className="my-6 flex items-center gap-4">
  <div className="h-px flex-1 bg-[#e5e3dc]" />
  <span className="text-xs text-[#92958d]">OR</span>
  <div className="h-px flex-1 bg-[#e5e3dc]" />
</div>

<button
  type="button"
  onClick={handleGoogleLogin}
  disabled={loading}
  className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#e5e3dc] bg-white py-3 text-sm font-medium text-[#292b28] transition hover:bg-[#f8f7f4] disabled:opacity-50"
>
  <svg width="20" height="20" viewBox="0 0 48 48">
    <path
      fill="#4285F4"
      d="M43.61 24.46c0-1.36-.12-2.66-.35-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5.13h6.61c3.87-3.56 6.08-8.8 6.08-14.8z"
    />
    <path
      fill="#34A853"
      d="M24 44c5.51 0 10.13-1.83 13.51-4.74l-6.61-5.13c-1.83 1.23-4.17 1.96-6.9 1.96-5.33 0-9.85-3.6-11.47-8.44H5.71v5.29A20 20 0 0 0 24 44z"
    />
    <path
      fill="#FBBC05"
      d="M12.53 27.65a12 12 0 0 1 0-7.3v-5.29H5.71a20 20 0 0 0 0 17.88l6.82-5.29z"
    />
    <path
      fill="#EA4335"
      d="M24 11.91c3 0 5.69 1.03 7.81 3.05l5.85-5.85C34.12 5.81 29.51 4 24 4A20 20 0 0 0 5.71 15.06l6.82 5.29C14.15 15.51 18.67 11.91 24 11.91z"
    />
  </svg>

  Continue with Google
</button>
        {message && (
          <p className="mt-5 rounded-xl bg-[#f4f1e9] p-3 text-sm text-[#526b5b]">
            {message}
          </p>
        )}

        <div className="mt-7 text-center text-sm text-[#858981]">
          {mode === "signup" ? "Already have an account?" : "New to Vivah?"}
          <button
            onClick={() => {
              setMode(mode === "signup" ? "login" : "signup");
              setMessage("");
            }}
            className="ml-2 font-semibold text-[#30483e]"
          >
            {mode === "signup" ? "Log in" : "Create account"}
          </button>
        </div>

      </div>
    </main>
  );
}
