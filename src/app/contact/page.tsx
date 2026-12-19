"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, AlertCircle, ChevronDown } from "lucide-react";

const topics = [
  "General support",
  "Partnership or enterprise integration",
  "Report an active scam campaign",
  "Press or research inquiry",
];

export default function ContactPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    topic: topics[0],
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      setError("Enter your name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (form.message.trim().length < 10) {
      setError("Write at least 10 characters so our team knows how to help.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/fraudshield/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not send your message. Try again.");
        return;
      }
      setSent(true);
      setForm({ name: "", email: "", topic: topics[0], message: "" });
    } catch {
      setError("Network error while sending your message. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--text)]">
              Contact FraudShield
            </h1>
            <p className="text-base text-[var(--text-muted)] leading-relaxed">
              Questions about FraudShield, API access, or urgent scam campaigns? Send a message directly to our security team.
            </p>
          </div>

          <dl className="space-y-4 pt-2 text-[0.9375rem]">
            <div>
              <dt className="text-sm text-[var(--text-muted)]">Support team</dt>
              <dd className="font-semibold text-[var(--text)] mt-0.5">
                FraudShield Security & Verification
              </dd>
            </div>
            <div>
              <dt className="text-sm text-[var(--text-muted)]">Response time</dt>
              <dd className="font-semibold text-[var(--text)] mt-0.5">
                Within one business day
              </dd>
            </div>
            <div>
              <dt className="text-sm text-[var(--text-muted)]">Report a scam directly</dt>
              <dd className="mt-0.5">
                <Link
                  href="/report"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Submit to the threat feed
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </dd>
            </div>
          </dl>

          <div className="p-5 rounded-[var(--radius-md)] bg-[var(--surface)] space-y-2">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Need an immediate check?
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Run suspicious SMS, links, or screenshots directly through the scanner for an instant breakdown.
            </p>
            <div className="pt-1">
              <Link
                href="/check"
                className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Open scam scanner
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {sent ? (
            <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--safe-line)] bg-[var(--safe-surface)] space-y-4 animate-reveal">
              <div className="flex items-center gap-2.5 text-[var(--safe)]">
                <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
                <h2 className="text-xl font-bold">Message received</h2>
              </div>
              <p className="text-base text-[var(--text)] leading-relaxed">
                Thank you for reaching out. The FraudShield team has logged your inquiry and responds within one business day.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="btn-secondary text-sm"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="block text-sm font-semibold text-[var(--text)]">
                    Your name
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Jean-Paul Habimana"
                    className="field-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="block text-sm font-semibold text-[var(--text)]">
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@organization.com"
                    className="field-input"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-topic" className="block text-sm font-semibold text-[var(--text)]">
                  Topic
                </label>
                <div className="relative">
                  <select
                    id="contact-topic"
                    name="topic"
                    value={form.topic}
                    onChange={handleChange}
                    className="field-input appearance-none pr-10 cursor-pointer"
                  >
                    {topics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="block text-sm font-semibold text-[var(--text)]">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  required
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Tell us how we can help..."
                  className="field-input resize-y min-h-[132px]"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-4 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-sm font-medium text-[var(--danger)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? "Sending message…" : "Send message"}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
