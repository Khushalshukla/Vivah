
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useWeddingAccess } from "@/lib/useWeddingAccess";
import * as XLSX from "xlsx";
import WeddingArt from "../components/ui/WeddingArt";
import VivahIcon from "../components/ui/VivahIcon";

type GuestFamily = {
  id: string;
  name: string;
  city: string;
  side: string;
  phone: string;
  adults: number;
  children: number;
  rsvp: string;
  roomNumber: string;
};

type ImportRow = {
  rowNumber: number;
  name: string;
  city: string;
  side: string;
  phone: string;
  adults: number;
  children: number;
  rsvp: string;
  roomNumber: string;
  errors: string[];
};

export default function GuestsPage() {
    const {
  wedding: activeWedding,
  role,
  loading: accessLoading,
  error: accessError,
} = useWeddingAccess();

const canManageGuests = role === "owner" || role === "admin";
  const [guests, setGuests] = useState<GuestFamily[]>([]);
  const [weddingId, setWeddingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"families" | "rooms">("families");
  const [sideFilter, setSideFilter] = useState("all");
  const [rsvpFilter, setRsvpFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [side, setSide] = useState("groom");
  const [phone, setPhone] = useState("");
  const [adults, setAdults] = useState("2");
  const [children, setChildren] = useState("0");
  const [rsvp, setRsvp] = useState("Pending");
  const [roomNumber, setRoomNumber] = useState("");
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importing, setImporting] = useState(false);

  // Bring the existing form into view when it is opened on a phone or tablet.
  useEffect(() => {
    if (showForm && window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("guest-family-form")?.scrollIntoView({
        block: "start",
      });
    }
  }, [showForm, editingId]);

  useEffect(() => {
    async function loadGuests() {
      try {
        if (accessError) throw new Error(accessError);

if (!activeWedding || !role) {
  throw new Error("Wedding workspace not found.");
}

setWeddingId(activeWedding.id);

const { data, error } = await supabase
  .from("guest_families")
  .select("*")
  .eq("wedding_id", activeWedding.id)
  .order("created_at", { ascending: false });

        if (error) throw error;

        setGuests(
          (data || []).map((g) => ({
            id: g.id,
            name: g.contact_person,
            city: g.city || "",
            side: g.side,
            phone: g.phone || "",
            adults: g.adults_count,
            children: g.children_count,
            rsvp: g.rsvp,
            roomNumber: g.room_number || "",
          }))
        );
      } catch (error) {
        console.error("Guest loading error:", error);
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not load guest families."
        );
      } finally {
        setLoading(false);
      }
    }

    if (!accessLoading) {
  loadGuests();
}
}, [accessLoading, activeWedding, role, accessError]);

  const filtered = guests.filter((g) => {
  const matchesSearch =
    `${g.name} ${g.city} ${g.phone} ${g.side} ${g.rsvp} ${g.roomNumber}`
      .toLowerCase()
      .includes(search.toLowerCase());

  const matchesSide =
    sideFilter === "all" || g.side === sideFilter;

  const matchesRsvp =
    rsvpFilter === "all" || g.rsvp === rsvpFilter;

  return matchesSearch && matchesSide && matchesRsvp;
});

  const totalPeople = guests.reduce(
    (sum, g) => sum + g.adults + g.children,
    0
  );

  const totalAdults = guests.reduce((sum, g) => sum + g.adults, 0);
  const totalChildren = guests.reduce((sum, g) => sum + g.children, 0);

  const roomGroups = Array.from(
    guests.reduce((rooms, guest) => {
      const room = guest.roomNumber.trim();
      if (!room) return rooms;
      const existing = rooms.get(room) || [];
      existing.push(guest);
      rooms.set(room, existing);
      return rooms;
    }, new Map<string, GuestFamily[]>())
  ).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

  const unassignedFamilies = guests.filter((guest) => !guest.roomNumber.trim());
  const assignedPeople = guests
    .filter((guest) => guest.roomNumber.trim())
    .reduce((sum, guest) => sum + guest.adults + guest.children, 0);

  const currentRoomOccupancy = roomNumber.trim()
    ? guests
        .filter((g) => g.roomNumber.trim().toLowerCase() === roomNumber.trim().toLowerCase() && g.id !== editingId)
        .reduce((sum, g) => sum + g.adults + g.children, 0)
    : 0;
  const proposedRoomOccupancy = currentRoomOccupancy + Number(adults || 0) + Number(children || 0);
  const roomOverCapacity = Boolean(roomNumber.trim()) && proposedRoomOccupancy > 6;

  const confirmed = guests.filter(
    (g) => g.rsvp === "Confirmed"
  ).length;

  const pending = guests.filter(
    (g) => g.rsvp === "Pending"
  ).length;

  function resetForm() {
    setName("");
    setCity("");
    setSide("groom");
    setPhone("");
    setAdults("2");
    setChildren("0");
    setRsvp("Pending");
    setRoomNumber("");
    setEditingId(null);
    setShowForm(false);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
    setMessage("");
  }

  function openEditForm(guest: GuestFamily) {
    setEditingId(guest.id);
    setName(guest.name);
    setCity(guest.city);
    setSide(guest.side);
    setPhone(guest.phone);
    setAdults(String(guest.adults));
    setChildren(String(guest.children));
    setRsvp(guest.rsvp);
    setRoomNumber(guest.roomNumber || "");
    setShowForm(true);
    setMessage("");
  }

  async function saveGuest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canManageGuests) {
  setMessage("You do not have permission to modify guest families.");
  return;
}

    if (!weddingId) {
      setMessage("Wedding workspace not found. Please check your setup.");
      return;
    }

    setSaving(true);
    setMessage("");

    const familyData = {
      contact_person: name.trim(),
      city: city.trim() || null,
      side,
      phone: phone.trim() || null,
      adults_count: Number(adults),
      children_count: Number(children),
      rsvp,
      room_number: roomNumber.trim() || null,
    };

    try {
      if (editingId) {
        const { data, error } = await supabase
          .from("guest_families")
          .update(familyData)
          .eq("id", editingId)
          .eq("wedding_id", weddingId)
          .select()
          .single();

        if (error) throw error;

        const updatedGuest: GuestFamily = {
          id: data.id,
          name: data.contact_person,
          city: data.city || "",
          side: data.side,
          phone: data.phone || "",
          adults: data.adults_count,
          children: data.children_count,
          rsvp: data.rsvp,
          roomNumber: data.room_number || "",
        };

        setGuests((old) =>
          old.map((g) => (g.id === editingId ? updatedGuest : g))
        );

        setMessage("Family updated successfully!");
      } else {
        const { data, error } = await supabase
          .from("guest_families")
          .insert({
            wedding_id: weddingId,
            ...familyData,
          })
          .select()
          .single();

        if (error) throw error;

        const newGuest: GuestFamily = {
          id: data.id,
          name: data.contact_person,
          city: data.city || "",
          side: data.side,
          phone: data.phone || "",
          adults: data.adults_count,
          children: data.children_count,
          rsvp: data.rsvp,
          roomNumber: data.room_number || "",
        };

        setGuests((old) => [newGuest, ...old]);
        setMessage("Family saved successfully!");
      }

      resetForm();
    } catch (error) {
      console.error("Guest saving error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save this family."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteGuest(guest: GuestFamily) {
    if (!canManageGuests) {
  setMessage("You do not have permission to delete guest families.");
  return;
}
    const confirmed = window.confirm(
      `Are you sure you want to delete ${guest.name}'s family? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingId(guest.id);
    setMessage("");

    try {
      const { error } = await supabase
        .from("guest_families")
        .delete()
        .eq("id", guest.id)
        .eq("wedding_id", weddingId);

      if (error) throw error;

      setGuests((old) => old.filter((g) => g.id !== guest.id));

      if (editingId === guest.id) {
        resetForm();
      }

      setMessage("Family deleted successfully!");
    } catch (error) {
      console.error("Guest deletion error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not delete this family."
      );
    } finally {
      setDeletingId(null);
    }
  }
  function downloadImportTemplate() {
    const template = [
      {
        "Contact Person": "Rajesh Sharma",
        City: "Ahmedabad",
        Side: "Groom",
        Phone: "9876543210",
        Adults: 4,
        Children: 2,
        RSVP: "Pending",
        "Room Number": "204",
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(template);
    worksheet["!cols"] = [
      { wch: 22 },
      { wch: 18 },
      { wch: 14 },
      { wch: 16 },
      { wch: 10 },
      { wch: 12 },
      { wch: 14 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Guest Families");
    XLSX.writeFile(workbook, "Vivah_Guest_Import_Template.xlsx");
  }

  async function handleImportFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    setMessage("");
    setImportFileName(file.name);
    setImportRows([]);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

      if (!firstSheet) {
        throw new Error("The selected Excel file does not contain a worksheet.");
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        firstSheet,
        { defval: "" }
      );

      if (rawRows.length === 0) {
        throw new Error("The selected worksheet is empty.");
      }

      const getValue = (row: Record<string, unknown>, column: string) => {
        const key = Object.keys(row).find(
          (item) => item.trim().toLowerCase() === column.toLowerCase()
        );
        return key ? String(row[key] ?? "").trim() : "";
      };

      const parsed: ImportRow[] = rawRows.map((row, index) => {
        const rowName = getValue(row, "Contact Person");
        const rowCity = getValue(row, "City");
        const rawSide = getValue(row, "Side").toLowerCase();
        const rowSide = rawSide.startsWith("groom")
          ? "groom"
          : rawSide.startsWith("bride")
          ? "bride"
          : rawSide;
        const rowPhone = getValue(row, "Phone").replace(/\D/g, "");
        const rawAdults = getValue(row, "Adults");
        const rawChildren = getValue(row, "Children");
        const rowAdults = rawAdults === "" ? 0 : Number(rawAdults);
        const rowChildren = rawChildren === "" ? 0 : Number(rawChildren);
        const rawRsvp = getValue(row, "RSVP");
        const rowRoomNumber = getValue(row, "Room Number");
        const normalizedRsvp = rawRsvp
          ? rawRsvp.charAt(0).toUpperCase() + rawRsvp.slice(1).toLowerCase()
          : "Pending";
        const errors: string[] = [];

        if (!rowName) errors.push("Contact Person is required");
        if (!rowCity) errors.push("City is required");
        if (rowSide !== "groom" && rowSide !== "bride") {
          errors.push("Side must be Groom or Bride");
        }
        if (rowPhone && !/^\d{10}$/.test(rowPhone)) {
          errors.push("Phone must contain 10 digits");
        }
        if (!Number.isInteger(rowAdults) || rowAdults < 0) {
          errors.push("Adults must be a whole number of 0 or more");
        }
        if (!Number.isInteger(rowChildren) || rowChildren < 0) {
          errors.push("Children must be a whole number of 0 or more");
        }
        if (!["Pending", "Confirmed", "Declined"].includes(normalizedRsvp)) {
          errors.push("RSVP must be Pending, Confirmed or Declined");
        }

        return {
          rowNumber: index + 2,
          name: rowName,
          city: rowCity,
          side: rowSide,
          phone: rowPhone,
          adults: rowAdults,
          children: rowChildren,
          rsvp: normalizedRsvp,
          roomNumber: rowRoomNumber,
          errors,
        };
      });

      const seenKeys = new Set<string>();
      const existingKeys = new Set<string>();
      guests.forEach((guest) => {
        if (guest.phone) existingKeys.add(`phone:${guest.phone.replace(/\D/g, "")}`);
        existingKeys.add(
          `family:${guest.name.trim().toLowerCase()}|${guest.city.trim().toLowerCase()}|${guest.side}`
        );
      });

      parsed.forEach((row) => {
        const keys = [
          ...(row.phone ? [`phone:${row.phone}`] : []),
          `family:${row.name.trim().toLowerCase()}|${row.city.trim().toLowerCase()}|${row.side}`,
        ];
        const duplicate = keys.some(
          (key) => existingKeys.has(key) || seenKeys.has(key)
        );
        if (duplicate) row.errors.push("Possible duplicate family");
        keys.forEach((key) => seenKeys.add(key));
      });

      setImportRows(parsed);
      setShowImportPanel(true);
    } catch (error) {
      console.error("Excel import preview error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not read this Excel file."
      );
    } finally {
      event.target.value = "";
    }
  }

  async function importGuestFamilies() {
    if (!canManageGuests) {
  setMessage("You do not have permission to import guest families.");
  return;
}
    if (!weddingId) {
      setMessage("Wedding workspace not found. Please check your setup.");
      return;
    }

    const validRows = importRows.filter((row) => row.errors.length === 0);
    if (validRows.length === 0) {
      setMessage("There are no valid, non-duplicate rows to import.");
      return;
    }

    setImporting(true);
    setMessage("");

    try {
      const records = validRows.map((row) => ({
        wedding_id: weddingId,
        contact_person: row.name,
        city: row.city,
        side: row.side,
        phone: row.phone || null,
        adults_count: row.adults,
        children_count: row.children,
        rsvp: row.rsvp,
        room_number: row.roomNumber || null,
      }));

      const { data, error } = await supabase
        .from("guest_families")
        .insert(records)
        .select();

      if (error) throw error;

      const addedGuests: GuestFamily[] = (data || []).map((g) => ({
        id: g.id,
        name: g.contact_person,
        city: g.city || "",
        side: g.side,
        phone: g.phone || "",
        adults: g.adults_count,
        children: g.children_count,
        rsvp: g.rsvp,
        roomNumber: g.room_number || "",
      }));

      setGuests((old) => [...addedGuests, ...old]);
      setMessage(`${addedGuests.length} guest families imported successfully.`);
      setImportRows([]);
      setImportFileName("");
      setShowImportPanel(false);
    } catch (error) {
      console.error("Bulk guest import error:", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not import guest families."
      );
    } finally {
      setImporting(false);
    }
  }

function exportToExcel() {
  if (filtered.length === 0) {
    setMessage("There are no guest families to export.");
    return;
  }

  const excelData = filtered.map((g, index) => ({
    "Sr. No.": index + 1,
    "Contact Person": g.name,
    City: g.city,
    Side: g.side === "groom" ? "Groom" : "Bride",
    Phone: g.phone,
    Adults: g.adults,
    Children: g.children,
    "Total People": g.adults + g.children,
    RSVP: g.rsvp,
    "Room Number": g.roomNumber,
  }));

  const worksheet = XLSX.utils.json_to_sheet(excelData);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    "Guest List"
  );

  XLSX.writeFile(workbook, "Vivah_Guest_List.xlsx");
}
  if (loading || accessLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <WeddingArt variant="lotus" className="mx-auto mb-4 h-16 w-16 text-secondary" />
          <p className="text-sm text-muted">Loading your guest families...</p>
        </div>
      </main>
    );
  }
if (accessError || !activeWedding || !role) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="vivah-card max-w-md p-8 text-center">
        <h2 className="vivah-display text-3xl text-primary">
          Access Restricted
        </h2>

        <p className="mt-3 text-sm text-muted">
          You do not have permission to access this wedding workspace.
        </p>

        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-[#502638] px-5 py-3 text-sm text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    </main>
  );
}
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-4 md:gap-5 md:px-8 md:pb-6 md:pt-7 xl:px-10">
        <div>
          <Link href="/" className="text-sm text-secondary">
            ← Back to Dashboard
          </Link>

          <div className="mt-2 flex items-center gap-3">
            <h1 className="vivah-page-title">Guest Management</h1>
            <WeddingArt variant="lotus" className="h-10 w-10 shrink-0 text-secondary opacity-80" />
          </div>

          <p className="mt-1 text-sm text-muted">
            Manage your wedding guests and families.
          </p>
        </div>
{canManageGuests && (
        <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:gap-3">
          <button
            onClick={() => {
              setShowImportPanel((open) => !open);
              setImportRows([]);
              setImportFileName("");
              setMessage("");
            }}
            className="flex-1 whitespace-nowrap rounded-xl border border-secondary bg-white px-3 py-2.5 text-sm font-medium text-primary transition hover:bg-blush-light sm:flex-none sm:px-5 sm:py-3"
          >
            Import Excel
          </button>
          <button
            onClick={openAddForm}
            className="flex-1 whitespace-nowrap rounded-xl bg-[#502638] px-3 py-2.5 text-sm font-medium text-white transition hover:bg-[#6a354a] sm:flex-none sm:px-5 sm:py-3"
          >
            + Add Family
          </button>
        </div>
        )}
      </header>

      <section className="mx-auto w-full max-w-[1600px] px-4 pb-10 md:px-8 xl:px-10">
        {message && (
          <div role="status" className="mb-5 rounded-xl border border-border bg-blush-light p-4 text-sm text-primary">
            {message}
          </div>
        )}

        <div className="mb-4 grid grid-cols-6 gap-2 sm:mb-7 sm:grid-cols-3 sm:gap-3 xl:grid-cols-5">
          {[
            ["Total Families", guests.length],
            ["Total People", totalPeople],
            ["Total Adults", totalAdults],
            ["Total Children", totalChildren],
            ["Confirmed Families", confirmed],
          ].map(([label, value], index) => (
            <div
              key={label}
              className={`vivah-card min-w-0 p-2.5 sm:col-span-1 sm:p-4 md:p-5 ${
                index < 2 ? "col-span-3" : "col-span-2"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted sm:text-sm">{label}</p>
                <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blush-light text-secondary sm:flex">
                  <VivahIcon name={label === "Confirmed Families" ? "tasks" : "guests"} />
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-primary sm:mt-3 sm:text-3xl">{value}</p>
            </div>
          ))}
        </div>

        {canManageGuests && showImportPanel && (
          <section className="mb-7 vivah-card p-4 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="vivah-display text-2xl font-semibold text-primary">Import Guest Families</h2>
                <p className="mt-1 text-sm text-muted">
                  Upload the Vivah Excel template. Rows with errors or possible duplicates will be skipped.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowImportPanel(false);
                  setImportRows([]);
                  setImportFileName("");
                }}
                className="rounded-lg bg-blush-light px-3 py-2 text-sm text-primary hover:bg-[#ead1d9]"
              >
                Close
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={downloadImportTemplate}
                className="rounded-xl border border-secondary bg-white px-4 py-3 text-sm font-medium text-primary transition hover:bg-blush-light"
              >
                Download Excel Template
              </button>
              <label className="cursor-pointer rounded-xl bg-[#502638] px-4 py-3 text-sm font-medium text-white">
                Choose Excel File
                <input
                  type="file"               
                  accept=".xlsx,.xls"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
              {importFileName && (
                <span className="text-sm text-muted">{importFileName}</span>
              )}
            </div>

            {importRows.length > 0 && (
              <>
                <div className="mt-5 flex flex-wrap gap-4 text-sm">
                  <span>{importRows.length} rows found</span>
                  <span className="text-green-700">
                    {importRows.filter((row) => row.errors.length === 0).length} ready to import
                  </span>
                  <span className="text-red-600">
                    {importRows.filter((row) => row.errors.length > 0).length} need correction / skipped
                  </span>
                </div>

                <div className="mt-4 overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-[#f4e8eb] text-primary">
                      <tr>
                        <th className="p-3">Excel Row</th>
                        <th className="p-3">Contact Person</th>
                        <th className="p-3">City</th>
                        <th className="p-3">Side</th>
                        <th className="p-3">Phone</th>
                        <th className="p-3">People</th>
                        <th className="p-3">RSVP</th>
                        <th className="p-3">Room</th>
                        <th className="p-3">Validation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importRows.map((row) => (
                        <tr key={row.rowNumber} className="border-t border-border transition hover:bg-[#fbf5f7]">
                          <td className="p-3">{row.rowNumber}</td>
                          <td className="p-3">{row.name || "—"}</td>
                          <td className="p-3">{row.city || "—"}</td>
                          <td className="p-3 capitalize">{row.side || "—"}</td>
                          <td className="p-3">{row.phone || "—"}</td>
                          <td className="p-3">{row.adults + row.children}</td>
                          <td className="p-3">{row.rsvp}</td>
                          <td className="p-3">{row.roomNumber || "—"}</td>
                          <td className="p-3">
                            {row.errors.length === 0 ? (
                              <span className="text-green-700">Ready</span>
                            ) : (
                              <span className="text-red-600">{row.errors.join("; ")}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={importGuestFamilies}
                    disabled={importing || importRows.every((row) => row.errors.length > 0)}
                    className="rounded-xl bg-[#502638] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#6a354a] disabled:opacity-50"
                  >
                    {importing ? "Importing..." : `Import ${importRows.filter((row) => row.errors.length === 0).length} Families`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportRows([]);
                      setImportFileName("");
                    }}
                    className="rounded-xl bg-blush-light px-5 py-3 text-sm font-medium text-primary hover:bg-[#ead1d9]"
                  >
                    Clear Preview
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {canManageGuests && showForm && (
          <form
            id="guest-family-form"
            onSubmit={saveGuest}
            className="mb-7 scroll-mt-24 vivah-card p-4 md:p-6"
          >
            <h2 className="mb-5 vivah-display text-2xl font-semibold text-primary">
              {editingId ? "Edit Guest Family" : "Add a Guest Family"}
            </h2>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Contact person</span>
              <input
                required
                placeholder="Contact person name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="vivah-input w-full"
              />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">City</span>
              <input
                required
                placeholder="Enter city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="vivah-input w-full"
              />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Phone number</span>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                title="Enter a valid 10-digit mobile number"
                placeholder="10-digit phone number"
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value.replace(/\D/g, ""))
                }
                className="vivah-input w-full"
              />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Wedding side</span>
              <select
                value={side}
                onChange={(e) => setSide(e.target.value)}
                className="vivah-input w-full"
              >
                <option value="groom">Groom</option>
                <option value="bride">Bride</option>
              </select>
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Adults</span>
              <input
                type="number"
                min="0"
                required
                placeholder="Adults"
                value={adults}
                onChange={(e) => setAdults(e.target.value)}
                className="vivah-input w-full"
              />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Children</span>
              <input
                type="number"
                min="0"
                required
                placeholder="Children"
                value={children}
                onChange={(e) => setChildren(e.target.value)}
                className="vivah-input w-full"
              />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">Room number (optional)</span>
              <input
                type="text"
                placeholder="Room number (optional)"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="vivah-input w-full"
              />
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-medium text-primary">RSVP</span>
              <select
                value={rsvp}
                onChange={(e) => setRsvp(e.target.value)}
                className="vivah-input w-full"
              >
                <option value="Pending">Pending RSVP</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Declined">Declined</option>
              </select>
              </label>
            </div>

            {roomNumber.trim() && (
              <div className={`mt-4 rounded-xl border p-4 text-sm ${
                roomOverCapacity
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-border bg-background text-secondary"
              }`}>
                <p className="font-semibold">
                  Room {roomNumber.trim()} · {proposedRoomOccupancy} / 6 people
                </p>
                <p className="mt-1">
                  {roomOverCapacity
                    ? `Warning: this room exceeds the recommended capacity by ${proposedRoomOccupancy - 6} people. You can still save this allocation.`
                    : `${6 - proposedRoomOccupancy} spaces available after this allocation.`}
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#502638] px-5 py-3 text-sm text-white disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Save Changes"
                  : "Save Family"}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl bg-blush-light px-5 py-3 text-sm font-medium text-primary hover:bg-[#ead1d9]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-border pb-3 md:mb-6 md:pb-4">
          <button
            type="button"
            onClick={() => setActiveTab("families")}
            className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium sm:flex-none sm:px-5 sm:py-3 ${
              activeTab === "families"
                ? "bg-[#502638] text-white"
                : "bg-white text-secondary border border-border"
            }`}
          >
            Guest Families
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rooms")}
            className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium sm:flex-none sm:px-5 sm:py-3 ${
              activeTab === "rooms"
                ? "bg-[#502638] text-white"
                : "bg-white text-secondary border border-border"
            }`}
          >
            Room Allocation
          </button>
        </div>

        {activeTab === "families" ? (
        <>
        <div className="mb-5">
  <h2 className="vivah-display mb-2 text-2xl font-semibold text-primary md:mb-4">
    All Families
  </h2>

  <div className="grid grid-cols-2 items-center gap-2 md:gap-3 xl:grid-cols-[minmax(0,1fr)_160px_160px_auto]">

    <input
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      placeholder="Search name, city, phone, room..."
      className="vivah-input col-span-2 min-w-0 xl:col-span-1"
    />

    <select
      value={sideFilter}
      onChange={(e) => setSideFilter(e.target.value)}
      className="vivah-input min-w-0"
      aria-label="Filter by wedding side"
    >
      <option value="all">All Sides</option>
      <option value="groom">Groom&apos;s Side</option>
      <option value="bride">Bride&apos;s Side</option>
    </select>

    <select
      value={rsvpFilter}
      onChange={(e) => setRsvpFilter(e.target.value)}
      className="vivah-input min-w-0"
      aria-label="Filter by RSVP"
    >
      <option value="all">All RSVP</option>
      <option value="Confirmed">Confirmed</option>
      <option value="Pending">Pending</option>
      <option value="Declined">Declined</option>
    </select>

    <button
      onClick={exportToExcel}
      className="col-span-2 justify-self-end whitespace-nowrap rounded-xl bg-[#502638] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#6a354a] xl:col-span-1 xl:justify-self-stretch xl:px-5 xl:py-3"
    >
      Export Excel
    </button>

  </div>
</div>

        {/* Phone and tablet family cards */}
        <div className="grid gap-3 lg:hidden">
          {filtered.map((g) => (
            <article key={g.id} className="vivah-card min-w-0 overflow-hidden p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="break-words text-base font-semibold text-primary">{g.name}</h3>
                  <p className="mt-1 break-words text-xs text-muted">
                    {g.city || "City not specified"} · {g.side === "groom" ? "Groom's side" : "Bride's side"}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                  g.rsvp === "Confirmed"
                    ? "bg-green-100 text-green-800"
                    : g.rsvp === "Pending"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-red-100 text-red-800"
                }`}>
                  {g.rsvp}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3 rounded-lg bg-blush-light p-3">
                <div>
                  <p className="text-xs text-muted">People</p>
                  <p className="mt-0.5 text-lg font-semibold text-primary">{g.adults + g.children}</p>
                  <p className="text-xs text-muted">{g.adults} adults · {g.children} children</p>
                </div>
                <div className="border-l border-border pl-3">
                  <p className="text-xs text-muted">Room</p>
                  <p className="mt-1 break-words text-sm font-semibold text-primary">{g.roomNumber || "Unassigned"}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                <div className="min-w-0">
                  {/^\+?\d{7,15}$/.test(g.phone.replace(/[^\d+]/g, "")) ? (
                    <a
                      href={`tel:${g.phone.replace(/[^\d+]/g, "")}`}
                      className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary"
                      aria-label={`Call ${g.name}`}
                    >
                      <span className="text-xs text-secondary">Call</span>
                      <span>{g.phone}</span>
                    </a>
                  ) : (
                    <span className="break-all text-sm text-muted">{g.phone || "No phone number"}</span>
                  )}
                </div>
                {canManageGuests && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEditForm(g)}
                      className="min-h-10 text-sm font-medium text-primary hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteGuest(g)}
                      disabled={deletingId === g.id}
                      className="min-h-10 text-sm font-medium text-red-600 hover:underline disabled:opacity-50"
                    >
                      {deletingId === g.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
          {filtered.length === 0 && (
            <div className="vivah-card p-6 text-center text-sm text-muted">
              No families found.
            </div>
          )}
        </div>

        {/* Original desktop table */}
        <div className="vivah-card hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead className="bg-[#f4e8eb] text-primary">
              <tr>
                <th className="p-4">Contact Person</th>
                <th className="p-4">City</th>
                <th className="p-4">Side</th>
                <th className="p-4">Phone</th>
                <th className="p-4">People</th>
                <th className="p-4">RSVP</th>
                <th className="p-4">Room No.</th>
                {canManageGuests && <th className="p-4">Actions</th>}
              </tr>
            </thead>

            <tbody>
              {filtered.map((g) => (
                <tr key={g.id} className="border-t border-border transition hover:bg-[#fbf5f7]">
                  <td className="p-4 font-medium">{g.name}</td>
                  <td className="p-4">{g.city || "—"}</td>
                  <td className="p-4 capitalize">{g.side}</td>
                  <td className="p-4">{g.phone || "—"}</td>
                  <td className="p-4">
                    {g.adults + g.children}
                    <span className="ml-1 text-xs text-muted">
                      ({g.adults} adults, {g.children} children)
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs ${
                        g.rsvp === "Confirmed"
                          ? "bg-green-100 text-green-800"
                          : g.rsvp === "Pending"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {g.rsvp}
                    </span>
                  </td>
                  <td className="p-4 font-medium">{g.roomNumber || "—"}</td>
                  {canManageGuests && (
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => openEditForm(g)}
                        className="font-medium text-primary hover:underline"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => deleteGuest(g)}
                        disabled={deletingId === g.id}
                        className="font-medium text-red-600 hover:underline disabled:opacity-50"
                      >
                        {deletingId === g.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </td>
                  )}
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={canManageGuests ? 8 : 7}
                    className="p-8 text-center text-muted"
                  >
                    No families found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </>
        ) : (
          <section>
            <div className="mb-4 grid grid-cols-3 gap-2 sm:mb-6 sm:gap-4">
              <div className="vivah-card min-w-0 p-2.5 sm:p-5">
                <p className="text-xs text-muted sm:text-sm">Rooms Allocated</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-primary sm:mt-2 sm:text-3xl">{roomGroups.length}</p>
              </div>
              <div className="vivah-card min-w-0 p-2.5 sm:p-5">
                <p className="text-xs text-muted sm:text-sm">People with Rooms</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-primary sm:mt-2 sm:text-3xl">{assignedPeople}</p>
              </div>
              <div className="vivah-card min-w-0 p-2.5 sm:p-5">
                <p className="text-xs text-muted sm:text-sm">Families Unassigned</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-primary sm:mt-2 sm:text-3xl">{unassignedFamilies.length}</p>
              </div>
            </div>

            {roomGroups.length === 0 ? (
              <div className="vivah-card p-8 text-center text-sm text-muted">
                No rooms have been allocated yet. Add a room number to a family to see it here.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {roomGroups.map(([room, families]) => {
                  const occupancy = families.reduce(
                    (sum, family) => sum + family.adults + family.children,
                    0
                  );
                  const overCapacity = occupancy > 6;
                  return (
                    <div key={room} className="vivah-card p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-muted">Room</p>
                          <h3 className="vivah-display mt-1 text-3xl font-semibold text-primary">{room}</h3>
                        </div>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          overCapacity
                            ? "bg-amber-100 text-amber-800"
                            : occupancy === 6
                            ? "bg-green-100 text-green-800"
                            : "bg-blush-light text-secondary"
                        }`}>
                          {occupancy} / 6 people
                        </span>
                      </div>
                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-blush-light">
                        <div
                          className={`h-full rounded-full ${overCapacity ? "bg-amber-500" : "bg-[#94556f]"}`}
                          style={{ width: `${Math.min((occupancy / 6) * 100, 100)}%` }}
                        />
                      </div>
                      {overCapacity && (
                        <p className="mt-2 text-xs text-amber-800">
                          {occupancy - 6} people above recommended capacity
                        </p>
                      )}
                      <div className="mt-4 space-y-3">
                        {families.map((family) => (
                          <div key={family.id} className="flex items-center justify-between gap-3 border-t border-border pt-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{family.name}</p>
                              <p className="text-xs text-muted">
                                {family.side === "groom" ? "Groom's side" : "Bride's side"}
                              </p>
                            </div>
                            <span className="shrink-0 text-sm text-secondary">
                              {family.adults + family.children} people
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-6 vivah-card p-5">
              <h3 className="vivah-display text-2xl font-semibold text-primary">Families Without Room Allocation</h3>
              {unassignedFamilies.length === 0 ? (
                <p className="mt-2 text-sm text-muted">All families have a room number assigned.</p>
              ) : (
                <div className="mt-3 divide-y divide-border">
                  {unassignedFamilies.map((family) => (
                    <div key={family.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="text-sm font-medium">{family.name}</p>
                        <p className="text-xs text-muted">
                          {family.side === "groom" ? "Groom's side" : "Bride's side"}
                        </p>
                      </div>
                      <span className="text-sm text-secondary">{family.adults + family.children} people</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        <p className="mt-4 text-sm text-muted">
          {pending} families are still awaiting RSVP.
        </p>
      </section>
    </main>
  );
}
