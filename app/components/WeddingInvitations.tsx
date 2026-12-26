"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import WeddingArt from "./ui/WeddingArt";

type InvitationRole = "admin" | "member" | "viewer";
type Invitation = {
  id: string;
  invitee_name: string;
  phone: string;
  role: InvitationRole;
  status:
    | "pending"
    | "claimed"
    | "approved"
    | "rejected"
    | "revoked"
    | "expired";
  claimed_by: string | null;
  claimant_email: string | null;
  claimant_name: string | null;
  created_at: string;
  expires_at: string;
  claimed_at: string | null;
  reviewed_at: string | null;
};

type Props = {
  weddingId: string;
  onMemberApproved?: () => void;
};

export default function WeddingInvitations({
  weddingId,
  onMemberApproved,
}: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [role, setRole] =
    useState<InvitationRole>("member");

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [whatsappLink, setWhatsappLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [historyStatus, setHistoryStatus] = useState<"all" | Invitation["status"]>("all");
const [historyLoading, setHistoryLoading] = useState(true);
const [historyError, setHistoryError] = useState("");
const [processingId, setProcessingId] =
  useState<string | null>(null);

const [actionError, setActionError] = useState("");

async function loadInvitations() {
  setHistoryLoading(true);
  setHistoryError("");

  try {
    const { data, error } = await supabase.rpc(
      "list_wedding_invitations",
      {
        p_wedding_id: weddingId,
      }
    );

    if (error) throw error;

    setInvitations(data || []);
  } catch (err) {
    setHistoryError(
      err instanceof Error
        ? err.message
        : "Could not load invitation history."
    );
  } finally {
    setHistoryLoading(false);
  }
}

useEffect(() => {
  loadInvitations();
}, [weddingId]);  
async function createInvitation(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (inviteLink || creating || processingId) return;

    setError("");
    setCopied(false);

    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[\s-]/g, "");

    if (!cleanName) {
      setError("Please enter the person's name.");
      return;
    }

    if (!/^\+[1-9]\d{7,14}$/.test(cleanPhone)) {
      setError(
        "Enter a valid phone number with country code."
      );
      return;
    }

    setCreating(true);

    try {
      const { data: token, error } = await supabase.rpc(
        "create_wedding_invitation",
        {
          p_wedding_id: weddingId,
          p_invitee_name: cleanName,
          p_phone: cleanPhone,
          p_role: role,
        }
      );

      if (error) throw error;

      if (
        typeof token !== "string" ||
        !/^[0-9a-f]{64}$/.test(token)
      ) {
        throw new Error("Invalid invitation response.");
      }

      const link =
        `${window.location.origin}/invite#token=${token}`;

      const message =
        `Hi ${cleanName}!\n\n` +
        `You have been invited to join our wedding ` +
        `workspace on Vivah.\n\n` +
        `Open the link below and sign in to request access:\n` +
        `${link}\n\n` +
        `This invitation is valid for 7 days. ` +
        `Your access will be activated after approval.`;

      const whatsapp =
        `https://wa.me/${cleanPhone.slice(1)}` +
        `?text=${encodeURIComponent(message)}`;

      setInviteLink(link);
      setWhatsappLink(whatsapp);
      await loadInvitations();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not create invitation."
      );
    } finally {
      setCreating(false);
    }
  }

  async function reviewInvitation(
  invitation: Invitation,
  approve: boolean
) {
  if (processingId || creating) return;
  if (invitation.status !== "claimed") return;

  const confirmed = window.confirm(
    approve
      ? `Have you verified the identity of ${invitation.claimant_email || "this account"} through WhatsApp? Approving will grant ${invitation.role} access to your wedding workspace.`
      : `Reject the invitation claimed for ${invitation.invitee_name}?`
  );

  if (!confirmed) return;

  setProcessingId(invitation.id);
  setActionError("");

  try {
    const { error } = await supabase.rpc(
      "review_wedding_invitation",
      {
        p_invitation_id: invitation.id,
        p_approve: approve,
      }
    );

    if (error) throw error;

if (approve) {
  onMemberApproved?.();
}

await loadInvitations();
  } catch (err) {
    setActionError(
      err instanceof Error
        ? err.message
        : typeof err === "object" &&
            err !== null &&
            "message" in err
          ? String(err.message)
          : "Could not review invitation."
    );
  } finally {
    setProcessingId(null);
  }
}
async function revokeInvitation(
  invitation: Invitation
) {
  if (processingId || creating) return;

  if (
    invitation.status !== "pending" &&
    invitation.status !== "claimed"
  ) {
    return;
  }

  const confirmed = window.confirm(
    `Revoke the invitation for ${invitation.invitee_name}? This invitation will no longer be usable.`
  );

  if (!confirmed) return;

  setProcessingId(invitation.id);
  setActionError("");

  try {
    const { error } = await supabase.rpc(
      "revoke_wedding_invitation",
      {
        p_invitation_id: invitation.id,
      }
    );

    if (error) throw error;

    await loadInvitations();
  } catch (err) {
    setActionError(
      err instanceof Error
        ? err.message
        : typeof err === "object" &&
            err !== null &&
            "message" in err
          ? String(err.message)
          : "Could not revoke invitation."
    );
  } finally {
    setProcessingId(null);
  }
}

async function regenerateInvitation(
  invitation: Invitation
) {
  if (processingId || creating) return;
  if (invitation.status !== "pending") return;

  const confirmed = window.confirm(
    `Generate a new invitation link for ${invitation.invitee_name}?\n\n` +
    `The previous link will stop working, and the new link will be valid for 7 days.` +
    (inviteLink
      ? "\n\nThe link currently displayed in the sharing panel will also be replaced."
      : "")
  );

  if (!confirmed) return;

  setProcessingId(invitation.id);
  setActionError("");
  setError("");

  try {
    const { data: token, error } = await supabase.rpc(
      "regenerate_wedding_invitation",
      {
        p_invitation_id: invitation.id,
      }
    );

    if (error) throw new Error(error.message);

    if (
      typeof token !== "string" ||
      !/^[0-9a-f]{64}$/.test(token)
    ) {
      throw new Error("Invalid invitation response.");
    }

    const link =
      `${window.location.origin}/invite#token=${token}`;

    const message =
      `Hi ${invitation.invitee_name}!\n\n` +
      `You have been invited to join our wedding ` +
      `workspace on Vivah.\n\n` +
      `Open the new link below and sign in to request access:\n` +
      `${link}\n\n` +
      `This invitation is valid for 7 days. ` +
      `Your access will be activated after approval.`;

    const whatsapp =
      `https://wa.me/${invitation.phone.slice(1)}` +
      `?text=${encodeURIComponent(message)}`;

    setName(invitation.invitee_name);
    setPhone(invitation.phone);
    setRole(invitation.role);
    setInviteLink(link);
    setWhatsappLink(whatsapp);
    setCopied(false);

    await loadInvitations();

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  } catch (err) {
    setActionError(
      err instanceof Error
        ? err.message
        : "Could not regenerate invitation."
    );
  } finally {
    setProcessingId(null);
  }
}

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
    } catch {
      setError("Unable to copy. Please copy the link manually.");
    }
  }

  function resetForm() {
    setName("");
    setPhone("+91");
    setRole("member");
    setInviteLink("");
    setWhatsappLink("");
    setCopied(false);
    setError("");
  }

  const visibleInvitations = historyStatus === "all"
    ? invitations
    : invitations.filter((invitation) => invitation.status === historyStatus);

  return (
    <section className="vivah-card min-w-0 overflow-hidden">

      <div className="relative overflow-hidden border-b border-border bg-linear-to-br from-[#f4e1e7] to-[#fbf4ef] p-4 sm:p-6">
        <WeddingArt variant="botanical" className="pointer-events-none absolute -bottom-6 -right-3 h-36 w-36 text-secondary opacity-[0.10]" />
        <div className="relative">
          <h2 className="vivah-display text-2xl font-semibold text-primary">Invitations</h2>
          <p className="mt-1 text-sm text-muted">Invite people to your wedding workspace. All invitations require your approval.</p>
        </div>
      </div>
      <div className="p-4 sm:p-6">

      <form
        onSubmit={createInvitation}
        className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        <div>
          <label htmlFor="invitation-name" className="text-sm font-medium text-primary">
            Full Name
          </label>

          <input
            required
            type="text"
            id="invitation-name"
            value={name}
            disabled={creating || !!inviteLink}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter person's name"
            className="vivah-input mt-2 w-full min-w-0 disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="invitation-phone" className="text-sm font-medium text-primary">
            WhatsApp Number
          </label>

          <input
            required
            type="tel"
            id="invitation-phone"
            value={phone}
            disabled={creating || !!inviteLink}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 XXXXX XXXXX"
            className="vivah-input mt-2 w-full min-w-0 disabled:opacity-60"
          />

          <p className="mt-2 text-xs text-muted">
            Include the country code.
          </p>
        </div>

        <div>
          <label htmlFor="invitation-role" className="text-sm font-medium text-primary">
            Workspace Role
          </label>

          <select
            id="invitation-role"
            value={role}
            disabled={creating || !!inviteLink}
            onChange={(e) =>
              setRole(e.target.value as InvitationRole)
            }
            className="vivah-input mt-2 w-full min-w-0 disabled:opacity-60"
          >
            <option value="admin">Admin</option>
            <option value="member">Member</option>
            <option value="viewer">Viewer</option>
          </select>

          <p className="mt-2 text-xs leading-5 text-muted">
            {role === "admin"
              ? "Manage wedding operations, vendors and expenses."
              : role === "member"
                ? "View wedding plans and update assigned task statuses."
                : "Read-only access to wedding plans."}
          </p>
        </div>

        {!inviteLink && (
          <div className="md:col-span-2 xl:col-span-3">
          <button
            type="submit"
            disabled={creating || processingId !== null}
            className="w-full rounded-xl bg-[#502638] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:opacity-50 sm:w-auto"
          >
            {creating
              ? "Creating Invitation..."
              : "+ Create Invitation"}
          </button>
          </div>
        )}
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {inviteLink && (
        <div className="mt-6 rounded-xl border border-border bg-blush-light p-4 sm:p-5">

          <h3 className="vivah-display text-xl font-semibold text-primary">
            Invitation Link Ready
          </h3>

          <p className="mt-2 text-sm text-primary">
            Valid for 7 days. Copy or share this link
            before leaving the page.
          </p>

          <input
            aria-label="Invitation link"
            readOnly
            value={inviteLink}
            onFocus={(e) => e.target.select()}
            className="vivah-input mt-4 w-full min-w-0 text-xs"
          />

          <div className="mt-4 flex flex-wrap gap-3">

            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-[#e4f2e9] px-4 py-3 text-sm font-medium text-[#226547] transition hover:bg-[#d4ebdc]"
            >
              Share on WhatsApp ↗
            </a>

            <button
              type="button"
              onClick={copyInvitation}
              className="rounded-xl border border-secondary px-4 py-3 text-sm font-medium text-primary"
            >
              {copied ? "Copied!" : "Copy Link"}
            </button>

          </div>

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Have you saved or shared this link? " +
                  "The current link cannot be retrieved later, but you can regenerate it while the invitation is active and pending."
                )
              ) {
                resetForm();
              }
            }}
            className="mt-5 text-sm font-medium text-primary underline"
          >
            Create Another Invitation
          </button>

        </div>
      )}
<div className="mt-8 border-t border-border pt-6">

  <div className="flex items-center justify-between gap-3">
    <h3 className="vivah-display text-2xl font-semibold text-primary">
      Invitation History
    </h3>

    <button
      type="button"
      onClick={loadInvitations}
      disabled={historyLoading}
      className="text-sm font-medium text-primary disabled:opacity-50"
    >
      Refresh
    </button>
  </div>

  <div className="mt-4 flex flex-wrap items-center gap-3">
    <select
      aria-label="Filter invitation history by status"
      value={historyStatus}
      onChange={(e) => setHistoryStatus(e.target.value as "all" | Invitation["status"])}
      className="vivah-input w-full min-w-0 sm:!w-auto"
    >
      <option value="all">All statuses</option>
      <option value="claimed">Awaiting approval</option>
      <option value="pending">Pending</option>
      <option value="approved">Approved</option>
      <option value="rejected">Rejected</option>
      <option value="revoked">Revoked</option>
      <option value="expired">Expired</option>
    </select>
    {!historyLoading && !historyError && (
      <p className="text-xs text-muted">{visibleInvitations.length} of {invitations.length} invitations</p>
    )}
  </div>

{actionError && (
  <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
    {actionError}
  </p>
)}
  {historyLoading ? (
    <p className="mt-5 text-sm text-muted">
      Loading invitations...
    </p>
  ) : historyError ? (
    <p className="mt-5 text-sm text-red-600">
      {historyError}
    </p>
  ) : visibleInvitations.length === 0 ? (
    <div className="mt-5 rounded-xl border border-dashed border-border p-6 text-center">
      <p className="text-sm text-muted">
        {invitations.length === 0 ? "No invitations created yet." : "No invitations match this status."}
      </p>
    </div>
  ) : (
    <div className="mt-5 grid items-start gap-4 xl:grid-cols-2">
      {visibleInvitations.map((invitation) => (
        <div
          key={invitation.id}
          className="min-w-0 rounded-xl border border-border bg-white p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words text-base font-semibold text-primary">
                {invitation.invitee_name}
              </p>

              <p className="mt-1 text-sm text-muted">
                {invitation.phone}
              </p>

              <p className="mt-2 inline-flex rounded-full bg-blush-light px-2.5 py-1 text-xs font-medium capitalize text-primary">
                {invitation.role}
              </p>
            </div>

            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium capitalize ${
                invitation.status === "approved"
                  ? "bg-green-50 text-green-700"
                  : invitation.status === "claimed"
                    ? "bg-[#f4e5ec] text-[#81425f]"
                    : invitation.status === "pending"
                      ? "bg-amber-50 text-amber-800"
                      : invitation.status === "expired"
                        ? "bg-gray-100 text-gray-600"
                        : "bg-red-50 text-red-600"
              }`}
            >
              {invitation.status}
            </span>
          </div>

          <div className="mt-4 grid gap-2 text-xs text-muted sm:grid-cols-2">
            <p>
              Created:{" "}
              {new Date(
                invitation.created_at
              ).toLocaleString("en-IN")}
            </p>

            <p>
              Expires:{" "}
              {new Date(
                invitation.expires_at
              ).toLocaleString("en-IN")}
            </p>
          </div>

          {invitation.claimed_by && (
            <div className="mt-4 rounded-lg bg-blush-light p-3">
              <p className="text-xs font-medium text-primary">
                Claimed by
              </p>

              <p className="mt-1 break-words text-sm font-medium">
                {invitation.claimant_name ||
                  "Name not provided"}
              </p>

              <p className="mt-1 break-all text-xs text-muted">
                {invitation.claimant_email ||
                  "Email not available"}
              </p>
            </div>
          )}
          {(invitation.status === "pending" ||
  invitation.status === "claimed") && (
  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">

    {invitation.status === "pending" && (
  <button
    type="button"
    disabled={processingId !== null || creating}
    onClick={() => regenerateInvitation(invitation)}
    className="rounded-lg bg-[#502638] px-4 py-2 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50"
  >
    Regenerate Link
  </button>
)}
    {invitation.status === "claimed" && (
      <>
        <button
          type="button"
          disabled={processingId !== null || creating}
          onClick={() => reviewInvitation(invitation, true)}
          className="rounded-lg bg-[#502638] px-4 py-2 text-sm font-medium text-white hover:bg-[#6a354a] disabled:opacity-50"
        >
          Approve
        </button>

        <button
          type="button"
          disabled={processingId !== null || creating}
          onClick={() => reviewInvitation(invitation, false)}
          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          Reject
        </button>
      </>
    )}

    <button
      type="button"
      disabled={processingId !== null || creating}
      onClick={() => revokeInvitation(invitation)}
      className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted hover:bg-blush-light disabled:opacity-50"
    >
      Revoke
    </button>

    {processingId === invitation.id && (
      <span className="self-center text-xs text-muted">
        Processing...
      </span>
    )}

  </div>
)}
        </div>
      ))}
    </div>
  )}

</div>
      </div>
    </section>
  );
}