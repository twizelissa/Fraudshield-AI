import Link from "next/link";
import FraudShieldLogo from "@/components/FraudShieldLogo";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-24 sm:py-32">
      <div className="space-y-6">
        <FraudShieldLogo className="h-11 w-11 text-[var(--accent)]" />
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[var(--text)] leading-[1.08]">
          This page doesn’t exist.
        </h1>
        <p className="text-base sm:text-lg text-[var(--text-muted)] max-w-[52ch] leading-relaxed">
          The address may have moved or been mistyped. You can open the scam scanner directly or return to the FraudShield home page.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link href="/check" className="btn-primary">
            Open scanner
          </Link>
          <Link href="/" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
