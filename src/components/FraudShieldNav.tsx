"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  ChevronDown,
  ScanText,
  Globe,
  Users,
  Info,
  Mail,
  Lock,
  LogOut,
  Terminal,
} from "lucide-react";
import { useState, useEffect, useCallback, useRef } from "react";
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

const toolItems = [
  {
    href: "/check",
    label: "Scam scanner",
    desc: "Analyze suspicious texts & screenshots",
    icon: ScanText,
  },
  {
    href: "/website",
    label: "Website check",
    desc: "Domain age, creation date, SSL & DNS",
    icon: Globe,
  },
  {
    href: "/social",
    label: "Social check",
    desc: "TikTok, Instagram & YouTube status & renames",
    icon: Users,
  },
  {
    href: "/developers",
    label: "Shield API (B2B)",
    desc: "AI safety & anti-scam API for fintechs & gov",
    icon: Terminal,
  },
];

const aboutItems = [
  {
    href: "/about",
    label: "About FraudShield",
    desc: "How our verification & threat ledger works",
    icon: Info,
  },
  {
    href: "/contact",
    label: "Contact us",
    desc: "Reach the FraudShield team",
    icon: Mail,
  },
];

type OpenDropdown = "tools" | "about" | "profile" | null;

export default function FraudShieldNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenDropdown>(null);
  const [user, setUser] = useState<NavUser | null>(null);
  const navRef = useRef<HTMLElement>(null);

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

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const handleSignOut = async () => {
    await fetch("/api/fraudshield/auth/user", { method: "DELETE" });
    setUser(null);
    setOpenMenu(null);
    setMobileOpen(false);
    window.dispatchEvent(new Event("fs-auth-changed"));
    router.refresh();
  };

  const isToolsActive = ["/check", "/website", "/social", "/developers"].includes(pathname);
  const isAboutActive = ["/about", "/contact"].includes(pathname);
  const firstName = user?.name?.split(" ")[0] || user?.email?.split("@")[0] || "Account";

  return (
    <header
      ref={navRef}
      className="sticky top-0 z-50 w-full bg-[var(--bg)]/95 backdrop-blur-sm border-b border-[var(--line)]"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setOpenMenu(null)}
          className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer shrink-0 whitespace-nowrap"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <FraudShieldLogo className="h-8 w-8 text-[var(--accent)] shrink-0" />
          <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[var(--text)]">
            FraudShield
          </span>
        </Link>

        {/* Clean Single-Line Desktop Navigation (4 items, zero wrapping) */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {/* Tools Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "tools" ? null : "tools"))}
              aria-expanded={openMenu === "tools"}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
                isToolsActive || openMenu === "tools"
                  ? "text-[var(--accent)] font-semibold bg-[var(--surface)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
              )}
            >
              <span>Tools</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  openMenu === "tools" && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {openMenu === "tools" && (
              <div className="absolute left-0 top-full mt-2 w-72 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--bg)] shadow-lg p-2 space-y-1 z-50">
                {toolItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className={cn(
                        "flex items-start gap-3 p-2.5 rounded-[var(--radius-sm)] transition-colors",
                        active ? "bg-[var(--surface)]" : "hover:bg-[var(--surface)]"
                      )}
                    >
                      <div className="h-8 w-8 rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text)]">{item.label}</p>
                        <p className="text-xs text-[var(--text-muted)] leading-snug mt-0.5">
                          {item.desc}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/threats"
            onClick={() => setOpenMenu(null)}
            aria-current={pathname === "/threats" ? "page" : undefined}
            className={cn(
              "inline-flex items-center min-h-[40px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
              pathname === "/threats"
                ? "text-[var(--accent)] font-semibold bg-[var(--surface)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
            )}
          >
            Threats
          </Link>

          <Link
            href="/report"
            onClick={() => setOpenMenu(null)}
            aria-current={pathname === "/report" ? "page" : undefined}
            className={cn(
              "inline-flex items-center min-h-[40px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
              pathname === "/report"
                ? "text-[var(--accent)] font-semibold bg-[var(--surface)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
            )}
          >
            Report
          </Link>

          {/* About Dropdown (includes Contact us) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "about" ? null : "about"))}
              aria-expanded={openMenu === "about"}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium whitespace-nowrap transition-colors cursor-pointer",
                isAboutActive || openMenu === "about"
                  ? "text-[var(--accent)] font-semibold bg-[var(--surface)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)]"
              )}
            >
              <span>About</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  openMenu === "about" && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {openMenu === "about" && (
              <div className="absolute left-0 top-full mt-2 w-64 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--bg)] shadow-lg p-2 space-y-1 z-50">
                {aboutItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className={cn(
                        "flex items-start gap-3 p-2.5 rounded-[var(--radius-sm)] transition-colors",
                        active ? "bg-[var(--surface)]" : "hover:bg-[var(--surface)]"
                      )}
                    >
                      <div className="h-8 w-8 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--line)] text-[var(--accent)] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text)]">{item.label}</p>
                        <p className="text-xs text-[var(--text-muted)] leading-snug mt-0.5">
                          {item.desc}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Right Controls: Clean Account Dropdown + Single-Line CTA */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === "profile" ? null : "profile"))}
                aria-expanded={openMenu === "profile"}
                className="inline-flex items-center gap-2 min-h-[40px] pl-1.5 pr-3 rounded-full border border-[var(--line-strong)] bg-[var(--bg)] hover:bg-[var(--surface)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserAvatar name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
                <span className="text-sm font-semibold text-[var(--text)] max-w-[110px] truncate">
                  {firstName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>

              {openMenu === "profile" && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--bg)] shadow-lg p-2 space-y-1 z-50">
                  <div className="px-2.5 py-2 border-b border-[var(--line)]">
                    <p className="text-sm font-semibold text-[var(--text)] truncate">{user.name}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">{user.email}</p>
                  </div>
                  <Link
                    href="/check"
                    onClick={() => setOpenMenu(null)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
                  >
                    <ScanText className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    Scam scanner &amp; history
                  </Link>
                  {user.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setOpenMenu(null)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
                    >
                      <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      Admin console
                    </Link>
                  )}
                  <div className="pt-1 border-t border-[var(--line)]">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--danger)] hover:bg-[var(--danger-surface)] cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center min-h-[40px] px-3.5 rounded-[var(--radius-sm)] text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Log in
            </Link>
          )}

          <Link href="/check" className="btn-primary text-sm min-h-[40px] px-4 whitespace-nowrap">
            Check now
          </Link>
        </div>

        {/* Mobile Menu Button */}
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

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="md:hidden border-t border-[var(--line)] bg-[var(--bg)] px-4 pb-6 pt-3 animate-reveal"
        >
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            <p className="px-3 pt-1 pb-1 text-xs font-semibold text-[var(--text-muted)]">Tools</p>
            {toolItems.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium",
                  pathname === link.href
                    ? "bg-[var(--surface)] text-[var(--accent)] font-semibold"
                    : "text-[var(--text)] hover:bg-[var(--surface)]"
                )}
              >
                <link.icon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                {link.label}
              </Link>
            ))}

            <p className="px-3 pt-3 pb-1 text-xs font-semibold text-[var(--text-muted)]">Community</p>
            <Link
              href="/threats"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
            >
              Threat feed
            </Link>
            <Link
              href="/report"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
            >
              Report a scam
            </Link>

            <p className="px-3 pt-3 pb-1 text-xs font-semibold text-[var(--text-muted)]">About</p>
            <Link
              href="/about"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
            >
              About FraudShield
            </Link>
            <Link
              href="/contact"
              onClick={() => setMobileOpen(false)}
              className="flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
            >
              Contact us
            </Link>
            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3.5 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)]"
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
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
