"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";

type InvitationStatus = {
  id: string;
  invitee_name: string;
  role: "admin" | "member" | "viewer";
  status:
    | "pending"
    | "claimed"
    | "approved"
    | "rejected"
    | "revoked"
    | "expired";
  claimed_at: string | null;
  expires_at: string;
  reviewed_at: string | null;
};

export default function SetupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [invitation, setInvitation] = useState<InvitationStatus | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    async function checkAccess() {
      setLoading(true);
      setMessage("");
      setInvitation(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!user) {
          router.replace("/login");
          return;
        }

        if (userError) throw userError;

        const { data, error } = await supabase
          .from("wedding_members")
          .select("wedding_id, role")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          router.replace("/");
          return;
        }

        const { data: invitationData, error: invitationError } =
          await supabase.rpc("get_my_wedding_invitations");

        if (invitationError) {
          throw new Error(invitationError.message);
        }

        const records = (invitationData || []) as InvitationStatus[];

        const latestInvitation =
          [...records].sort((a, b) => {
            return (
              new Date(b.claimed_at || b.expires_at).getTime() -
              new Date(a.claimed_at || a.expires_at).getTime()
            );
          })[0] || null;

        setInvitation(latestInvitation);

        switch (latestInvitation?.status) {
          case "claimed":
            setMessage(
              "Your access request has been submitted and is awaiting approval from the wedding Owner."
            );
            break;

          case "rejected":
            setMessage(
              "Your access request has been declined. Please contact the wedding Owner."
            );
            break;

          case "revoked":
            setMessage(
              "Your invitation has been cancelled. Please contact the wedding Owner for a new invitation."
            );
            break;

          case "expired":
            setMessage(
              "Your invitation has expired. Please request a new invitation from the wedding Owner."
            );
            break;

          case "approved":
            setMessage(
              "Your previous invitation was approved, but you no longer have active workspace access."
            );
            break;

          default:
            setMessage(
              "You need an approved invitation to access this wedding workspace."
            );
        }
      } catch (err) {
        setMessage(
          err instanceof Error
            ? err.message
            : "Unable to verify workspace access."
        );
      } finally {
        setLoading(false);
      }
    }

    checkAccess();
  }, [router, refreshKey]);

  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setMessage(error.message);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  const status = invitation?.status;

  const heading =
    status === "claimed"
      ? "Awaiting Approval"
      : status === "rejected"
        ? "Request Declined"
        : status === "revoked"
          ? "Invitation Cancelled"
          : status === "expired"
            ? "Invitation Expired"
            : status === "approved"
              ? "Access Unavailable"
              : "Workspace Access";

  const statusLabel =
    status === "claimed"
      ? "Awaiting Approval"
      : status === "approved"
        ? "Previously Approved"
        : status;

  const statusStyle =
    status === "claimed" || status === "pending"
      ? "bg-amber-50 text-amber-800"
      : status === "rejected" || status === "revoked"
        ? "bg-red-50 text-red-700"
        : "bg-blush-light text-muted";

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
              <p className="mt-4 text-sm text-muted">Checking your workspace access...</p>
            </div>
          ) : (
            <>
              <span aria-hidden="true" className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${statusStyle}`}>
                {status === "claimed" || status === "pending" ? (
                  <VivahIcon name="clock" />
                ) : status === "rejected" || status === "revoked" || status === "expired" ? (
                  <span className="text-2xl">!</span>
                ) : (
                  <VivahIcon name="guests" />
                )}
              </span>

              <h1 className="vivah-display text-3xl font-semibold text-primary sm:text-4xl">
                {heading}
              </h1>
              <p role="status" className="mt-3 text-sm leading-6 text-muted">
                {message}
              </p>

              {invitation && (
                <div className="mt-6 rounded-xl border border-border bg-blush-light p-4 text-left sm:p-5">
                  <p className="text-xs font-medium text-muted">Invitation Details</p>
                  <p className="vivah-display mt-2 break-words text-2xl font-semibold text-primary">
                    {invitation.invitee_name}
                  </p>

                  <dl className="mt-4 space-y-3 border-t border-border pt-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="text-muted">Requested Role</dt>
                      <dd className="font-medium capitalize text-primary">{invitation.role}</dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <dt className="text-muted">Invitation Status</dt>
                      <dd className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${statusStyle}`}>
                        {statusLabel}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}

              <button
                type="button"
                onClick={() => setRefreshKey((previous) => previous + 1)}
                className="mt-6 w-full rounded-xl bg-[#502638] px-4 py-3.5 text-sm font-medium text-white transition hover:bg-[#6a354a]"
              >
                Check Approval Status
              </button>
              <button
                onClick={signOut}
                className="mt-3 w-full rounded-xl border border-border px-4 py-3.5 text-sm font-medium text-primary transition hover:bg-blush-light"
              >
                Sign Out
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
