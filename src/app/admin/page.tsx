"use client";

import { useState, useEffect, useCallback } from "react";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import UserAvatar from "@/components/UserAvatar";
import {
  Search,
  ChevronDown,
  Trash2,
  Loader2,
  AlertCircle,
  Lock,
  Copy,
  Check,
  X,
} from "lucide-react";
import { ScamReportItem, ContactMessageItem } from "@/types/fraudshield";

interface RecentScan {
  id: string;
  inputText: string;
  riskScore: number;
  riskLevel: string;
  scamCategory: string;
  hasImage: boolean;
  imageUrl?: string | null;
  confidenceLevel: string;
  createdAt: string;
}

interface StorageStatus {
  mainDatabase: "supabase" | "sqlite-fallback";
  supabaseConfigured: boolean;
  googleDrive: {
    configured: boolean;
    mode: string;
    folderConfigured: boolean;
  };
}

const categories = [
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

interface AdminAccountStats {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  provider: string;
  role: string;
  createdAt: string;
  scanTries: number;
  highRiskTries: number;
  imageScans: number;
  reportsCount: number;
  lastScanAt: string | null;
}

type AdminTab = "reports" | "scans" | "accounts" | "contacts";

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>("reports");
  const [reports, setReports] = useState<ScamReportItem[]>([]);
  const [scans, setScans] = useState<RecentScan[]>([]);
  const [contacts, setContacts] = useState<ContactMessageItem[]>([]);
  const [accounts, setAccounts] = useState<AdminAccountStats[]>([]);
  const [totalScanTries, setTotalScanTries] = useState(0);
  const [guestScanTries, setGuestScanTries] = useState(0);
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<ScamReportItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadConsoleData = useCallback(async (searchVal = "", catVal = "") => {
    setLoading(true);
    setError(null);
    try {
      const qParams = new URLSearchParams();
      if (searchVal.trim()) qParams.set("q", searchVal.trim());
      if (catVal) qParams.set("category", catVal);

      const [reportsRes, statsRes, contactsRes, usersRes] = await Promise.all([
        fetch(`/api/fraudshield/complaints?${qParams.toString()}`, { cache: "no-store" }),
        fetch("/api/fraudshield/stats", { cache: "no-store" }),
        fetch("/api/fraudshield/contact", { cache: "no-store" }),
        fetch("/api/fraudshield/admin/users", { cache: "no-store" }),
      ]);

      const [reportsJson, statsJson, contactsJson, usersJson] = await Promise.all([
        reportsRes.json(),
        statsRes.json(),
        contactsRes.json(),
        usersRes.json().catch(() => ({ success: false })),
      ]);

      if (reportsJson.success) setReports(reportsJson.data || []);
      if (statsJson.success && statsJson.data?.recentScans) {
        setScans(statsJson.data.recentScans);
      }
      if (statsJson.success && typeof statsJson.data?.totalScans === "number") {
        setTotalScanTries(statsJson.data.totalScans);
      }
      if (statsJson.success && statsJson.data?.storage) {
        setStorageStatus(statsJson.data.storage);
      }
      if (contactsJson.success) setContacts(contactsJson.data || []);
      if (usersJson.success && usersJson.data) {
        setAccounts(usersJson.data.accounts || []);
        setTotalScanTries(usersJson.data.totalScanTries ?? 0);
        setGuestScanTries(usersJson.data.guestScanTries ?? 0);
      }
    } catch {
      setError("Could not load admin console records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/fraudshield/auth/user", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.role === "admin") {
          setAdminEmail(d.user.email);
          void loadConsoleData();
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, [loadConsoleData]);

  useEffect(() => {
    if (!adminEmail) return;
    const timer = setTimeout(() => {
      void loadConsoleData(search, category);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const handleEmailAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/fraudshield/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailInput.trim(), password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setAuthError(data.error || "Incorrect credentials.");
        return;
      }
      if (data.user?.role !== "admin") {
        setAuthError("This account does not have administrator access.");
        return;
      }
      setAdminEmail(data.user.email);
      window.dispatchEvent(new Event("fs-auth-changed"));
      void loadConsoleData();
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleCredential = async (credential: string) => {
    setAuthError(null);
    const res = await fetch("/api/fraudshield/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential }),
    });
    const result = await res.json();
    if (!res.ok || !result.success) {
      setAuthError(result.error || "Account is not authorized as admin.");
      return;
    }
    setAdminEmail(result.email);
    window.dispatchEvent(new Event("fs-auth-changed"));
    void loadConsoleData();
  };

  const handleDeleteReport = async (id: string) => {
    if (!window.confirm("Remove this scam report from the database?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/fraudshield/complaints?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setReports((prev) => prev.filter((r) => r.id !== id));
        if (selectedReport?.id === id) setSelectedReport(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/fraudshield/auth/user", { method: "DELETE" });
    setAdminEmail(null);
    setReports([]);
    setScans([]);
    setContacts([]);
    setAccounts([]);
    window.dispatchEvent(new Event("fs-auth-changed"));
  };

  const handleCopyPayload = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!authChecked) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-base text-[var(--text-muted)]">
        Checking administrator session…
      </div>
    );
  }

  if (!adminEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:py-24 space-y-6">
        <div className="space-y-2">
          <Lock className="h-7 w-7 text-[var(--accent)]" aria-hidden="true" />
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text)]">
            Admin console
          </h1>
          <p className="text-base text-[var(--text-muted)]">
            Sign in with an authorized administrator email to manage reports, scans, and inquiries.
          </p>
        </div>

        <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-5">
          <div className="space-y-4">
            <GoogleSignInButton
              onCredential={handleGoogleCredential}
              text="signin_with"
              nextPath="/admin"
              onError={setAuthError}
            />
            <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--line)]" />
              <span>or email login</span>
              <span className="h-px flex-1 bg-[var(--line)]" />
            </div>
          </div>

          <form onSubmit={handleEmailAdminLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-sm font-semibold text-[var(--text)]">
                Admin email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="admin@fraudshield.app"
                className="field-input"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-sm font-semibold text-[var(--text)]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                className="field-input"
              />
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3.5 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-sm font-medium text-[var(--danger)]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <button type="submit" disabled={authLoading} className="btn-primary w-full">
              {authLoading ? "Verifying…" : "Sign in to admin console"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-[-0.02em] text-[var(--text)]">
            FraudShield security console
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Signed in as <strong className="text-[var(--text)]">{adminEmail}</strong>
          </p>
        </div>
        <button type="button" onClick={handleLogout} className="btn-secondary text-sm self-start">
          Log out
        </button>
      </header>

      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 p-5 rounded-[var(--radius-md)] bg-[var(--surface)]">
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Signed-in accounts</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {accounts.length}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Total scan tries</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {totalScanTries}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Community reports</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {reports.length}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Contact inquiries</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {contacts.length}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Main storage</dt>
          <dd className="text-sm font-semibold text-[var(--text)] mt-1.5">
            {storageStatus?.supabaseConfigured ? "Supabase PostgreSQL" : "Local SQLite fallback"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Image storage</dt>
          <dd className="text-sm font-semibold text-[var(--text)] mt-1.5">
            {storageStatus?.googleDrive.configured ? "Google Drive active" : "Google Drive pending"}
          </dd>
        </div>
      </dl>

      <div role="tablist" aria-label="Admin sections" className="flex flex-wrap gap-2 border-b border-[var(--line)] pb-3">
        {(
          [
            { id: "accounts", label: `Accounts & tries (${accounts.length})` },
            { id: "reports", label: `Threat reports (${reports.length})` },
            { id: "scans", label: `Scan logs (${scans.length})` },
            { id: "contacts", label: `Contact inquiries (${contacts.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] px-4 rounded-[var(--radius-sm)] text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? "bg-[var(--accent)] text-[var(--text-on-ink)]"
                : "bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-raised)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-sm font-medium text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {activeTab === "reports" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadConsoleData(search, category);
            }}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-6 space-y-1.5">
              <label htmlFor="admin-search" className="block text-sm font-semibold text-[var(--text)]">
                Search reports or submitter email
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="admin-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Keyword, email, or country"
                  className="field-input pl-10"
                />
              </div>
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label htmlFor="admin-category" className="block text-sm font-semibold text-[var(--text)]">
                Category
              </label>
              <div className="relative">
                <select
                  id="admin-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="field-input appearance-none pr-10 cursor-pointer"
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <button type="submit" className="btn-primary w-full text-sm">
                Filter
              </button>
            </div>
          </form>

          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="h-6 w-6 text-[var(--accent)] animate-spin mx-auto" />
            </div>
          ) : reports.length === 0 ? (
            <p className="p-8 rounded-[var(--radius-md)] bg-[var(--surface)] text-base text-[var(--text-muted)]">
              No reports found for this filter.
            </p>
          ) : (
            <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {reports.map((report) => (
                <div
                  key={report.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                      <span className="font-semibold text-[var(--text)]">
                        {report.category || "General"}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {report.userEmail || "Anonymous"}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        {report.country || "Global"} —{" "}
                        {new Date(report.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text)] line-clamp-2">
                      {report.reportedMessage}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedReport(report)}
                      className="btn-secondary text-sm px-3.5"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === report.id}
                      onClick={() => void handleDeleteReport(report.id)}
                      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border border-[var(--danger-line)] bg-[var(--danger-surface)] text-[var(--danger)] hover:bg-[var(--danger)] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                      aria-label="Delete report"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "accounts" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--text-muted)]">
            <span>
              Registered accounts: <strong className="text-[var(--text)]">{accounts.length}</strong>
            </span>
            <span>
              Anonymous guest scan tries: <strong className="text-[var(--text)] tabular-nums">{guestScanTries}</strong>
            </span>
          </div>

          {accounts.length === 0 ? (
            <p className="py-8 text-base text-[var(--text-muted)] border-y border-[var(--line)]">
              No signed-in accounts recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)]">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Sign-in method</th>
                    <th className="px-4 py-3">Scan tries</th>
                    <th className="px-4 py-3">High risk</th>
                    <th className="px-4 py-3">Image scans</th>
                    <th className="px-4 py-3">Reports</th>
                    <th className="px-4 py-3">Last activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {accounts.map((acc) => (
                    <tr key={acc.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <UserAvatar
                            name={acc.fullName}
                            email={acc.email}
                            avatarUrl={acc.avatarUrl}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text)] truncate">
                              {acc.fullName}
                              {acc.role === "admin" && (
                                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
                                  Admin
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] truncate">
                              {acc.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 capitalize text-xs font-medium text-[var(--text-muted)]">
                        {acc.provider}
                      </td>
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] font-bold tabular-nums text-[var(--text)]">
                        {acc.scanTries}
                      </td>
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] tabular-nums text-[var(--danger)]">
                        {acc.highRiskTries}
                      </td>
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] tabular-nums text-[var(--text-muted)]">
                        {acc.imageScans}
                      </td>
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] tabular-nums text-[var(--text-muted)]">
                        {acc.reportsCount}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                        {acc.lastScanAt
                          ? new Date(acc.lastScanAt).toLocaleString()
                          : `Joined ${new Date(acc.createdAt).toLocaleDateString()}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "scans" && (
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {scans.length === 0 ? (
            <p className="py-8 text-base text-[var(--text-muted)]">No scans logged yet.</p>
          ) : (
            scans.map((scan) => (
              <div key={scan.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                    <span className="font-semibold text-[var(--text)]">{scan.scamCategory}</span>
                    <span className="text-[var(--text-muted)]">
                      {scan.hasImage ? "Screenshot" : "Text"}
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {new Date(scan.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-muted)] line-clamp-2">{scan.inputText}</p>
                </div>
                <span className="font-[family-name:var(--font-mono)] text-sm font-semibold tabular-nums px-3 py-1 rounded-full bg-[var(--surface)] text-[var(--text)] shrink-0 self-start">
                  {scan.riskScore}/100 ({scan.riskLevel})
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "contacts" && (
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {contacts.length === 0 ? (
            <p className="py-8 text-base text-[var(--text-muted)]">No contact messages yet.</p>
          ) : (
            contacts.map((item) => (
              <div key={item.id} className="py-4 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-[var(--text)]">
                    {item.name} ({item.email})
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {item.topic} — {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm text-[var(--text)] whitespace-pre-wrap">{item.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {selectedReport && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="w-full max-w-xl rounded-[var(--radius-lg)] bg-[var(--bg)] border border-[var(--line)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[var(--surface)] border-b border-[var(--line)] flex items-center justify-between">
              <span className="font-[family-name:var(--font-mono)] text-sm font-semibold">
                #fs-{selectedReport.id.slice(0, 8)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="p-4 rounded-[var(--radius-md)] bg-[var(--surface)] text-sm whitespace-pre-wrap max-h-64 overflow-y-auto">
                {selectedReport.reportedMessage}
              </div>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyPayload(selectedReport.reportedMessage, selectedReport.id)
                  }
                  className="btn-primary text-sm"
                >
                  {copiedId === selectedReport.id ? (
                    <>
                      <Check className="h-4 w-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy text
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="btn-secondary text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
