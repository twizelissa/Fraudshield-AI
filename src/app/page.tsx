import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ShieldAlert, CheckCircle2, ScanText } from "lucide-react";
import type { Metadata } from "next";
import {
  countImageScamChecks,
  countScamChecks,
  countScamReports,
  listScamReports,
} from "@/lib/storage";
import FraudShieldLogo from "@/components/FraudShieldLogo";
import HeroQuickCheck from "@/components/HeroQuickCheck";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FraudShield — Scam Detection & Verification",
  description:
    "Check suspicious messages, links, and screenshots before you reply or pay.",
};

const campaignFlyers = [
  {
    id: "fake-job",
    href: "/check?sample=job",
    image: "/images/flyer-fake-job.jpg",
    imageAlt: "Charcoal work briefcase with a chrome fishing hook lifting an envelope inside",
    headline: "A real job never bills you first.",
    subline: "Starter-kit charges and WhatsApp onboarding are advance-fee traps.",
    signal: "Flags upfront fee requests, generic Gmail recruiters, and unrealistic daily pay.",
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
    signal: "Detects spoofed delivery domains, fake tracking numbers, and 24-hour threats.",
    action: "Test SMS",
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
    signal: "Extracts embedded text, wallet addresses, and countdown banners straight from images.",
    action: "Test flyer",
    surface: "dark" as const,
    bgClass: "bg-[var(--surface-ink-deep)]",
  },
];

export default async function HomePage() {
  const [totalScans, totalReports, imageScans, recentReports] = await Promise.all([
    countScamChecks().catch(() => 0),
    countScamReports().catch(() => 0),
    countImageScamChecks().catch(() => 0),
    listScamReports({ take: 4 }).catch(() => []),
  ]);

  const featuredFlyer = campaignFlyers[0];
  const secondaryFlyers = campaignFlyers.slice(1);

  return (
    <div className="bg-[var(--bg)]">
      {/* Section 1: Crisp Studio Hero with 3-in-1 Verification Suite */}
      <section className="border-b border-[var(--line)] bg-[var(--surface)]/45">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-[-0.03em] leading-[1.06] text-[var(--text)]">
                Verify messages, websites, and accounts{" "}
                <span className="text-[var(--accent)]">before you pay.</span>
              </h1>

              <p className="text-base sm:text-lg text-[var(--text-muted)] leading-relaxed max-w-[52ch]">
                Drop a screenshot, check a website’s real domain age, or inspect TikTok, Instagram, and YouTube accounts for username changes and scam reports.
              </p>

              {/* Unified 3-Mode Quick-Check Box */}
              <HeroQuickCheck />

              {/* Real Database Telemetry Strip */}
              <dl className="grid grid-cols-3 border-t border-[var(--line)] pt-5 max-w-md gap-4">
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Checks run</dt>
                  <dd className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                    {totalScans}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Scams logged</dt>
                  <dd className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                    {totalReports}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Image scans</dt>
                  <dd className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                    {imageScans}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Right Column: Elevated Visual + 3 Verification Pillars */}
            <div className="lg:col-span-5 space-y-4">
              <div className="overflow-hidden rounded-2xl bg-[var(--bg)] border border-[var(--line)] shadow-sm">
                <Image
                  src="/images/hero-shield.jpg"
                  alt="FraudShield geometric navy metal and glass shield deflecting a crimson phishing hook"
                  width={1200}
                  height={900}
                  priority
                  className="w-full h-auto block object-cover"
                />
                <div className="p-4 border-t border-[var(--line)] bg-[var(--bg)] flex items-center justify-between gap-4">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold text-[var(--text)] truncate">
                      Sample verdict: Fake job offer
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Upfront fee + newly registered domain detected
                    </p>
                  </div>
                  <span className="font-[family-name:var(--font-mono)] text-xs font-bold tabular-nums px-2.5 py-1 rounded-full bg-[var(--danger-surface)] text-[var(--danger)] border border-[var(--danger-line)] shrink-0">
                    96/100
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <Link
                  href="/check"
                  className="p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--accent)] transition-colors"
                >
                  <p className="text-xs font-bold text-[var(--text)]">Scanner</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Text &amp; OCR</p>
                </Link>
                <Link
                  href="/website"
                  className="p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--accent)] transition-colors"
                >
                  <p className="text-xs font-bold text-[var(--text)]">Websites</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Domain age</p>
                </Link>
                <Link
                  href="/social"
                  className="p-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] hover:border-[var(--accent)] transition-colors"
                >
                  <p className="text-xs font-bold text-[var(--text)]">Social</p>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">TT · IG · YT</p>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Forensic Dossier Breakdown (Self-explanatory visual anatomy) */}
      <section className="on-ink bg-[var(--surface-ink-deep)] text-[var(--text-on-ink)] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-[54ch]">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] leading-[1.08] text-[var(--text-on-ink)]">
                What FraudShield catches in seconds
              </h2>
              <p className="text-base text-[var(--text-on-ink-muted)] leading-relaxed">
                Every scan breaks down the exact red flags inside a message or screenshot so you never have to guess.
              </p>
            </div>
            <Link href="/check?sample=postal" className="btn-on-ink text-sm shrink-0 self-start md:self-auto">
              Run this exact scan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left: Annotated Suspicious Message */}
            <div className="lg:col-span-7 rounded-[var(--radius-lg)] bg-[var(--surface-ink-raised)] border border-[var(--line-on-ink)] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-sm text-[var(--text-on-ink-muted)]">
                  <span className="font-[family-name:var(--font-mono)]">Incoming SMS / Screenshot</span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-on-ink)] font-medium">
                    <ScanText className="h-4 w-4" aria-hidden="true" />
                    OCR extracted
                  </span>
                </div>

                <blockquote className="p-5 rounded-[var(--radius-md)] bg-[var(--surface-ink-deep)] border border-[var(--line-on-ink)] font-[family-name:var(--font-mono)] text-sm sm:text-[0.9375rem] leading-relaxed text-[var(--text-on-ink)] space-y-2">
                  <p>
                    <span className="bg-[var(--danger)] text-white px-1.5 py-0.5 rounded-[4px]">
                      URGENT
                    </span>
                    : Your parcel #US940011883 is suspended due to an incomplete address.
                  </p>
                  <p>
                    Pay a mandatory{" "}
                    <span className="bg-[var(--danger)] text-white px-1.5 py-0.5 rounded-[4px]">
                      $1.99 redelivery fee
                    </span>{" "}
                    within 24 hours at{" "}
                    <span className="underline decoration-2 underline-offset-4">
                      usps-redelivery-tracking-secure.com
                    </span>
                    .
                  </p>
                </blockquote>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--line-on-ink)] text-sm">
                <div>
                  <dt className="font-semibold text-[var(--text-on-ink)]">Artificial urgency</dt>
                  <dd className="text-[var(--text-on-ink-muted)] mt-0.5">24-hour threat rushes a click.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--text-on-ink)]">Card-trap micro-fee</dt>
                  <dd className="text-[var(--text-on-ink-muted)] mt-0.5">$1.99 steals full card numbers.</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--text-on-ink)]">Spoofed domain</dt>
                  <dd className="text-[var(--text-on-ink-muted)] mt-0.5">Not an official courier site.</dd>
                </div>
              </dl>
            </div>

            {/* Right: Crisp Plain-English Verdict */}
            <div className="lg:col-span-5 rounded-[var(--radius-lg)] bg-[var(--bg)] text-[var(--text)] p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[var(--danger)] font-semibold text-sm">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    High Risk
                  </div>
                  <span className="font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums text-[var(--text)]">
                    94 / 100
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-[var(--text)]">
                    Fake delivery payment scam
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    Matches verified phishing templates using fake courier domains to harvest payment cards.
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm text-[var(--text)] border-t border-[var(--line)] pt-4">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[var(--safe)] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Do not open the link or enter bank card details.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[var(--safe)] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Check tracking only on the courier’s official website.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[var(--safe)] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Delete the SMS and block the sender number.</span>
                  </li>
                </ul>
              </div>

              <div className="text-xs text-[var(--text-muted)] font-[family-name:var(--font-mono)]">
                Cross-checked against live web sources + community reports
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Editorial Campaign Flyers — Asymmetric Gallery Rhythm */}
      <section className="bg-[var(--surface)] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-[58ch] space-y-2">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] leading-[1.1] text-[var(--text)]">
              Three scams we catch every week
            </h2>
            <p className="text-base text-[var(--text-muted)] leading-relaxed">
              Pick any campaign poster to load a real example straight into the scanner.
            </p>
          </div>

          {/* Asymmetric 12-col Editorial Layout (NOT 3 identical cards) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Featured Large Poster (Left 6 cols) */}
            <Link
              href={featuredFlyer.href}
              className={`on-ink group relative lg:col-span-6 min-h-[480px] sm:min-h-[560px] overflow-hidden rounded-[var(--radius-lg)] ${featuredFlyer.bgClass} flex flex-col justify-between p-7 sm:p-9 cursor-pointer`}
            >
              <Image
                src={featuredFlyer.image}
                alt={featuredFlyer.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <div className="relative z-10 space-y-2.5 max-w-[26ch]">
                <h3 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.08] text-[var(--text-on-ink)]">
                  {featuredFlyer.headline}
                </h3>
                <p className="text-base leading-snug text-[var(--text-on-ink-muted)]">
                  {featuredFlyer.subline}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-4 text-sm font-semibold text-[var(--text-on-ink)]">
                <span className="inline-flex items-center gap-1.5">
                  <FraudShieldLogo className="h-4 w-4 text-[var(--text-on-ink)]" />
                  FraudShield
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[var(--surface-ink-deep)] px-3.5 py-2 rounded-[var(--radius-sm)] group-hover:translate-x-0.5 transition-transform">
                  {featuredFlyer.action}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </Link>

            {/* Right 6 cols: Two Paired Editorial Posters */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {secondaryFlyers.map((flyer) => {
                const isDark = flyer.surface === "dark";
                return (
                  <Link
                    key={flyer.id}
                    href={flyer.href}
                    className={`group relative min-h-[420px] lg:min-h-full overflow-hidden rounded-[var(--radius-lg)] ${flyer.bgClass} flex flex-col justify-between p-6 cursor-pointer ${isDark ? "on-ink" : ""}`}
                  >
                    <Image
                      src={flyer.image}
                      alt={flyer.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 25vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="relative z-10 space-y-2 max-w-[22ch]">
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
                      className={`relative z-10 flex items-center justify-between gap-2 pt-3 text-sm font-semibold ${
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
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Recent Community Threat Ledger */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-3xl font-bold tracking-[-0.02em] leading-[1.12] text-[var(--text)]">
              Reported by people like you
            </h2>
            <p className="text-base text-[var(--text-muted)] leading-relaxed">
              Every verified report strengthens future checks across FraudShield.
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

      {/* Section 5: Focused Action Strip */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="on-ink rounded-[var(--radius-lg)] bg-[var(--surface-ink)] px-6 py-10 sm:px-12 sm:py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-[52ch]">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-on-ink)]">
              Not sure if a message is real?
            </h2>
            <p className="text-base text-[var(--text-on-ink-muted)] leading-relaxed">
              Run a free text or screenshot check right now. No account required to scan.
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
