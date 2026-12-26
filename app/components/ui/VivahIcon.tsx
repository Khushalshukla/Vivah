type IconName = "guests" | "wallet" | "clock" | "tasks";

export default function VivahIcon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {name === "guests" && (
        <>
          <circle cx="9" cy="7" r="3" />
          <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
          <path d="M16 4a3 3 0 0 1 0 6" />
          <path d="M17 13a5 5 0 0 1 4 5v3" />
        </>
      )}

      {name === "wallet" && (
        <>
          <rect x="3" y="5" width="18" height="15" rx="3" />
          <path d="M3 9h18" />
          <path d="M15 14h6" />
          <circle cx="16" cy="14" r=".5" />
        </>
      )}

      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l4 2" />
        </>
      )}

      {name === "tasks" && (
        <>
          <rect x="5" y="4" width="14" height="18" rx="2" />
          <rect x="9" y="2" width="6" height="4" rx="1" />
          <path d="m9 13 2 2 4-5" />
          <path d="M9 18h6" />
        </>
      )}
    </svg>
  );
}