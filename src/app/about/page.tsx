import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight } from "lucide-react";

export const metadata: Metadata = {
  title: "About FraudShield",
  description:
    "How FraudShield by Domari Labs verifies suspicious messages, screenshots, and offers.",
};

const signals = [
  {
    name: "Upfront fee demands",
    detail: "Registration fees, refundable starter kits, or crypto deposits required before receiving a job, grant, or parcel.",
  },
  {
    name: "Credential harvesting",
    detail: "Requests for passwords, one-time passcodes (OTPs), national ID photos, or bank account PINs.",
  },
  {
    name: "Artificial urgency",
    detail: "24-hour suspension threats, countdown timers, or pressure to pay before telling anyone else.",
  },
  {
    name: "Spoofed channels",
    detail: "Government offices, banks, or global employers writing from free webmail or personal WhatsApp numbers.",
  },
  {
    name: "Screenshot & seal inspection",
    detail: "Optical text extraction paired with visual review of counterfeit letterheads, watermarks, and payment links.",
  },
  {
    name: "Community precedent matching",
    detail: "Cross-checking every scan against verified scam reports already submitted by FraudShield users.",
  },
];

export default function AboutPage() {
  return (
    <div className="bg-[var(--bg)]">
      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-3xl sm:text-5xl font-bold tracking-[-0.025em] leading-[1.08] text-[var(--text)]">
              Plain-language scam verification, built in Kigali.
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-muted)] leading-relaxed max-w-[56ch]">
              FraudShield is a security product of{" "}
              <a
                href="https://www.domarilabs.tech"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--text)] underline underline-offset-4 decoration-[var(--line-strong)] hover:decoration-[var(--text)]"
              >
                Domari Labs
              </a>
              . It helps students, job seekers, and everyday phone users verify suspicious messages and screenshots before losing money or personal data.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/check" className="btn-primary text-sm">
                Try the scanner
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="https://www.domarilabs.tech"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-sm"
              >
                Visit domarilabs.tech
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--surface)]">
              <Image
                src="/images/hero-shield.jpg"
                alt="FraudShield architectural navy shield deflecting a crimson phishing hook"
                width={1200}
                height={900}
                className="w-full h-auto block object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[var(--surface)] py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-[54ch] space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[var(--text)]">
              What every scan checks
            </h2>
            <p className="text-base text-[var(--text-muted)]">
              Each submission is scored from 0 to 100 and explained in plain sentences you can act on immediately.
            </p>
          </div>

          <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {signals.map((item) => (
              <div
                key={item.name}
                className="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline"
              >
                <dt className="md:col-span-4 text-base font-semibold text-[var(--text)]">
                  {item.name}
                </dt>
                <dd className="md:col-span-8 text-[0.9375rem] text-[var(--text-muted)] leading-relaxed">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>

          <p className="text-sm text-[var(--text-muted)] max-w-[65ch] leading-relaxed">
            FraudShield provides risk guidance to help you spot social engineering faster. Always confirm major financial, employment, or academic requests directly on the organization’s official website.
          </p>
        </div>
      </section>
    </div>
  );
}
