interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom Magic Moment emblem: Golden Star + Royal Photo Frame
 */
export function BrandLogo({ size = 34, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mmGoldStroke" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F9E8B2" />
          <stop offset="50%" stopColor="#E5B84B" />
          <stop offset="100%" stopColor="#C48F24" />
        </linearGradient>
        <linearGradient id="mmFrameBg" x1="8" y1="10" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#382061" />
          <stop offset="100%" stopColor="#1B0E33" />
        </linearGradient>
      </defs>

      {/* Outer tilted back photo frame */}
      <rect
        x="7"
        y="12"
        width="28"
        height="26"
        rx="4"
        transform="rotate(-7 7 12)"
        fill="#241442"
        stroke="url(#mmGoldStroke)"
        strokeWidth="1.6"
        strokeOpacity="0.65"
      />

      {/* Main foreground photo frame */}
      <rect
        x="11"
        y="13"
        width="28"
        height="26"
        rx="4"
        fill="url(#mmFrameBg)"
        stroke="url(#mmGoldStroke)"
        strokeWidth="2.2"
      />

      {/* Inner photograph matte */}
      <rect
        x="15"
        y="17"
        width="20"
        height="15"
        rx="1.8"
        fill="#140924"
        stroke="url(#mmGoldStroke)"
        strokeWidth="1"
        strokeOpacity="0.55"
      />

      {/* Stylized horizon hills inside photo frame */}
      <path
        d="M15.5 30.5L21.5 24.5L26 28.5L29.5 25L34.5 30.5V31.5H15.5V30.5Z"
        fill="url(#mmGoldStroke)"
        fillOpacity="0.72"
      />

      {/* Tiny warm sun circle inside frame */}
      <circle cx="29.5" cy="21.5" r="2.1" fill="#F9E8B2" />

      {/* Hero Golden Star crowning the top-right corner of the photo frame */}
      <path
        d="M37 2.5L39.2 8.2L45 10.5L39.2 12.8L37 18.5L34.8 12.8L29 10.5L34.8 8.2L37 2.5Z"
        fill="url(#mmGoldStroke)"
        stroke="#140924"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="37" cy="10.5" r="1.4" fill="#FFF7DC" />

      {/* Subtle accent sparkle bottom-left */}
      <path
        d="M9 38L10.1 40.9L13 42L10.1 43.1L9 46L7.9 43.1L5 42L7.9 40.9L9 38Z"
        fill="#F2CF73"
        fillOpacity="0.9"
      />
    </svg>
  );
}
