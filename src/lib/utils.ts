import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getRiskColor(level: string) {
  switch (level) {
    case "Low Risk":
      return {
        text: "text-[var(--safe)]",
        bg: "bg-[var(--safe-surface)]",
        border: "border-[var(--safe-line)]",
        token: "var(--safe)",
      };
    case "Medium Risk":
      return {
        text: "text-[var(--caution)]",
        bg: "bg-[var(--caution-surface)]",
        border: "border-[var(--caution-line)]",
        token: "var(--caution)",
      };
    case "High Risk":
      return {
        text: "text-[var(--danger)]",
        bg: "bg-[var(--danger-surface)]",
        border: "border-[var(--danger-line)]",
        token: "var(--danger)",
      };
    default:
      return {
        text: "text-[var(--text-muted)]",
        bg: "bg-[var(--surface)]",
        border: "border-[var(--line)]",
        token: "var(--text-muted)",
      };
  }
}
