"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Loader2,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  History,
  CheckCircle2,
  Flag,
  Plus,
  Users,
  Globe,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import UserAvatar from "@/components/UserAvatar";
import type { CrossPlatformFootprint, LiveSocialProbe, SocialChangeEntry, SocialPlatform } from "@/lib/social-check";
import type { ScamReportItem } from "@/types/fraudshield";

interface SocialAccountRecord {
  id: string;
  platform: SocialPlatform;
  handle: string;
  stableId: string | null;
  displayName: string | null;
  accountStatus: string;
  verified: boolean;
  followersText: string | null;
  bio: string | null;
  avatarUrl: string | null;
  changeCount: number;
  changeHistory: SocialChangeEntry[];
  checkCount: number;
  firstSeenAt: string;
  lastCheckedAt: string;
}

interface SocialCheckResponseData {
  probe: LiveSocialProbe;
  record: SocialAccountRecord;
  footprint?: CrossPlatformFootprint;
  newlyDetectedChanges: SocialChangeEntry[];
  matchingReports: ScamReportItem[];
  riskScore: number;
  riskLevel: "Low Risk" | "Medium Risk" | "High Risk";
  summary: string;
  signals: string[];
  recommendations: string[];
}

const platforms: Array<{ id: SocialPlatform | ""; label: string }> = [
  { id: "", label: "Auto-detect URL" },
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "youtube", label: "YouTube" },
];

const examples: Array<{ label: string; platform: SocialPlatform; query: string }> = [
  { label: "YouTube: @Google", platform: "youtube", query: "https://www.youtube.com/@Google" },
  { label: "TikTok: @tiktok", platform: "tiktok", query: "https://www.tiktok.com/@tiktok" },
  { label: "Instagram: @instagram", platform: "instagram", query: "https://www.instagram.com/instagram/" },
];

function SocialCheckerInner() {
  const searchParams = useSearchParams();
  const [platform, setPlatform] = useState<SocialPlatform | "">("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SocialCheckResponseData | null>(null);

  const [showLogChange, setShowLogChange] = useState(false);
  const [prevHandle, setPrevHandle] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const [changeSaving, setChangeSaving] = useState(false);
  const [changeMsg, setChangeMsg] = useState<string | null>(null);

  const runCheck = useCallback(async (q: string, p: SocialPlatform | "") => {
    const trimmed = q.trim();
    if (!trimmed) {
      setError("Enter a TikTok, Instagram, or YouTube @username or profile URL.");
      return;
    }

    setLoading(true);
    setError(null);
    setData(null);
    setChangeMsg(null);
    setShowLogChange(false);

    try {
      const res = await fetch("/api/fraudshield/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, platform: p }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setError(json.error || "Could not verify this social account.");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error while checking social account. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const q = searchParams.get("q");
    const p = (searchParams.get("platform") || "") as SocialPlatform | "";
    if (!q) return;
    const timer = setTimeout(() => {
      setQuery(q);
      if (p) setPlatform(p);
      void runCheck(q, p);
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams, runCheck]);

  const handleLogFormerHandle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !prevHandle.trim()) return;
    setChangeSaving(true);
    setChangeMsg(null);
    try {
      const res = await fetch("/api/fraudshield/social", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: data.record.platform,
          handle: data.record.handle,
          previousHandle: prevHandle.trim(),
          note: changeNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setChangeMsg(json.error || "Sign in to log a username change.");
        return;
      }
      setData((prev) => (prev ? { ...prev, record: json.data } : prev));
      setPrevHandle("");
      setChangeNote("");
      setShowLogChange(false);
      setChangeMsg("Username change recorded in FraudShield history.");
    } catch {
      setChangeMsg("Network error while saving username change.");
    } finally {
      setChangeSaving(false);
    }
  };

  const tone =
    data?.riskLevel === "High Risk"
      ? { bg: "var(--danger-surface)", border: "var(--danger-line)", text: "var(--danger)" }
      : data?.riskLevel === "Medium Risk"
        ? { bg: "var(--caution-surface)", border: "var(--caution-line)", text: "var(--caution)" }
        : { bg: "var(--safe-surface)", border: "var(--safe-line)", text: "var(--safe)" };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header className="space-y-3 max-w-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold text-[var(--accent)]">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          TikTok · Instagram · YouTube Account Verification
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-[-0.025em] leading-[1.08] text-[var(--text)]">
          Social media account checker
        </h1>
        <p className="text-base sm:text-lg text-[var(--text-muted)]">
          Enter any @username or link to uncover all associated social accounts (Instagram, TikTok, YouTube, GitHub, Linktree, LinkedIn, X, Reddit), live account status, and tracked username changes.
        </p>
      </header>

      {/* Search & Platform Selector */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runCheck(query, platform);
        }}
        className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap gap-2">
          {platforms.map((p) => (
            <button
              key={p.id || "auto"}
              type="button"
              onClick={() => setPlatform(p.id)}
              className={cn(
                "min-h-[40px] px-3.5 rounded-[var(--radius-sm)] text-sm font-semibold border transition-colors cursor-pointer",
                platform === p.id
                  ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                  : "bg-[var(--bg)] text-[var(--text)] border-[var(--line-strong)] hover:border-[var(--accent)]"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <label htmlFor="social-handle-input" className="sr-only">
              Social profile URL or @handle
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              id="social-handle-input"
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Paste a TikTok, Instagram, or YouTube link — or enter @username"
              className="field-input !pl-10"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary px-6 shrink-0">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Checking account…
              </>
            ) : (
              "Check account"
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)] font-medium">Examples:</span>
          {examples.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setPlatform(ex.platform);
                setQuery(ex.query);
                void runCheck(ex.query, ex.platform);
              }}
              className="min-h-[34px] px-3 rounded-full border border-[var(--line-strong)] bg-[var(--bg)] hover:border-[var(--accent)] text-[var(--text)] font-medium transition-colors cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-sm font-medium text-[var(--danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {loading && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] p-10 text-center space-y-3">
          <Loader2 className="h-6 w-6 text-[var(--accent)] animate-spin mx-auto" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[var(--text)]">
            Checking profile status and username history…
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Querying live profile status, FraudShield handle-change tracker, and community scam reports.
          </p>
        </div>
      )}

      {data && !loading && (
        <section aria-label="Social media verification report" className="space-y-6 animate-reveal">
          {/* Risk & Identity Header */}
          <div
            className="rounded-[var(--radius-lg)] border p-6 space-y-4"
            style={{ backgroundColor: tone.bg, borderColor: tone.border }}
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <UserAvatar
                  name={data.record.displayName || data.record.handle}
                  email={data.record.handle}
                  avatarUrl={data.probe.avatarUrl}
                  size="md"
                  className="h-12 w-12"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-[var(--text)] truncate">
                      {data.record.displayName || `@${data.record.handle}`}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold uppercase bg-[var(--bg)] border border-[var(--line)] text-[var(--text)]">
                      {data.record.platform}
                    </span>
                    {data.probe.verified && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--safe-surface)] text-[var(--safe)] border border-[var(--safe-line)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                  </div>
                  <a
                    href={data.probe.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-mono text-[var(--accent)] hover:underline mt-0.5"
                  >
                    @{data.record.handle}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <span
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-bold border bg-[var(--bg)] shrink-0"
                style={{ borderColor: tone.border, color: tone.text }}
              >
                {data.riskLevel === "Low Risk" ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <ShieldAlert className="h-4 w-4" />
                )}
                {data.riskLevel} · {data.riskScore}/100
              </span>
            </div>

            {(data.probe.followersText || data.probe.followingText || data.probe.postsOrLikesText) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {data.probe.followersText && (
                  <span className="px-3 py-1 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--text)] tabular-nums">
                    {data.probe.followersText}
                  </span>
                )}
                {data.probe.followingText && (
                  <span className="px-3 py-1 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--text)] tabular-nums">
                    {data.probe.followingText}
                  </span>
                )}
                {data.probe.postsOrLikesText && (
                  <span className="px-3 py-1 rounded-full bg-[var(--bg)] border border-[var(--line)] text-xs font-semibold text-[var(--text)] tabular-nums">
                    {data.probe.postsOrLikesText}
                  </span>
                )}
              </div>
            )}

            <p className="text-base text-[var(--text)] leading-relaxed">{data.summary}</p>
          </div>

          {/* 4 Key Metrics Strip: Status, Name/Handle Changes, Checks, Scam Reports */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)]">
              <dt className="text-xs font-medium text-[var(--text-muted)]">Account status</dt>
              <dd className="text-base font-bold text-[var(--text)] mt-1">
                {data.probe.statusLabel}
              </dd>
            </div>
            <div className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)]">
              <dt className="text-xs font-medium text-[var(--text-muted)]">
                Tracked handle / name changes
              </dt>
              <dd
                className={cn(
                  "font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums mt-0.5",
                  data.record.changeCount >= 2
                    ? "text-[var(--danger)]"
                    : data.record.changeCount === 1
                      ? "text-[var(--caution)]"
                      : "text-[var(--safe)]"
                )}
              >
                {data.record.changeCount}
              </dd>
            </div>
            <div className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)]">
              <dt className="text-xs font-medium text-[var(--text-muted)]">Times checked</dt>
              <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
                {data.record.checkCount}
              </dd>
            </div>
            <div className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)]">
              <dt className="text-xs font-medium text-[var(--text-muted)]">Scam reports found</dt>
              <dd
                className={cn(
                  "font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums mt-0.5",
                  data.matchingReports.length > 0 ? "text-[var(--danger)]" : "text-[var(--text)]"
                )}
              >
                {data.matchingReports.length}
              </dd>
            </div>
          </dl>

          {/* Cross-Platform Associated Accounts & Digital Footprint */}
          {data.footprint && data.footprint.associatedProfiles.length > 0 && (
            <div className="p-5 sm:p-6 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[var(--text)] flex items-center gap-2">
                    <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    Associated social accounts found ({data.footprint.associatedProfiles.length})
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Every public platform linked to <span className="font-mono font-semibold text-[var(--text)]">@{data.record.handle}</span>
                    {data.footprint.oldestVerifiedDate
                      ? ` · Oldest verified account since ${data.footprint.oldestVerifiedDate}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {data.footprint.associatedProfiles.map((prof) => {
                  const isDeepCheckable =
                    prof.platform === "instagram" ||
                    prof.platform === "tiktok" ||
                    prof.platform === "youtube";

                  return (
                    <div
                      key={`${prof.platform}-${prof.url}`}
                      className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              name={prof.displayName || prof.handle}
                              email={prof.handle}
                              avatarUrl={prof.avatarUrl}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--text)] truncate">
                                {prof.label}
                              </p>
                              <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                                @{prof.handle}
                              </p>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0",
                              prof.source === "direct_probe"
                                ? "bg-[var(--safe-surface)] text-[var(--safe)] border-[var(--safe-line)]"
                                : "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--line)]"
                            )}
                          >
                            {prof.source === "direct_probe" ? "Active" : "Linked"}
                          </span>
                        </div>

                        {prof.displayName && (
                          <p className="text-xs font-semibold text-[var(--text)] truncate">
                            {prof.displayName}
                          </p>
                        )}

                        {prof.statsText && (
                          <p className="text-xs text-[var(--text-muted)] leading-snug">
                            {prof.statsText}
                          </p>
                        )}

                        {prof.joinedText && (
                          <p className="text-[11px] font-mono text-[var(--text-muted)]">
                            Joined: {prof.joinedText}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                        <a
                          href={prof.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                        >
                          Open profile
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>

                        {isDeepCheckable && prof.platform !== data.record.platform && (
                          <button
                            type="button"
                            onClick={() => {
                              setPlatform(prof.platform as SocialPlatform);
                              setQuery(prof.handle);
                              void runCheck(prof.handle, prof.platform as SocialPlatform);
                            }}
                            className="text-xs font-semibold text-[var(--text)] hover:text-[var(--accent)] cursor-pointer"
                          >
                            Inspect →
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {data.footprint.linkedWebsites.length > 0 && (
                <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Associated websites:
                  </span>
                  {data.footprint.linkedWebsites.map((site) => (
                    <Link
                      key={site}
                      href={`/website?url=${encodeURIComponent(site)}`}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs font-mono font-semibold text-[var(--text)]"
                    >
                      {site.replace(/^https?:\/\//, "")}
                      <ArrowRight className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Profile Details & Handle Change History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-3">
              <h3 className="text-base font-bold text-[var(--text)]">Profile metadata</h3>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Permanent ID</dt>
                  <dd className="font-mono text-xs text-[var(--text)] text-right truncate">
                    {data.record.stableId || "Not publicly exposed"}
                  </dd>
                </div>
                {data.probe.followersText && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Followers</dt>
                    <dd className="font-semibold text-[var(--text)]">{data.probe.followersText}</dd>
                  </div>
                )}
                {data.probe.followingText && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Following</dt>
                    <dd className="font-semibold text-[var(--text)]">{data.probe.followingText}</dd>
                  </div>
                )}
                {data.probe.postsOrLikesText && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Posts / Likes</dt>
                    <dd className="font-semibold text-[var(--text)]">{data.probe.postsOrLikesText}</dd>
                  </div>
                )}
                {data.probe.joinedText && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)]">Joined</dt>
                    <dd className="font-semibold text-[var(--text)]">{data.probe.joinedText}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">First seen on FraudShield</dt>
                  <dd className="tabular-nums text-[var(--text)]">
                    {new Date(data.record.firstSeenAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
              {data.probe.bio && (
                <p className="text-xs text-[var(--text-muted)] border-t border-[var(--line)] pt-3 leading-relaxed">
                  {data.probe.bio}
                </p>
              )}
              <p className="text-xs text-[var(--text-muted)] bg-[var(--surface)] p-3 rounded-[var(--radius-sm)] leading-relaxed">
                {data.probe.platformDataNote}
              </p>
            </div>

            <div className="lg:col-span-7 p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[var(--text)] flex items-center gap-2">
                  <History className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  Username &amp; identity change log ({data.record.changeCount})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowLogChange((v) => !v)}
                  className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--text)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Log former username
                </button>
              </div>

              {showLogChange && (
                <form
                  onSubmit={handleLogFormerHandle}
                  className="p-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] space-y-3"
                >
                  <p className="text-xs text-[var(--text-muted)]">
                    Saw @{data.record.handle} operating under a different username earlier? Log it so others see the change count.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={prevHandle}
                      onChange={(e) => setPrevHandle(e.target.value)}
                      placeholder="Previous @username"
                      className="field-input text-sm min-h-[40px]"
                    />
                    <input
                      type="text"
                      value={changeNote}
                      onChange={(e) => setChangeNote(e.target.value)}
                      placeholder="Note (e.g. Changed from forex page)"
                      className="field-input text-sm min-h-[40px]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={changeSaving}
                      className="btn-primary text-xs min-h-[38px] px-4"
                    >
                      {changeSaving ? "Saving…" : "Save username change"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLogChange(false)}
                      className="btn-secondary text-xs min-h-[38px] px-3"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {changeMsg && (
                <p className="text-xs font-medium text-[var(--accent)]">{changeMsg}</p>
              )}

              {data.record.changeHistory.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] py-3">
                  No username or display-name changes detected in FraudShield yet. Future checks on this account will automatically log any rename.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
                  {data.record.changeHistory.map((ch, idx) => (
                    <li key={idx} className="py-3 text-sm space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text)]">
                          <span className="font-mono text-[var(--text-muted)]">{ch.from}</span>
                          {" → "}
                          <span className="font-mono text-[var(--danger)]">{ch.to}</span>
                        </span>
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                          {new Date(ch.detectedAt).toLocaleDateString()}
                        </span>
                      </div>
                      {ch.note && <p className="text-xs text-[var(--text-muted)]">{ch.note}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Signals & Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-2.5">
              <h3 className="text-base font-bold text-[var(--text)]">Risk signals</h3>
              <ul className="space-y-2 text-sm text-[var(--text)] list-disc pl-5 leading-relaxed">
                {data.signals.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-2.5">
              <h3 className="text-base font-bold text-[var(--text)]">How to verify further</h3>
              <ul className="space-y-2 text-sm text-[var(--text)] list-disc pl-5 leading-relaxed">
                {data.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/report" className="btn-primary text-sm">
              <Flag className="h-4 w-4" aria-hidden="true" />
              Report @{data.record.handle} as a scam
            </Link>
            <Link href="/check" className="btn-secondary text-sm">
              Check a screenshot from this account
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

export default function SocialCheckPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-[var(--text-muted)]">
          Loading social account checker…
        </div>
      }
    >
      <SocialCheckerInner />
    </Suspense>
  );
}
