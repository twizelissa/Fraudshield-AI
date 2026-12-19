"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Loader2, AlertCircle } from "lucide-react";
import FraudShieldLogo from "@/components/FraudShieldLogo";
import GoogleSignInButton from "@/components/GoogleSignInButton";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/fraudshield/auth/user")
      .then((r) => r.json())
      .then((d) => setGoogleConfigured(Boolean(d.providers?.googleOneTap)))
      .catch(() => {});
  }, []);

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!email.trim()) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/fraudshield/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not create your account.");
        return;
      }

      window.dispatchEvent(new Event("fs-auth-changed"));
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error while creating your account. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setError(null);
    const res = await fetch("/api/fraudshield/auth/user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential }),
    });
    const data = await res.json();
    if (data.success) {
      window.dispatchEvent(new Event("fs-auth-changed"));
      router.push(nextPath);
      router.refresh();
    } else {
      setError(data.error || "Google sign-up failed.");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 sm:px-6 py-16 sm:py-24 space-y-8">
      <div className="space-y-3">
        <Link href="/" className="inline-flex items-center gap-2.5 min-h-[44px]">
          <FraudShieldLogo className="h-8 w-8 text-[var(--accent)]" />
          <span className="font-[family-name:var(--font-display)] text-lg font-bold text-[var(--text)]">
            FraudShield
          </span>
        </Link>
        <h1 className="text-3xl font-bold tracking-[-0.02em] text-[var(--text)]">
          Create account
        </h1>
        <p className="text-base text-[var(--text-muted)]">
          Join the FraudShield community to report scams and protect others.
        </p>
      </div>

      <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-6">
        {googleConfigured && (
          <div className="space-y-4">
            <GoogleSignInButton onCredential={handleGoogleCredential} text="signup_with" />
            <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--line)]" />
              <span>or use email</span>
              <span className="h-px flex-1 bg-[var(--line)]" />
            </div>
          </div>
        )}

        <form onSubmit={handleEmailSignup} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="signup-name" className="block text-sm font-semibold text-[var(--text)]">
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Aline Uwimana"
              required
              className="field-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-email" className="block text-sm font-semibold text-[var(--text)]">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              required
              className="field-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="signup-password" className="block text-sm font-semibold text-[var(--text)]">
              Password (at least 6 characters)
            </label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Create a password"
              minLength={6}
              required
              className="field-input"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3.5 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-sm font-medium text-[var(--danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creating account…
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>

      <p className="text-sm text-[var(--text-muted)]">
        Already have an account?{" "}
        <Link
          href={`/login${nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`}
          className="font-semibold text-[var(--accent)] hover:underline"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-20 text-base text-[var(--text-muted)]">
          Loading sign-up…
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}
