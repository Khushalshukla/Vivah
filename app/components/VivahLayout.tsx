
"use client";

import { usePathname } from "next/navigation";
import VivahSidebar from "./VivahSidebar";

export default function VivahLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const publicRoutes = [
    "/login",
    "/invite",
    "/setup",
    "/auth",
  ];

  const hideSidebar = publicRoutes.some(
    (route) =>
      pathname === route ||
      pathname.startsWith(`${route}/`)
  );

  if (hideSidebar) {
    return (
      <main className="min-h-screen">
        {children}
      </main>
    );
  }

  return (
    <>
      <VivahSidebar />

      <div className="min-h-screen md:ml-64">
        {children}
      </div>
    </>
  );
}
