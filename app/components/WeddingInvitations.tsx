"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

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

  return (
    <section className="mt-8 max-w-3xl rounded-2xl border border-[#eae8e2] bg-white p-6">

      <h2 className="text-lg font-semibold">
        Invitations
      </h2>

      <p className="mt-2 text-sm text-[#82877f]">
        Invite people to your wedding workspace.
        All invitations require your approval.
      </p>

      <form
        onSubmit={createInvitation}
        className="mt-6 space-y-5"
      >
        <div>
          <label className="text-sm font-medium">
            Full Name
          </label>

          <input
            required
            type="text"
            value={name}
            disabled={creating || !!inviteLink}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter person's name"
            className="mt-2 w-full rounded-xl border border-[#e5e3dc] px-4 py-3 text-sm outline-none focus:border-[#30483e]"
          />
        </div>

        <div>
          <label className="text-sm font-medium">
            WhatsApp Number
          </label>

          <input
            required
            type="tel"
            value={phone}
            disabled={creating || !!inviteLink}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 XXXXX XXXXX"
            className="mt-2 w-full rounded-xl border border-[#e5e3dc] px-4 py-3 text-sm outline-none focus:border-[#30483e]"
          />

          <p className="mt-2 text-xs text-[#898d85]">
            Include the country code.
          </p>
        </div>

        <div>
          <label className="text-sm font-medium">
            Workspace Role
          </label>

          <select
            value={role}
            disabled={creating || !!inviteLink}
            onChange={(e) =>
              setRole(e.target.value as InvitationRole)
            }
            className="mt-2 w-full rounded-xl border border-[#e5e3dc] bg-white px-4 py-3 text-sm outline-none focus:border-[#30483e]"
          >
            <option value="admin">Admin</option>
            <option value="member">Member</option>
            <option value="viewer">Viewer</option>
          </select>

          <p className="mt-2 text-xs leading-5 text-[#898d85]">
            {role === "admin"
              ? "Manage wedding operations, vendors and expenses."
              : role === "member"
                ? "View wedding plans and update assigned task statuses."
                : "Read-only access to wedding plans."}
          </p>
        </div>

        {!inviteLink && (
          <button
            type="submit"
            disabled={creating || processingId !== null}
            className="rounded-xl bg-[#30483e] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#263c35] disabled:opacity-50"
          >
            {creating
              ? "Creating Invitation..."
              : "+ Create Invitation"}
          </button>
        )}
      </form>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {inviteLink && (
        <div className="mt-6 rounded-2xl border border-[#dce5da] bg-[#f1f5ef] p-5">

          <h3 className="font-semibold text-[#30483e]">
            Invitation Link Ready
          </h3>

          <p className="mt-2 text-sm text-[#526b5b]">
            Valid for 7 days. Copy or share this link
            before leaving the page.
          </p>

          <input
            readOnly
            value={inviteLink}
            onFocus={(e) => e.target.select()}
            className="mt-4 w-full rounded-xl border border-[#dce5da] bg-white px-3 py-3 text-xs"
          />

          <div className="mt-4 flex flex-wrap gap-3">

            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-[#30483e] px-4 py-3 text-sm font-medium text-white"
            >
              Share on WhatsApp
            </a>

            <button
              type="button"
              onClick={copyInvitation}
              className="rounded-xl border border-[#30483e] px-4 py-3 text-sm font-medium text-[#30483e]"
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
            className="mt-5 text-sm font-medium text-[#30483e] underline"
          >
            Create Another Invitation
          </button>

        </div>
      )}
<div className="mt-8 border-t border-[#eae8e2] pt-6">

  <div className="flex items-center justify-between gap-3">
    <h3 className="font-semibold text-[#292b28]">
      Invitation History
    </h3>

    <button
      type="button"
      onClick={loadInvitations}
      disabled={historyLoading}
      className="text-sm font-medium text-[#30483e] disabled:opacity-50"
    >
      Refresh
    </button>
  </div>

{actionError && (
  <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-600">
    {actionError}
  </p>
)}
  {historyLoading ? (
    <p className="mt-5 text-sm text-[#82877f]">
      Loading invitations...
    </p>
  ) : historyError ? (
    <p className="mt-5 text-sm text-red-600">
      {historyError}
    </p>
  ) : invitations.length === 0 ? (
    <div className="mt-5 rounded-xl border border-dashed border-[#e5e3dc] p-6 text-center">
      <p className="text-sm text-[#82877f]">
        No invitations created yet.
      </p>
    </div>
  ) : (
    <div className="mt-5 space-y-3">
      {invitations.map((invitation) => (
        <div
          key={invitation.id}
          className="rounded-xl border border-[#eae8e2] p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium text-[#292b28]">
                {invitation.invitee_name}
              </p>

              <p className="mt-1 text-sm text-[#82877f]">
                {invitation.phone}
              </p>

              <p className="mt-1 text-xs capitalize text-[#898d85]">
                {invitation.role}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                invitation.status === "approved"
                  ? "bg-green-50 text-green-700"
                  : invitation.status === "claimed"
                    ? "bg-blue-50 text-blue-700"
                    : invitation.status === "pending"
                      ? "bg-amber-50 text-amber-700"
                      : invitation.status === "expired"
                        ? "bg-gray-100 text-gray-600"
                        : "bg-red-50 text-red-600"
              }`}
            >
              {invitation.status}
            </span>
          </div>

          <div className="mt-4 grid gap-3 text-xs text-[#898d85] sm:grid-cols-2">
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
            <div className="mt-4 rounded-lg bg-[#f8f7f4] p-3">
              <p className="text-xs font-medium text-[#526b5b]">
                Claimed by
              </p>

              <p className="mt-1 break-words text-sm font-medium">
                {invitation.claimant_name ||
                  "Name not provided"}
              </p>

              <p className="mt-1 break-all text-xs text-[#82877f]">
                {invitation.claimant_email ||
                  "Email not available"}
              </p>
            </div>
          )}
          {(invitation.status === "pending" ||
  invitation.status === "claimed") && (
  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#eae8e2] pt-4">

    {invitation.status === "pending" && (
  <button
    type="button"
    disabled={processingId !== null || creating}
    onClick={() => regenerateInvitation(invitation)}
    className="rounded-lg bg-[#30483e] px-4 py-2 text-sm font-medium text-white hover:bg-[#263c35] disabled:opacity-50"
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
          className="rounded-lg bg-[#30483e] px-4 py-2 text-sm font-medium text-white hover:bg-[#263c35] disabled:opacity-50"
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
      className="rounded-lg border border-[#e5e3dc] px-4 py-2 text-sm font-medium text-[#82877f] hover:bg-[#f8f7f4] disabled:opacity-50"
    >
      Revoke
    </button>

    {processingId === invitation.id && (
      <span className="self-center text-xs text-[#82877f]">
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
    </section>
  );
}