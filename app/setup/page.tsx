"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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
  const [invitation, setInvitation] =
  useState<InvitationStatus | null>(null);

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

        const {
  data: invitationData,
  error: invitationError,
} = await supabase.rpc("get_my_wedding_invitations");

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
            Checking your workspace access...
          </p>
        ) : (
          <>
            <h2 className="mt-8 text-xl font-semibold text-[#292b28]">
  {invitation?.status === "claimed"
    ? "Awaiting Approval"
    : invitation?.status === "rejected"
      ? "Request Declined"
      : invitation?.status === "revoked"
        ? "Invitation Cancelled"
        : invitation?.status === "expired"
          ? "Invitation Expired"
          : "Workspace Access"}
</h2>

            <p className="mt-3 text-sm leading-relaxed text-[#858981]">
              {message}
            </p>
            {invitation && (
  <div className="mt-6 rounded-xl border border-[#eae8e2] bg-[#f8f7f4] p-4 text-left">

    <p className="text-xs text-[#898d85]">
      Invitation Details
    </p>

    <p className="mt-2 font-medium text-[#292b28]">
      {invitation.invitee_name}
    </p>

    <div className="mt-3 flex items-center justify-between">
      <span className="text-sm text-[#82877f]">
        Requested Role
      </span>

      <span className="text-sm font-medium capitalize text-[#30483e]">
        {invitation.role}
      </span>
    </div>

    <div className="mt-3 flex items-center justify-between">
      <span className="text-sm text-[#82877f]">
        Status
      </span>

      <span
        className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
          invitation.status === "claimed"
            ? "bg-amber-50 text-amber-700"
            : invitation.status === "approved"
              ? "bg-green-50 text-green-700"
              : "bg-gray-100 text-gray-600"
        }`}
      >
        {invitation.status === "claimed"
          ? "Awaiting Approval"
          : invitation.status}
      </span>
    </div>

  </div>
)}

<button
  type="button"
  onClick={() =>
    setRefreshKey((previous) => previous + 1)
  }
  className="mt-6 w-full rounded-xl bg-[#30483e] py-3 font-medium text-white transition hover:bg-[#263c35]"
>
  Check Approval Status
</button>

            <button
              onClick={signOut}
              className="mt-3 w-full rounded-xl border border-[#e5e3dc] py-3 text-sm font-medium text-[#526b5b] transition hover:bg-[#f8f7f4]"
            >
              Sign Out
            </button>
          </>
        )}

      </div>
    </main>
  );
}