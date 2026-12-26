"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import VivahSidebar, { canAccessWorkspacePath } from "./VivahSidebar";
import WeddingArt from "./ui/WeddingArt";
import { WeddingAccessProvider, useWeddingAccess } from "@/lib/useWeddingAccess";
import { hasPendingInvitation, readOAuthError } from "@/lib/authRecovery";

const publicRoutes = ["/login", "/invite", "/setup", "/auth"];

function LoadingWorkspace({ message = "Checking your wedding workspace..." }: { message?: string }) {
  return (
    <main role="status" className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-5 text-muted">
      <WeddingArt variant="lotus" className="h-16 w-20 animate-pulse text-secondary" />
      <p className="text-center text-sm">{message}</p>
    </main>
  );
}

function ProtectedWorkspace({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, wedding, role, userId, error, retry } = useWeddingAccess();

  useEffect(() => {
    if (status === "signed-out") {
      router.replace("/login");
    } else if (status === "no-membership") {
      router.replace(hasPendingInvitation() ? "/invite" : "/setup");
    }
  }, [status, router]);

  if (status === "checking") return <LoadingWorkspace />;
  if (status === "signed-out" || status === "no-membership") {
    return <LoadingWorkspace message="Redirecting..." />;
  }
  if (status !== "ready" || !wedding || !role) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background p-5">
        <div className="vivah-card w-full max-w-md p-6 text-center sm:p-8">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-14 w-16 text-secondary" />
          <h1 className="vivah-display text-3xl font-semibold text-primary">
            {status === "offline" ? "You're offline" : "Connection interrupted"}
          </h1>
          <p role="alert" className="mt-3 text-sm leading-relaxed text-muted">{error || "We couldn't verify your access. Please try again."}</p>
          <button type="button" onClick={retry} className="mt-6 w-full rounded-xl bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-soft">Try Again</button>
          <Link href="/login" className="mt-4 inline-block text-sm font-medium text-secondary hover:underline">Return to Login</Link>
        </div>
      </main>
    );
  }

  return (
    <div key={`${userId}:${wedding.id}:${role}`}>
      <VivahSidebar />
      <div className="min-h-screen min-w-0 md:ml-64">
        {canAccessWorkspacePath(pathname, role) ? children : (
          <main className="flex min-h-[75dvh] items-center justify-center bg-background p-5">
            <div className="vivah-card w-full max-w-md p-7 text-center">
              <WeddingArt variant="lotus" className="mx-auto mb-4 h-14 w-16 text-secondary" />
              <h1 className="vivah-display text-3xl font-semibold text-primary">Access Restricted</h1>
              <p className="mt-3 text-sm leading-relaxed text-muted">Your current workspace role does not have access to this section.</p>
              <Link href="/" className="mt-6 inline-block rounded-xl bg-primary px-5 py-3 text-sm font-medium text-white hover:bg-primary-soft">Back to Dashboard</Link>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

// OAuth errors may land on the Site URL instead of /auth/callback.
// Forward only the non-secret, validated error code, before mounting the protected shell.
function WorkspaceEntry({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const code = window.location.pathname === "/" ? readOAuthError() : null;
    if (code) {
      router.replace(`/auth/callback?error_code=${encodeURIComponent(code)}`);
      return;
    }
    setChecked(true);
  }, [router]);

  if (!checked) return <LoadingWorkspace />;
  return (
    <WeddingAccessProvider>
      <ProtectedWorkspace>{children}</ProtectedWorkspace>
    </WeddingAccessProvider>
  );
}

export default function VivahLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hideSidebar = publicRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  if (hideSidebar) return <div className="min-h-screen">{children}</div>;
  return <WorkspaceEntry>{children}</WorkspaceEntry>;
}
