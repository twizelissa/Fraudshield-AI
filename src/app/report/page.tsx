"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { Flag, CheckCircle2, AlertCircle, ChevronDown, ArrowRight } from "lucide-react";

const scamCategories = [
  "Fake job",
  "Fake scholarship",
  "Fake grant",
  "Phishing",
  "Fake investment",
  "Romance/social scam",
  "Fake delivery/payment scam",
  "General suspicious message",
  "Other",
];

interface UserState {
  email: string;
  name: string;
}

export default function ReportPage() {
  const [form, setForm] = useState({
    reportedMessage: "",
    category: "",
    country: "",
  });
  const [user, setUser] = useState<UserState | null>(null);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/fraudshield/auth/user", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user ?? null);
        setGoogleConfigured(Boolean(d.providers?.googleOneTap));
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  const handleCredential = async (credential: string) => {
    setError(null);
    const res = await fetch("/api/fraudshield/auth/user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential }),
    });
    const data = await res.json();
    if (data.success) {
      setUser(data.user);
      window.dispatchEvent(new Event("fs-auth-changed"));
    } else {
      setError(data.error ?? "Google sign-in failed.");
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/fraudshield/auth/user", { method: "DELETE" });
    setUser(null);
    window.dispatchEvent(new Event("fs-auth-changed"));
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.reportedMessage.trim().length < 10) {
      setError("Enter at least 10 characters quoting or describing the scam message.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/fraudshield/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportedMessage: form.reportedMessage.trim(),
          category: form.category || undefined,
          country: form.country.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.status === 401) {
        setUser(null);
        setError("Your session expired. Sign in to submit your report.");
        return;
      }
      if (!res.ok || !data.success) {
        setError(data.error ?? "Could not submit your report. Try again.");
        return;
      }

      setSuccess(true);
      setForm({ reportedMessage: "", category: "", country: "" });
    } catch {
      setError("Network error while sending your report. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--text)]">
          Report a scam
        </h1>
        <p className="text-base text-[var(--text-muted)] max-w-[54ch]">
          Share a suspicious message so FraudShield flags it for everyone else. Your email stays private on the public feed.
        </p>
      </header>

      {!authChecked ? (
        <div className="p-8 rounded-[var(--radius-lg)] bg-[var(--surface)] text-base text-[var(--text-muted)]">
          Checking session…
        </div>
      ) : !user ? (
        <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-[var(--text)]">
              Sign in before reporting
            </h2>
            <p className="text-base text-[var(--text-muted)]">
              Signing in keeps the community threat feed free of spam submissions.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/login?next=/report" className="btn-primary text-sm">
              Log in with email
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/signup?next=/report" className="btn-secondary text-sm">
              Create free account
            </Link>
          </div>

          {googleConfigured && (
            <div className="pt-3 border-t border-[var(--line)] space-y-3">
              <p className="text-sm text-[var(--text-muted)]">Or continue with Google:</p>
              <GoogleSignInButton onCredential={handleCredential} text="continue_with" />
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm font-medium text-[var(--danger)]">
              {error}
            </p>
          )}
        </div>
      ) : success ? (
        <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--safe-line)] bg-[var(--safe-surface)] space-y-4 animate-reveal">
          <div className="flex items-center gap-2.5 text-[var(--safe)]">
            <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-bold">Report published</h2>
          </div>
          <p className="text-base text-[var(--text)] leading-relaxed">
            Your report is now live in the FraudShield threat feed and indexed into future scam checks.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/threats" className="btn-primary text-sm">
              View threat feed
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => setSuccess(false)}
              className="btn-secondary text-sm"
            >
              Report another message
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-[var(--text-muted)]">
              Reporting as <strong className="text-[var(--text)]">{user.email}</strong>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[44px] px-2 font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Sign out
            </button>
          </div>

          <div className="space-y-2">
            <label htmlFor="reportedMessage" className="block text-sm font-semibold text-[var(--text)]">
              Suspicious message
            </label>
            <textarea
              id="reportedMessage"
              name="reportedMessage"
              required
              rows={6}
              value={form.reportedMessage}
              onChange={handleChange}
              placeholder="Paste the SMS, WhatsApp text, email, or link you received..."
              className="field-input resize-y min-h-[144px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="category" className="block text-sm font-semibold text-[var(--text)]">
                Scam category
              </label>
              <div className="relative">
                <select
                  id="category"
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className="field-input appearance-none pr-10 cursor-pointer"
                >
                  <option value="">Choose category…</option>
                  {scamCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="country" className="block text-sm font-semibold text-[var(--text)]">
                Country (optional)
              </label>
              <input
                id="country"
                name="country"
                type="text"
                autoComplete="country-name"
                value={form.country}
                onChange={handleChange}
                placeholder="e.g. Rwanda, Kenya, Nigeria"
                className="field-input"
              />
            </div>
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
            <Flag className="h-4 w-4" aria-hidden="true" />
            {loading ? "Publishing report…" : "Publish scam report"}
          </button>
        </form>
      )}
    </div>
  );
}
