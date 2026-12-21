"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import FraudShieldLogo from "@/components/FraudShieldLogo";
import UserAvatar from "@/components/UserAvatar";

interface NavUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  avatarUrl?: string | null;
}

const navLinks = [
  { href: "/check", label: "AI Workspace" },
  { href: "/website", label: "Website check" },
  { href: "/threats", label: "Threat feed" },
  { href: "/report", label: "Report" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function FraudShieldNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<NavUser | null>(null);

  const loadUser = useCallback(async () => {
    try {
      const res = await fetch("/api/fraudshield/auth/user", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user ?? null);
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadUser();
    }, 0);
    const onAuthChange = () => {
      void loadUser();
    };
    window.addEventListener("fs-auth-changed", onAuthChange);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("fs-auth-changed", onAuthChange);
    };
  }, [loadUser, pathname]);

  const handleSignOut = async () => {
    await fetch("/api/fraudshield/auth/user", { method: "DELETE" });
    setUser(null);
    setMobileOpen(false);
    window.dispatchEvent(new Event("fs-auth-changed"));
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-[var(--bg)] border-b border-[var(--line)]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer shrink-0"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <FraudShieldLogo className="h-8 w-8 text-[var(--accent)] shrink-0" />
          <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[var(--text)]">
            FraudShield
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-[0.9375rem] font-medium transition-colors cursor-pointer",
                  isActive
                    ? "text-[var(--accent)] font-semibold bg-[var(--surface)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
                )}
              >
                {link.label}
              </Link>
            );
          })}
          {user?.role === "admin" && (
            <Link
              href="/admin"
              aria-current={pathname === "/admin" ? "page" : undefined}
              className={cn(
                "inline-flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-[0.9375rem] font-medium transition-colors cursor-pointer",
                pathname === "/admin"
                  ? "text-[var(--accent)] font-semibold bg-[var(--surface)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
              )}
            >
              Admin
            </Link>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <div className="inline-flex items-center gap-2 px-2">
                <UserAvatar name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
                <span className="text-sm font-medium text-[var(--text)] max-w-[140px] truncate">
                  {user.name}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center min-h-[44px] px-3 rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-[0.9375rem] font-semibold text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
            >
              Log in
            </Link>
          )}

          <Link href="/check" className="btn-primary text-sm px-4">
            {user ? "Open AI workspace" : "Scan a message"}
          </Link>
        </div>

        <button
          type="button"
          className="md:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="md:hidden border-t border-[var(--line)] bg-[var(--bg)] px-4 pb-6 pt-3 animate-reveal"
        >
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-base font-medium transition-colors cursor-pointer",
                    isActive
                      ? "bg-[var(--surface)] text-[var(--accent)] font-semibold"
                      : "text-[var(--text)] hover:bg-[var(--surface)]"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-base font-medium text-[var(--text)] hover:bg-[var(--surface)] cursor-pointer"
              >
                Admin console
              </Link>
            )}

            <div className="pt-3 mt-2 border-t border-[var(--line)] flex flex-col gap-2">
              {user ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-[var(--radius-sm)] bg-[var(--surface)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
                    <span className="text-sm font-medium text-[var(--text)] truncate">
                      {user.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[44px] px-3 text-sm font-semibold text-[var(--danger)] cursor-pointer shrink-0"
                  >
                    Log out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-secondary w-full text-sm"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="btn-secondary w-full text-sm"
                  >
                    Create account
                  </Link>
                </div>
              )}

              <Link
                href="/check"
                onClick={() => setMobileOpen(false)}
                className="btn-primary w-full text-sm"
              >
                Scan a message
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
