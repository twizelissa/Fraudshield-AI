"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

function hasRealSupabase(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return Boolean(
    url &&
      key &&
      !url.includes("your-project.supabase.co") &&
      !key.includes("your-anon-key")
  );
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (cfg: {
        client_id: string;
        callback: (r: { credential: string }) => void;
      }) => void;
      renderButton: (el: HTMLElement, opts: Record<string, string | number>) => void;
    };
  };
}

const getGoogle = () => (window as unknown as { google?: GoogleIdentity }).google;

const labelMap = {
  continue_with: "Continue with Google",
  signin_with: "Sign in with Google",
  signup_with: "Sign up with Google",
};

export default function GoogleSignInButton({
  onCredential,
  text = "continue_with",
  nextPath = "/check",
  onError,
}: {
  onCredential: (credential: string) => void;
  text?: "continue_with" | "signup_with" | "signin_with";
  nextPath?: string;
  onError?: (message: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [setupHint, setSetupHint] = useState<string | null>(null);

  // Always prefer full Supabase Google OAuth when Supabase is configured
  // (works reliably across Brave/Chrome/Safari without GSI third-party cookie/tokeninfo issues)
  const useSupabaseOAuth = hasRealSupabase();
  const useGsiOnly = !useSupabaseOAuth && Boolean(GOOGLE_CLIENT_ID);

  useEffect(() => {
    callback.current = onCredential;
  });

  useEffect(() => {
    if (!useGsiOnly) return;
    const init = () => {
      const google = getGoogle();
      if (!google || !ref.current) return;
      ref.current.innerHTML = "";
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (r) => callback.current(r.credential),
      });
      google.accounts.id.renderButton(ref.current, {
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text,
        width: 340,
      });
    };
    if (getGoogle()) return init();
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener("load", init);
      return () => existing.removeEventListener("load", init);
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = init;
    document.head.appendChild(script);
  }, [text, useGsiOnly]);

  const handleGoogleOAuthClick = async () => {
    setSetupHint(null);
    if (useSupabaseOAuth) {
      setOauthLoading(true);
      try {
        const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
        const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
        const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseAnonKey },
        }).catch(() => null);

        if (settingsRes?.ok) {
          const settings = (await settingsRes.json().catch(() => null)) as {
            external?: { google?: boolean };
          } | null;
          if (settings?.external && settings.external.google === false) {
            setSetupHint(
              "Google provider is not enabled in Supabase yet. Enable Google under Authentication → Providers in your Supabase dashboard."
            );
            setOauthLoading(false);
            return;
          }
        }

        const supabase = createClient();
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            queryParams: {
              prompt: "select_account",
            },
          },
        });
        if (error) {
          const msg = error.message || "Google sign-in failed.";
          if (onError) onError(msg);
          else setSetupHint(msg);
          setOauthLoading(false);
        }
      } catch {
        const msg = "Could not start Google sign-in. Try again.";
        if (onError) onError(msg);
        else setSetupHint(msg);
        setOauthLoading(false);
      }
      return;
    }

    setSetupHint(
      "Google sign-in requires Supabase Google Auth or NEXT_PUBLIC_GOOGLE_CLIENT_ID in .env.local."
    );
  };

  if (useGsiOnly) {
    return (
      <div className="w-full flex justify-center min-h-[44px]">
        <div ref={ref} className="flex justify-center" />
      </div>
    );
  }

  return (
    <div className="space-y-2.5 w-full">
      <button
        type="button"
        onClick={() => void handleGoogleOAuthClick()}
        disabled={oauthLoading}
        className="w-full min-h-[44px] px-4 py-2.5 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--bg)] hover:bg-[var(--surface-raised)] text-[0.9375rem] font-semibold text-[var(--text)] flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-50"
      >
        {oauthLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
        ) : (
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span>{oauthLoading ? "Redirecting to Google…" : labelMap[text]}</span>
      </button>

      {setupHint && (
        <div
          role="status"
          className="flex items-start gap-2 p-3 rounded-[var(--radius-sm)] bg-[var(--caution-surface)] border border-[var(--caution-line)] text-xs text-[var(--caution)] leading-relaxed"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{setupHint}</span>
        </div>
      )}
    </div>
  );
}
