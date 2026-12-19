import React from "react";

interface FraudShieldLogoProps {
  className?: string;
}

export default function FraudShieldLogo({
  className = "h-8 w-8 text-[var(--accent)]",
}: FraudShieldLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 2.5L5.5 6.4V15.1C5.5 21.6 10 26.6 16 29.3V2.5Z"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M16 2.5L26.5 6.4V15.1C26.5 21.6 22 26.6 16 29.3C10 26.6 5.5 21.6 5.5 15.1V6.4L16 2.5Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 21.8V10.2H20.4"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M12.2 15.8H18.4"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="square"
      />
      <path
        d="M17.2 20.6L19.1 22.3L22.5 18.6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
