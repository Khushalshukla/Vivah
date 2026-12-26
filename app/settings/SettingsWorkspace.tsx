"use client";

import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";
import WeddingInvitations from "@/app/components/WeddingInvitations";
import Link from "next/link";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";
import { useEffect, useState } from "react";

type ManageableRole = "admin" | "member" | "viewer";
type SettingsSection = "home" | "wedding" | "account" | "members" | "invitations";

const settingsSections = [
  { id: "wedding", title: "Wedding Details", description: "Couple names, wedding date and city.", href: "/settings/wedding" },
  { id: "account", title: "Your Account", description: "Profile information and sign out.", href: "/settings/account" },
  { id: "members", title: "Workspace Members", description: "Manage members and their access roles.", href: "/settings/members" },
  { id: "invitations", title: "Invitations", description: "Invite people, review requests and view history.", href: "/settings/invitations" },
] as const;

function SettingsIcon({ section }: { section: Exclude<SettingsSection, "home"> }) {
  if (section === "wedding") {
    return <WeddingArt variant="lotus" className="h-7 w-8" />;
  }
  if (section === "members") {
    return <VivahIcon name="guests" />;
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      {section === "account" ? (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
        </>
      ) : (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m3.5 7 8.5 6 8.5-6" />
        </>
      )}
    </svg>
  );
}

export default function SettingsWorkspace({ section }: { section: SettingsSection }) {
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
  if (section === "wedding" && wedding) {
    setWeddingName(wedding.name || "");
    setCoupleNames(wedding.couple_names || "");
    setWeddingDate(wedding.wedding_date || "");
    setCity(wedding.city || "");
  }
}, [section, wedding]);
useEffect(() => {
  async function loadMembers() {
    if (section !== "members" || !wedding || role !== "owner") {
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
}, [section, wedding, role, membersRefreshKey]);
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

  if (section === "account" && !accessLoading && !accessError && wedding && role === "owner") {
    loadAccount();
  }
}, [section, accessLoading, accessError, wedding, role]);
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
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-muted">
        <WeddingArt variant="lotus" className="h-16 w-16 text-secondary" />
        <p className="text-sm">Loading settings...</p>
      </main>
    );
  }

  if (accessError || !wedding || role !== "owner") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="vivah-card w-full max-w-md p-8 text-center">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-14 w-14 text-secondary" />
          <h2 className="vivah-display text-3xl font-semibold text-primary">
            {accessError || !wedding ? "Workspace Unavailable" : "Access Restricted"}
          </h2>
          <p className="mt-3 text-sm text-muted">
            {accessError || (!wedding ? "Wedding workspace not found." : "Only the wedding Owner can access Settings.")}
          </p>
          <Link href="/" className="mt-6 inline-block rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white hover:bg-[#6a354a]">
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  const selectedSection = settingsSections.find((item) => item.id === section);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-5 sm:px-6 sm:pt-7 md:px-8">
        <header className="mb-5 sm:mb-7">
          <nav aria-label="Settings navigation" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-secondary">
            {section !== "home" && (
              <Link href="/settings" className="font-medium hover:underline">← Back to Settings</Link>
            )}
            <Link href="/" className="hover:underline">← Back to Dashboard</Link>
          </nav>
          {section === "home" ? (
            <>
              <div className="mt-3 flex items-center gap-3">
                <h1 className="vivah-page-title">Settings</h1>
                <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
              </div>
              <p className="mt-2 text-sm text-muted">Manage your wedding workspace and preferences.</p>
            </>
          ) : (
            <h1 className="sr-only">{selectedSection?.title}</h1>
          )}
        </header>

        {section === "home" && (
          <nav aria-label="Settings sections" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {settingsSections.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="vivah-card group flex min-w-0 items-center gap-3 rounded-xl p-4 transition hover:border-secondary hover:bg-blush-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:gap-4 sm:p-6"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blush-light text-secondary sm:h-14 sm:w-14">
                  <SettingsIcon section={item.id} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-primary">{item.title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted sm:text-sm">{item.description}</span>
                </span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0 text-secondary transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </Link>
            ))}
          </nav>
        )}

        {section === "wedding" && (
          <section className="vivah-card min-w-0 overflow-hidden">
            <div className="relative overflow-hidden border-b border-border bg-linear-to-br from-[#f4e1e7] to-[#fbf4ef] p-4 sm:p-6">
              <WeddingArt variant="botanical" className="pointer-events-none absolute -bottom-6 -right-3 h-36 w-36 text-secondary opacity-[0.10]" />
              <div className="relative">
                <h2 className="vivah-display text-2xl font-semibold text-primary">Wedding Details</h2>
                <p className="mt-1 text-sm text-muted">Edit your wedding information.</p>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                <label className="block min-w-0">
                  <span className="mb-2 block text-sm font-medium text-primary">Wedding Name</span>
                  <input type="text" value={weddingName} onChange={(e) => setWeddingName(e.target.value)} className="vivah-input w-full min-w-0" />
                </label>
                <label className="block min-w-0">
                  <span className="mb-2 block text-sm font-medium text-primary">Couple Names</span>
                  <input type="text" value={coupleNames} onChange={(e) => setCoupleNames(e.target.value)} className="vivah-input w-full min-w-0" />
                </label>
                <label className="block min-w-0">
                  <span className="mb-2 block text-sm font-medium text-primary">Wedding Date</span>
                  <input type="date" value={weddingDate} onChange={(e) => setWeddingDate(e.target.value)} className="vivah-input w-full min-w-0" />
                </label>
                <label className="block min-w-0">
                  <span className="mb-2 block text-sm font-medium text-primary">City</span>
                  <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="vivah-input w-full min-w-0" />
                </label>
              </div>

              <div className="mt-6 border-t border-border pt-5">
                <button onClick={handleSave} disabled={saving} className="w-full rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
                  {saving ? "Saving..." : "Save Changes"}
                </button>
                {message && (
                  <p role="status" className={`mt-4 rounded-xl border p-3 text-sm ${message === "Wedding details updated successfully." ? "border-green-100 bg-green-50 text-green-800" : "border-red-100 bg-red-50 text-red-700"}`}>
                    {message}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {section === "account" && (
          <section className="vivah-card min-w-0 overflow-hidden">
            <div className="flex items-center gap-3 border-b border-border p-4 sm:p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blush-light text-secondary">
                <VivahIcon name="guests" />
              </span>
              <div>
                <h2 className="vivah-display text-2xl font-semibold text-primary">Your Account</h2>
                <p className="mt-1 text-sm text-muted">Your Vivah account information.</p>
              </div>
            </div>
            <div className="p-4 sm:p-6">
              {accountLoading ? (
                <p className="text-sm text-muted">Loading account information...</p>
              ) : accountError ? (
                <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{accountError}</p>
              ) : (
                <dl className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5">
                  <div className="col-span-2 min-w-0">
                    <dt className="text-xs text-muted">Full Name</dt>
                    <dd className="mt-1 break-words text-sm font-medium text-primary">{accountName || "Not provided"}</dd>
                  </div>
                  <div className="col-span-2 min-w-0">
  <dt className="text-xs text-muted">Email Address</dt>
                    <dd className="mt-1 break-all text-sm font-medium text-primary">{accountEmail || "Not available"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Phone Number</dt>
                    <dd className="mt-1 break-words text-sm font-medium text-primary">{accountPhone || "Not provided"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Workspace Role</dt>
                    <dd className="mt-1 inline-flex rounded-full bg-blush-light px-3 py-1 text-xs font-medium capitalize text-primary">{role}</dd>
                  </div>
                </dl>
              )}
              <div className="mt-6 border-t border-border pt-5">
                <button onClick={handleSignOut} className="w-full rounded-xl border border-red-200 px-5 py-3 text-sm font-medium text-red-700 transition hover:bg-red-50 sm:w-auto">
                  Sign Out
                </button>
              </div>
            </div>
          </section>
        )}

        {section === "members" && (
        <section className="vivah-card min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="vivah-display text-2xl font-semibold text-primary">Workspace Members</h2>
              <p className="mt-1 text-sm text-muted">People who have access to your wedding workspace.</p>
            </div>
            {!membersLoading && !membersError && (
              <span className="rounded-full border border-border bg-blush-light px-3 py-1.5 text-xs font-medium text-primary">
                {members.length} {members.length === 1 ? "Member" : "Members"}
              </span>
            )}
          </div>

          {memberActionError && (
            <div role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{memberActionError}</div>
          )}
          {memberActionMessage && (
            <div role="status" className="mt-4 rounded-xl border border-green-100 bg-green-50 p-3 text-sm text-green-800">{memberActionMessage}</div>
          )}

          {membersLoading ? (
            <p className="mt-6 text-sm text-muted">Loading members...</p>
          ) : membersError ? (
            <p role="alert" className="mt-6 text-sm text-red-700">{membersError}</p>
          ) : members.length === 0 ? (
            <p className="mt-6 border-t border-border pt-5 text-sm text-muted">No workspace members found.</p>
          ) : (
            <div className="mt-5 divide-y divide-border border-t border-border">
              {members.map((member) => (
                <div key={member.user_id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush-light text-sm font-semibold text-primary">
                      {(member.full_name || "").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || <VivahIcon name="guests" />}
                    </span>
                    <div className="min-w-0">
                      <p className="break-words font-medium text-primary">{member.full_name}</p>
                      <p className="mt-1 text-xs text-muted">Joined {new Date(member.joined_at).toLocaleDateString()}</p>
                    </div>
                  </div>

                  {member.role === "owner" ? (
                    <span className="rounded-full bg-[#f5ebd8] px-3 py-1 text-xs font-medium text-[#76552e]">Owner</span>
                  ) : (
                    <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
                      <select
                        aria-label={`Role for ${member.full_name}`}
                        value={member.role}
                        disabled={processingMemberId !== null}
                        onChange={(e) => handleRoleChange(member.user_id, e.target.value as ManageableRole)}
                        className="vivah-input min-w-0 flex-1 !w-auto disabled:opacity-50 sm:!w-[130px] sm:flex-none"
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(member.user_id)}
                        disabled={processingMemberId !== null}
                        className="shrink-0 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        {processingMemberId === member.user_id ? "Processing..." : "Remove"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {section === "invitations" && (
          <WeddingInvitations weddingId={wedding.id} />
        )}
      </div>
    </main>
  );
}
