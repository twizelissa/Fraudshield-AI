"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import FraudShieldNav from "@/components/FraudShieldNav";
import FraudShieldLogo from "@/components/FraudShieldLogo";

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isWorkspace = pathname === "/check" || pathname.startsWith("/check/");

  if (isWorkspace) {
    return <div className="h-dvh w-full overflow-hidden bg-[var(--bg)] text-[var(--text)]">{children}</div>;
  }

  return (
    <>
      <FraudShieldNav />
      <main className="flex-1">{children}</main>

      <footer className="on-ink bg-[var(--surface-ink)] text-[var(--text-on-ink)] mt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
            <div className="md:col-span-5 space-y-4">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer"
              >
                <FraudShieldLogo className="h-8 w-8 text-[var(--text-on-ink)] shrink-0" />
                <span className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-[var(--text-on-ink)]">
                  FraudShield
                </span>
              </Link>
              <p className="text-[0.9375rem] leading-relaxed text-[var(--text-on-ink-muted)] max-w-[40ch]">
                Instant scam detection for messages, job offers, links, and screenshots.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-on-ink)]">
                Product
              </h2>
              <ul className="space-y-1 text-[0.9375rem]">
                <li>
                  <Link
                    href="/check"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Scam scanner
                  </Link>
                </li>
                <li>
                  <Link
                    href="/website"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Website check
                  </Link>
                </li>
                <li>
                  <Link
                    href="/social"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Social check
                  </Link>
                </li>
                <li>
                  <Link
                    href="/developers"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Shield API (B2B)
                  </Link>
                </li>
                <li>
                  <Link
                    href="/threats"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Threat feed
                  </Link>
                </li>
                <li>
                  <Link
                    href="/report"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Report a scam
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-on-ink)]">
                Company
              </h2>
              <ul className="space-y-1 text-[0.9375rem]">
                <li>
                  <Link
                    href="/about"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    About FraudShield
                  </Link>
                </li>
                <li>
                  <Link
                    href="/contact"
                    className="inline-flex items-center min-h-[44px] text-[var(--text-on-ink-muted)] hover:text-[var(--text-on-ink)] transition-colors cursor-pointer"
                  >
                    Contact the team
                  </Link>
                </li>
              </ul>
              <p className="text-sm leading-relaxed text-[var(--text-on-ink-muted)] bg-[var(--surface-ink-raised)] rounded-[var(--radius-md)] p-4">
                Real employers, universities, and grant offices never ask for advance fees or one-time passcodes over SMS or WhatsApp.
              </p>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[var(--line-on-ink)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-[var(--text-on-ink-muted)]">
            <p>© 2026 FraudShield.</p>
            <p>Guidance tool — confirm sensitive requests on official websites.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
