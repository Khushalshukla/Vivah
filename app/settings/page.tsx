"use client";

import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";
import WeddingInvitations from "@/app/components/WeddingInvitations";
import Link from "next/link";
import { useEffect, useState } from "react";

type ManageableRole = "admin" | "member" | "viewer";
export default function SettingsPage() {
  const {
    wedding,
    role,
    loading: accessLoading,
    error: accessError,
  } = useWeddingAccess();
  const [weddingName, setWeddingName] = useState("");
const [coupleNames, setCoupleNames] = useState("");
const [weddingDate, setWeddingDate] = useState("");
const [city, setCity] = useState("");
const [saving, setSaving] = useState(false);
const [message, setMessage] = useState("");
const [members, setMembers] = useState<
  {
    user_id: string;
    full_name: string;
    role: string;
    joined_at: string;
  }[]
>([]);

const [membersLoading, setMembersLoading] = useState(true);
const [membersError, setMembersError] = useState("");
const [membersRefreshKey, setMembersRefreshKey] = useState(0);
const [processingMemberId, setProcessingMemberId] =
  useState<string | null>(null);

const [memberActionError, setMemberActionError] =
  useState("");

const [memberActionMessage, setMemberActionMessage] =
  useState("");
const [accountName, setAccountName] = useState("");
const [accountEmail, setAccountEmail] = useState("");
const [accountPhone, setAccountPhone] = useState("");
const [accountLoading, setAccountLoading] = useState(true);
const [accountError, setAccountError] = useState("");

useEffect(() => {
  if (wedding) {
    setWeddingName(wedding.name || "");
    setCoupleNames(wedding.couple_names || "");
    setWeddingDate(wedding.wedding_date || "");
    setCity(wedding.city || "");
  }
}, [wedding]);
useEffect(() => {
  async function loadMembers() {
    if (!wedding || role !== "owner") {
      setMembersLoading(false);
      return;
    }

    setMembersLoading(true);
    setMembersError("");

    try {
      const { data, error } = await supabase.rpc(
        "get_wedding_members",
        {
          target_wedding_id: wedding.id,
        }
      );

      if (error) throw error;

      setMembers(data || []);
    } catch (err) {
      setMembersError(
        err instanceof Error
          ? err.message
          : "Could not load workspace members."
      );
    } finally {
      setMembersLoading(false);
    }
  }

  loadMembers();
}, [wedding, role, membersRefreshKey]);
useEffect(() => {
  async function loadAccount() {
    setAccountLoading(true);
    setAccountError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error("Please log in to view your account.");
      }

      setAccountEmail(user.email || "");

      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle();

      if (error) throw error;

      setAccountName(data?.full_name || "");
      setAccountPhone(data?.phone || "");
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : "Could not load account information."
      );
    } finally {
      setAccountLoading(false);
    }
  }

  loadAccount();
}, []);
async function handleSave() {
  if (!wedding || role !== "owner") return;

  setSaving(true);
  setMessage("");

  try {
    const { error } = await supabase
      .from("weddings")
      .update({
        name: weddingName.trim(),
        couple_names: coupleNames.trim(),
        wedding_date: weddingDate || null,
        city: city.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", wedding.id);

    if (error) throw error;

    setMessage("Wedding details updated successfully.");
  } catch (err) {
    setMessage(
      err instanceof Error
        ? err.message
        : "Could not save wedding details."
    );
  } finally {
    setSaving(false);
  }
}

async function handleRoleChange(
  userId: string,
  newRole: ManageableRole
) {
  if (!wedding || role !== "owner" || processingMemberId) {
    return;
  }

  const member = members.find((m) => m.user_id === userId);

  if (!member || member.role === "owner") return;
  if (member.role === newRole) return;

  const confirmed = window.confirm(
    `Change ${member.full_name}'s role from ${member.role} to ${newRole}?`
  );

  if (!confirmed) return;

  setProcessingMemberId(userId);
  setMemberActionError("");
  setMemberActionMessage("");

  try {
    const { data, error } = await supabase
      .from("wedding_members")
      .update({ role: newRole })
      .eq("wedding_id", wedding.id)
      .eq("user_id", userId)
      .neq("role", "owner")
      .select("user_id, role")
      .single();

    if (error) throw new Error(error.message);

    if (!data) {
      throw new Error("Role change could not be completed.");
    }

    setMemberActionMessage(
      `${member.full_name}'s role has been updated to ${newRole}.`
    );

    setMembersRefreshKey((previous) => previous + 1);
  } catch (err) {
    setMemberActionError(
      err instanceof Error
        ? err.message
        : "Could not update member role."
    );
  } finally {
    setProcessingMemberId(null);
  }
}

async function handleRemoveMember(userId: string) {
  if (!wedding || role !== "owner" || processingMemberId) {
    return;
  }

  const member = members.find((m) => m.user_id === userId);

  if (!member || member.role === "owner") return;

  const confirmed = window.confirm(
    `Remove ${member.full_name} from this wedding workspace? They will lose access and will need a new invitation to rejoin.`
  );

  if (!confirmed) return;

  setProcessingMemberId(userId);
  setMemberActionError("");
  setMemberActionMessage("");

  try {
    const { data, error } = await supabase
      .from("wedding_members")
      .delete()
      .eq("wedding_id", wedding.id)
      .eq("user_id", userId)
      .neq("role", "owner")
      .select("user_id")
      .single();

    if (error) throw new Error(error.message);

    if (!data) {
      throw new Error("Member removal could not be completed.");
    }

    setMemberActionMessage(
      `${member.full_name} has been removed from the workspace.`
    );

    setMembersRefreshKey((previous) => previous + 1);
  } catch (err) {
    setMemberActionError(
      err instanceof Error
        ? err.message
        : "Could not remove workspace member."
    );
  } finally {
    setProcessingMemberId(null);
  }
}

async function handleSignOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    setAccountError(error.message);
    return;
  }

  window.location.href = "/login";
}
  if (accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4]">
        Loading settings...
      </main>
    );
  }

  if (accessError || !wedding) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-semibold">Workspace Unavailable</h2>
          <p className="mt-3 text-sm text-[#82877f]">
            {accessError || "Wedding workspace not found."}
          </p>
          <Link href="/" className="mt-6 inline-block text-sm text-[#30483e]">
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  if (role !== "owner") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f7f4] p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-semibold">Access Restricted</h2>
          <p className="mt-3 text-sm text-[#82877f]">
            Only the wedding Owner can access Settings.
          </p>
          <Link href="/" className="mt-6 inline-block text-sm text-[#30483e]">
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f8f7f4] p-6 text-[#292b28] md:p-10">
      <header className="mb-8">
        <Link href="/" className="text-sm text-[#829184]">
          ← Back to Dashboard
        </Link>
        <h1 className="mt-4 text-3xl font-semibold">Settings</h1>
        <p className="mt-2 text-sm text-[#82877f]">
          Manage your wedding workspace and preferences.
        </p>
      </header>

      <section className="max-w-3xl rounded-2xl border border-[#eae8e2] bg-white p-6">
        <h2 className="text-lg font-semibold">Wedding Details</h2>
        <p className="mt-2 text-sm text-[#82877f]">
          Your current wedding information.
        </p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
  <div>
    <label className="text-sm font-medium">Wedding Name</label>
    <input
      type="text"
      value={weddingName}
      onChange={(e) => setWeddingName(e.target.value)}
      className="mt-2 w-full rounded-xl border border-[#e5e3dc] px-4 py-3 text-sm outline-none focus:border-[#30483e]"
    />
  </div>

  <div>
    <label className="text-sm font-medium">Couple Names</label>
    <input
      type="text"
      value={coupleNames}
      onChange={(e) => setCoupleNames(e.target.value)}
      className="mt-2 w-full rounded-xl border border-[#e5e3dc] px-4 py-3 text-sm outline-none focus:border-[#30483e]"
    />
  </div>

  <div>
    <label className="text-sm font-medium">Wedding Date</label>
    <input
      type="date"
      value={weddingDate}
      onChange={(e) => setWeddingDate(e.target.value)}
      className="mt-2 w-full rounded-xl border border-[#e5e3dc] px-4 py-3 text-sm outline-none focus:border-[#30483e]"
    />
  </div>

  <div>
    <label className="text-sm font-medium">City</label>
    <input
      type="text"
      value={city}
      onChange={(e) => setCity(e.target.value)}
      className="mt-2 w-full rounded-xl border border-[#e5e3dc] px-4 py-3 text-sm outline-none focus:border-[#30483e]"
    />
  </div>
</div>
<div className="mt-8 border-t border-[#eae8e2] pt-5">
  <button
    onClick={handleSave}
    disabled={saving}
    className="rounded-xl bg-[#30483e] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#263c35] disabled:cursor-not-allowed disabled:opacity-60"
  >
    {saving ? "Saving..." : "Save Changes"}
  </button>

  {message && (
    <p className="mt-3 text-sm text-[#30483e]">
      {message}
    </p>
  )}
</div>
      </section>
      <section className="mt-8 max-w-3xl rounded-2xl border border-[#eae8e2] bg-white p-6">
  <div className="flex items-center justify-between">
    <div>
      <h2 className="text-lg font-semibold">Workspace Members</h2>
      <p className="mt-2 text-sm text-[#82877f]">
        People who have access to your wedding workspace.
      </p>
    </div>

    <span className="rounded-full bg-[#f1f3ef] px-3 py-1 text-xs font-medium text-[#30483e]">
      {members.length} {members.length === 1 ? "Member" : "Members"}
    </span>
  </div>

  {memberActionError && (
  <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
    {memberActionError}
  </div>
)}

{memberActionMessage && (
  <div className="mt-4 rounded-xl border border-[#e0e8df] bg-[#f1f5f0] p-3 text-sm text-[#30483e]">
    {memberActionMessage}
  </div>
)}
  {membersLoading ? (
    <p className="mt-6 text-sm text-[#82877f]">
      Loading members...
    </p>
  ) : membersError ? (
    <p className="mt-6 text-sm text-red-600">
      {membersError}
    </p>
  ) : members.length === 0 ? (
    <p className="mt-6 text-sm text-[#82877f]">
      No workspace members found.
    </p>
  ) : (
    <div className="mt-6 divide-y divide-[#eeece6]">
      {members.map((member) => (
        <div
          key={member.user_id}
          className="flex items-center justify-between gap-4 py-4"
        >
          <div>
            <p className="font-medium text-[#292b28]">
              {member.full_name}
            </p>
            <p className="mt-1 text-xs text-[#898d85]">
              Joined {new Date(member.joined_at).toLocaleDateString()}
            </p>
          </div>

          
{member.role === "owner" ? (
  <span className="rounded-full bg-[#f4f1e9] px-3 py-1 text-xs font-medium text-[#30483e]">
    Owner
  </span>
) : (
  <div className="flex flex-wrap items-center justify-end gap-2">
    <select
      aria-label={`Role for ${member.full_name}`}
      value={member.role}
      disabled={processingMemberId !== null}
      onChange={(e) =>
        handleRoleChange(
          member.user_id,
          e.target.value as ManageableRole
        )
      }
      className="rounded-lg border border-[#e5e3dc] bg-white px-3 py-2 text-sm text-[#30483e] outline-none focus:border-[#30483e] disabled:opacity-50"
    >
      <option value="admin">Admin</option>
      <option value="member">Member</option>
      <option value="viewer">Viewer</option>
    </select>

    <button
      type="button"
      onClick={() => handleRemoveMember(member.user_id)}
      disabled={processingMemberId !== null}
      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
    >
      {processingMemberId === member.user_id
        ? "Processing..."
        : "Remove"}
    </button>
  </div>
)}

        </div>
      ))}
    </div>
  )}
</section>
<WeddingInvitations
  weddingId={wedding.id}
  onMemberApproved={() =>
    setMembersRefreshKey((previous) => previous + 1)
  }
/>
<section className="mt-8 max-w-3xl rounded-2xl border border-[#eae8e2] bg-white p-6">
  <h2 className="text-lg font-semibold">Account</h2>
  <p className="mt-2 text-sm text-[#82877f]">
    Your Vivah account information.
  </p>

  {accountLoading ? (
    <p className="mt-6 text-sm text-[#82877f]">
      Loading account information...
    </p>
  ) : accountError ? (
    <p className="mt-6 text-sm text-red-600">
      {accountError}
    </p>
  ) : (
    <div className="mt-6 grid gap-5 sm:grid-cols-2">
      <div>
        <p className="text-xs text-[#898d85]">Full Name</p>
        <p className="mt-1 font-medium">{accountName || "Not provided"}</p>
      </div>

      <div>
        <p className="text-xs text-[#898d85]">Email Address</p>
        <p className="mt-1 font-medium">{accountEmail || "Not available"}</p>
      </div>

      <div>
        <p className="text-xs text-[#898d85]">Phone Number</p>
        <p className="mt-1 font-medium">{accountPhone || "Not provided"}</p>
      </div>

      <div>
        <p className="text-xs text-[#898d85]">Workspace Role</p>
        <p className="mt-1 font-medium capitalize">{role}</p>
      </div>
    </div>
    )}

  <div className="mt-8 border-t border-[#eae8e2] pt-5">
    <button
      onClick={handleSignOut}
      className="rounded-xl border border-red-200 px-6 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
    >
      Sign Out
    </button>
  </div>
</section>
    </main>
  );
}