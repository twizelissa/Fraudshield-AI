import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Radio_Canada_Big, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import FraudShieldNav from "@/components/FraudShieldNav";
import FraudShieldLogo from "@/components/FraudShieldLogo";
import { ArrowUpRight } from "lucide-react";

const radioCanadaBig = Radio_Canada_Big({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-radio-canada-big",
  preload: true,
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-ibm-plex-sans",
  preload: true,
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-ibm-plex-mono",
  preload: false,
});

export const viewport: Viewport = {
  themeColor: "#1d3c7a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://fraudshield.domarilabs.tech"
  ),
  title: {
    default: "FraudShield — Scam Verification by Domari Labs",
    template: "%s — FraudShield by Domari Labs",
  },
  description:
    "Check suspicious messages, links, and screenshots before you reply or pay. Built by Domari Labs in Kigali, Rwanda.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon.png", type: "image/png" },
    ],
  },
  openGraph: {
    title: "FraudShield — Scam Verification by Domari Labs",
    description:
      "Check suspicious messages, links, and screenshots before you reply or pay.",
    type: "website",
    siteName: "FraudShield by Domari Labs",
    images: [
      {
        url: "/images/hero-shield.jpg",
        width: 1200,
        height: 900,
        alt: "FraudShield geometric navy shield deflecting a phishing hook",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FraudShield — Scam Verification by Domari Labs",
    description:
      "Check suspicious messages, links, and screenshots before you reply or pay.",
    images: ["/images/hero-shield.jpg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${radioCanadaBig.variable} ${ibmPlexSans.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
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
                  Instant scam detection for messages, offers, and screenshots. Built by Domari Labs in Kigali, Rwanda.
                </p>
                <div className="pt-1">
                  <a
                    href="https://www.domarilabs.tech"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[var(--text-on-ink)] underline underline-offset-4 decoration-white/40 hover:decoration-white transition-colors cursor-pointer"
                  >
                    domarilabs.tech
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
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
                  Domari Labs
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
              <p>© 2026 Domari Global Solutions Ltd (Domari Labs). Kigali, Rwanda.</p>
              <p>Guidance tool — confirm sensitive requests on official websites.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
