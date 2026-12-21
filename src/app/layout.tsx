import type { Metadata, Viewport } from "next";
import { Radio_Canada_Big, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import AppChrome from "@/components/AppChrome";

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
    default: "FraudShield — Scam Detection & Verification",
    template: "%s — FraudShield",
  },
  description:
    "Check suspicious messages, links, and screenshots before you reply or pay.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon.png", type: "image/png" },
    ],
  },
  openGraph: {
    title: "FraudShield — Scam Detection & Verification",
    description:
      "Check suspicious messages, links, and screenshots before you reply or pay.",
    type: "website",
    siteName: "FraudShield",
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
    title: "FraudShield — Scam Detection & Verification",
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
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
