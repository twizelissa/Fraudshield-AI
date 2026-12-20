import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import FraudShieldLogo from "@/components/FraudShieldLogo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FraudShield — Scam Verification by Domari Labs",
  description:
    "Check suspicious messages, links, and screenshots before you reply or pay. Built by Domari Labs in Kigali, Rwanda.",
};

const campaignFlyers = [
  {
    id: "fake-job",
    href: "/check?sample=job",
    image: "/images/flyer-fake-job.jpg",
    imageAlt: "Charcoal work briefcase with a chrome fishing hook lifting an envelope inside",
    headline: "A real job never bills you first.",
    subline: "Starter-kit charges and WhatsApp onboarding are advance-fee scams.",
    action: "Test job sample",
    surface: "dark" as const,
    bgClass: "bg-[var(--surface-ink)]",
  },
  {
    id: "phishing-sms",
    href: "/check?sample=postal",
    image: "/images/flyer-phishing-sms.jpg",
    imageAlt: "Smartphone beside a miniature delivery parcel resting on a steel mousetrap",
    headline: "That $1.99 parcel fee is a trap.",
    subline: "Fake courier links harvest bank cards and one-time passcodes.",
    action: "Test SMS screenshot",
    surface: "light" as const,
    bgClass: "bg-[var(--surface-raised)]",
  },
  {
    id: "screenshot-scan",
    href: "/check?sample=crypto",
    image: "/images/flyer-screenshot-scan.jpg",
    imageAlt: "Crystal shield lens resting over a printed notice, revealing a hidden crimson wax seal",
    headline: "Don’t retype it. Drop the screenshot.",
    subline: "Vision OCR reads chat captures, spoofed logos, and wallet demands.",
    action: "Test crypto flyer",
    surface: "dark" as const,
    bgClass: "bg-[var(--surface-ink-deep)]",
  },
];

export default async function HomePage() {
  const [totalScans, totalReports, imageScans, recentReports] = await Promise.all([
    prisma.scamCheck.count().catch(() => 0),
    prisma.scamReport.count().catch(() => 0),
    prisma.scamCheck.count({ where: { hasImage: true } }).catch(() => 0),
    prisma.scamReport
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 4,
        select: {
          id: true,
          reportedMessage: true,
          category: true,
          country: true,
          upvotes: true,
          createdAt: true,
        },
      })
      .catch(() => []),
  ]);

  return (
    <div className="bg-[var(--bg)]">
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-[-0.025em] leading-[1.06] text-[var(--text)]">
              Check any message{" "}
              <span className="ink-slab">before you pay.</span>
            </h1>

            <p className="text-lg text-[var(--text-muted)] leading-relaxed max-w-[50ch]">
              Paste a job offer, scholarship notice, link, or upload a screenshot. FraudShield extracts the text, checks known scam patterns, and explains the risk in plain language.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link href="/check" className="btn-primary px-6">
                Scan a message or screenshot
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/threats"
                className="inline-flex items-center min-h-[44px] px-2 text-[0.9375rem] font-semibold text-[var(--text)] underline underline-offset-4 decoration-[var(--line-strong)] hover:decoration-[var(--text)] transition-colors cursor-pointer"
              >
                Browse recent scam reports
              </Link>
            </div>

            <dl className="grid grid-cols-3 gap-6 pt-6 max-w-md">
              <div>
                <dt className="text-sm text-[var(--text-muted)]">Checks run</dt>
                <dd className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                  {totalScans}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-[var(--text-muted)]">Reports logged</dt>
                <dd className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                  {totalReports}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-[var(--text-muted)]">Image scans</dt>
                <dd className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                  {imageScans}
                </dd>
              </div>
            </dl>
          </div>

          <figure className="lg:col-span-5">
            <div className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--surface)]">
              <Image
                src="/images/hero-shield.jpg"
                alt="Domari Navy geometric metal and glass shield deflecting a crimson phishing hook"
                width={1200}
                height={900}
                priority
                className="w-full h-auto block object-cover"
              />
            </div>
            <figcaption className="mt-3 text-sm text-[var(--text-muted)]">
              FraudShield — built by Domari Labs in Kigali, Rwanda.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="bg-[var(--surface)] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-[58ch] space-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] leading-[1.1] text-[var(--text)]">
              Three scams we catch every week
            </h2>
            <p className="text-base text-[var(--text-muted)] leading-relaxed">
              Select any poster to load a real example straight into the scanner and see how FraudShield breaks it down.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {campaignFlyers.map((flyer) => {
              const isDark = flyer.surface === "dark";
              return (
                <Link
                  key={flyer.id}
                  href={flyer.href}
                  className={`group relative block aspect-[3/4] overflow-hidden rounded-[var(--radius-lg)] ${flyer.bgClass} cursor-pointer ${isDark ? "on-ink" : ""}`}
                >
                  <Image
                    src={flyer.image}
                    alt={flyer.imageAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />

                  <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-7">
                    <div className="space-y-2 max-w-[26ch]">
                      <h3
                        className={`text-2xl font-bold tracking-tight leading-[1.12] ${
                          isDark ? "text-[var(--text-on-ink)]" : "text-[var(--text)]"
                        }`}
                      >
                        {flyer.headline}
                      </h3>
                      <p
                        className={`text-sm leading-snug ${
                          isDark ? "text-[var(--text-on-ink-muted)]" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {flyer.subline}
                      </p>
                    </div>

                    <div
                      className={`flex items-center justify-between gap-2 pt-3 text-sm font-semibold ${
                        isDark ? "text-[var(--text-on-ink)]" : "text-[var(--text)]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <FraudShieldLogo
                          className={`h-4 w-4 ${
                            isDark ? "text-[var(--text-on-ink)]" : "text-[var(--accent)]"
                          }`}
                        />
                        FraudShield
                      </span>
                      <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        {flyer.action}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-3xl font-bold tracking-[-0.02em] leading-[1.12] text-[var(--text)]">
              Reported by people like you
            </h2>
            <p className="text-base text-[var(--text-muted)] leading-relaxed">
              Every verified report strengthens future checks across the FraudShield network.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/threats" className="btn-secondary text-sm">
                View full feed
              </Link>
              <Link
                href="/report"
                className="inline-flex items-center min-h-[44px] px-2 text-sm font-semibold text-[var(--text)] underline underline-offset-4 decoration-[var(--line-strong)] hover:decoration-[var(--text)] transition-colors cursor-pointer"
              >
                Report a scam
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8">
            {recentReports.length === 0 ? (
              <div className="p-8 rounded-[var(--radius-md)] bg-[var(--surface)] text-base text-[var(--text-muted)]">
                No community reports logged yet. Submit the first suspicious message to alert others.
              </div>
            ) : (
              <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {recentReports.map((report) => (
                  <Link
                    key={report.id}
                    href="/threats"
                    className="block py-4 sm:py-5 hover:bg-[var(--surface)] -mx-3 px-3 rounded-[var(--radius-sm)] transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                      <span className="text-sm font-semibold text-[var(--text)]">
                        {report.category || "General scam"}
                      </span>
                      <span className="text-sm text-[var(--text-muted)] tabular-nums">
                        {report.country ? `${report.country} — ` : ""}
                        {new Date(report.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[0.9375rem] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                      “{report.reportedMessage}”
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="on-ink rounded-[var(--radius-lg)] bg-[var(--surface-ink)] px-6 py-10 sm:px-12 sm:py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-[52ch]">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-on-ink)]">
              Have a suspicious message right now?
            </h2>
            <p className="text-base text-[var(--text-on-ink-muted)] leading-relaxed">
              Run a free text or screenshot check in seconds. No account required to scan.
            </p>
          </div>
          <Link href="/check" className="btn-on-ink shrink-0 px-6">
            Open scanner
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
