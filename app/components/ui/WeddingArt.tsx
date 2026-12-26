type WeddingArtProps = {
  variant?: "botanical" | "lotus" | "arch" | "kalash" | "bells" | "fire";
  className?: string;
};

export default function WeddingArt({
  variant = "lotus",
  className = "",
}: WeddingArtProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {variant === "botanical" && (
        <>
          <path d="M50 96C49 65 67 38 88 12" />
          <path d="M50 96C38 74 27 50 12 38" />
          <path d="M58 65Q32 65 36 43Q57 45 58 65Z" />
          <path d="M67 48Q43 40 52 20Q73 28 67 48Z" />
          <path d="M79 28Q71 6 95 5Q96 23 79 28Z" />
          <path d="M61 58Q67 36 92 44Q83 64 61 58Z" />
          <path d="M51 79Q65 61 89 70Q75 88 51 79Z" />
          <path d="M32 64Q9 66 7 47Q24 43 32 64Z" />
          <path d="M25 53Q29 32 12 23Q4 43 25 53Z" />
          <path d="M42 83Q17 88 13 69Q33 64 42 83Z" />
          <circle cx="88" cy="12" r="2" />
          <circle cx="12" cy="38" r="2" />
        </>
      )}

      {variant === "lotus" && (
        <>
          <path d="M50 72Q22 47 50 15Q78 47 50 72Z" />
          <path d="M50 72Q15 62 17 33Q45 35 50 72Z" />
          <path d="M50 72Q85 62 83 33Q55 35 50 72Z" />
          <path d="M50 72Q13 79 5 51Q31 46 50 72Z" />
          <path d="M50 72Q87 79 95 51Q69 46 50 72Z" />
          <path d="M25 83Q50 91 75 83" />
          <path d="M38 90H62" />
        </>
      )}

      {variant === "arch" && (
        <>
          <path d="M12 94V48Q12 25 34 18L50 5L66 18Q88 25 88 48V94" />
          <path d="M21 94V49Q21 32 39 25L50 15L61 25Q79 32 79 49V94" />
          <path d="M8 94H92M12 85H21M79 85H88" />
          <path d="M50 35V51M45 43H55" />
          <circle cx="50" cy="61" r="3" />
        </>
      )}

      {variant === "kalash" && (
        <>
          <path d="M35 43H65L62 52Q80 67 67 84Q50 95 33 84Q20 67 38 52Z" />
          <path d="M32 43H68M28 69H72M35 81H65" />
          <path d="M50 43Q28 20 50 8Q72 20 50 43Z" />
          <path d="M45 43Q18 41 13 20Q40 20 45 43Z" />
          <path d="M55 43Q82 41 87 20Q60 20 55 43Z" />
          <path d="M43 62L50 55L57 62L50 69Z" />
        </>
      )}

      {variant === "bells" && (
        <>
          <path d="M30 5V29M70 5V44" />
          <circle cx="30" cy="30" r="3" />
          <circle cx="70" cy="45" r="3" />
          <path d="M30 33Q17 33 17 48L12 61H48L43 48Q43 33 30 33Z" />
          <path d="M70 48Q57 48 57 63L52 76H88L83 63Q83 48 70 48Z" />
          <path d="M16 56H44M56 71H84" />
          <circle cx="30" cy="66" r="3" />
          <circle cx="70" cy="81" r="3" />
        </>
      )}

      {variant === "fire" && (
        <>
          <path d="M27 70H73L65 89H35Z" />
          <path d="M20 70H80M35 82H65M29 94H71" />
          <path d="M50 65Q23 53 39 32Q37 49 48 46Q60 29 50 9Q82 38 65 57Q60 63 50 65Z" />
          <path d="M50 64Q39 56 51 43Q65 56 50 64Z" />
          <path d="M17 23L21 29M82 21L78 28" />
        </>
      )}
    </svg>
  );
}