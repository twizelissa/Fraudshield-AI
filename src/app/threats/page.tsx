"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  ChevronDown,
  Copy,
  Check,
  X,
  Loader2,
  ThumbsUp,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { ScamReportItem } from "@/types/fraudshield";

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

export default function ThreatsPage() {
  const [reports, setReports] = useState<ScamReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<ScamReportItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [upvotingId, setUpvotingId] = useState<string | null>(null);

  const [upvotedIds, setUpvotedIds] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("fs-upvoted-ids");
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const fetchReports = useCallback(async (searchVal: string, catVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const qParams = new URLSearchParams();
      if (searchVal.trim()) qParams.set("q", searchVal.trim());
      if (catVal) qParams.set("category", catVal);

      const res = await fetch(`/api/fraudshield/complaints?${qParams.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`Could not load threat feed (${res.status}).`);
      }
      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error || "Unable to load threat reports.");
      }
      setReports(result.data || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load threat reports. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchReports(search, category);
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedReport(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchReports(search, category);
  };

  const handleUpvote = async (e: React.MouseEvent, report: ScamReportItem) => {
    e.stopPropagation();
    if (upvotingId === report.id) return;

    const alreadyUpvoted = upvotedIds.includes(report.id);
    const direction = alreadyUpvoted ? "down" : "up";
    setUpvotingId(report.id);

    try {
      const res = await fetch(`/api/fraudshield/complaints/${report.id}/upvote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      const result = await res.json();
      if (res.ok && result.success) {
        const nextIds = alreadyUpvoted
          ? upvotedIds.filter((x) => x !== report.id)
          : [...upvotedIds, report.id];
        setUpvotedIds(nextIds);
        localStorage.setItem("fs-upvoted-ids", JSON.stringify(nextIds));

        setReports((prev) =>
          prev.map((item) =>
            item.id === report.id ? { ...item, upvotes: result.data.upvotes } : item
          )
        );
        setSelectedReport((prev) =>
          prev && prev.id === report.id ? { ...prev, upvotes: result.data.upvotes } : prev
        );
      }
    } finally {
      setUpvotingId(null);
    }
  };

  const handleCopyPayload = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const totalSignals = reports.length;
  const categoriesPresent = new Set(reports.map((r) => r.category).filter(Boolean)).size;
  const countriesPresent = new Set(reports.map((r) => r.country).filter(Boolean)).size;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-[var(--text)]">
            Threat feed
          </h1>
          <p className="text-base text-[var(--text-muted)] max-w-[54ch]">
            Verified scam messages reported by the community. Upvote scams you’ve also received to help prioritize warnings.
          </p>
        </div>
        <Link href="/report" className="btn-primary text-sm shrink-0">
          Report a scam
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </header>

      <dl className="grid grid-cols-3 gap-4 p-5 rounded-[var(--radius-md)] bg-[var(--surface)]">
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Matching reports</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {totalSignals}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Categories</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {categoriesPresent}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-[var(--text-muted)]">Countries</dt>
          <dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--text)] mt-0.5">
            {countriesPresent}
          </dd>
        </div>
      </dl>

      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-6 space-y-1.5">
          <label htmlFor="threat-search" className="block text-sm font-semibold text-[var(--text)]">
            Search keywords or country
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              id="threat-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. scholarship, parcel, Kenya"
              className="field-input pl-10"
            />
          </div>
        </div>

        <div className="md:col-span-4 space-y-1.5">
          <label htmlFor="threat-category" className="block text-sm font-semibold text-[var(--text)]">
            Category
          </label>
          <div className="relative">
            <select
              id="threat-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="field-input appearance-none pr-10 cursor-pointer"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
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

        <div className="md:col-span-2">
          <button type="submit" className="btn-primary w-full text-sm">
            Filter
          </button>
        </div>
      </form>

      {loading ? (
        <div className="py-16 text-center space-y-2">
          <Loader2 className="h-6 w-6 text-[var(--accent)] animate-spin mx-auto" aria-hidden="true" />
          <p className="text-base text-[var(--text-muted)]">Loading threat reports…</p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="p-6 rounded-[var(--radius-md)] bg-[var(--danger-surface)] border border-[var(--danger-line)] space-y-3"
        >
          <div className="flex items-center gap-2 font-semibold text-[var(--danger)]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchReports(search, category)}
            className="btn-secondary text-sm"
          >
            Try again
          </button>
        </div>
      ) : reports.length === 0 ? (
        <div className="p-12 rounded-[var(--radius-md)] bg-[var(--surface)] text-center space-y-3">
          <h2 className="text-lg font-semibold text-[var(--text)]">No matching reports</h2>
          <p className="text-base text-[var(--text-muted)] max-w-[44ch] mx-auto">
            Try clearing your filter or search terms, or report a new scam message to alert the community.
          </p>
          {(search || category) && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("");
                void fetchReports("", "");
              }}
              className="btn-secondary text-sm"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {reports.map((report) => {
            const isUpvoted = upvotedIds.includes(report.id);
            return (
              <article
                key={report.id}
                className="py-5 sm:py-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                    <span className="font-semibold text-[var(--text)]">
                      {report.category || "General scam"}
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {report.country || "Global"} —{" "}
                      {new Date(report.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-base text-[var(--text)] leading-relaxed line-clamp-3 max-w-[68ch]">
                    “{report.reportedMessage}”
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedReport(report)}
                      className="inline-flex items-center min-h-[44px] text-sm font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Read full message
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => void handleUpvote(e, report)}
                    disabled={upvotingId === report.id}
                    aria-pressed={isUpvoted}
                    aria-label={isUpvoted ? "Remove confirmation vote" : "Confirm you saw this scam"}
                    className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-[var(--radius-sm)] border text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                      isUpvoted
                        ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--text-on-ink)]"
                        : "bg-[var(--bg)] border-[var(--line-strong)] text-[var(--text)] hover:bg-[var(--surface)]"
                    }`}
                  >
                    <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                    <span>{report.upvotes ?? 0}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="w-full max-w-xl rounded-[var(--radius-lg)] bg-[var(--bg)] border border-[var(--line)] overflow-hidden animate-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[var(--surface)] border-b border-[var(--line)] flex items-center justify-between gap-4">
              <h2
                id="report-dialog-title"
                className="text-base font-bold text-[var(--text)] font-[family-name:var(--font-mono)]"
              >
                Report #fs-{selectedReport.id.slice(0, 8)}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] text-[var(--text)] hover:bg-[var(--surface-raised)] transition-colors cursor-pointer"
                aria-label="Close report"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <dt className="text-[var(--text-muted)]">Category</dt>
                  <dd className="font-semibold text-[var(--text)] mt-0.5">
                    {selectedReport.category || "General"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Region</dt>
                  <dd className="font-semibold text-[var(--text)] mt-0.5">
                    {selectedReport.country || "Global"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)]">Logged</dt>
                  <dd className="font-semibold text-[var(--text)] tabular-nums mt-0.5">
                    {new Date(selectedReport.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>

              <div className="p-4 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)] text-base text-[var(--text)] leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto select-all">
                {selectedReport.reportedMessage}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyPayload(selectedReport.reportedMessage, selectedReport.id)
                  }
                  className="btn-primary text-sm"
                >
                  {copiedId === selectedReport.id ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Copied message
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      Copy message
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
