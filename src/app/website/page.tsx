"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Globe,
  Search,
  Loader2,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  Server,
  ExternalLink,
  ArrowRight,
  Flag,
  MapPin,
} from "lucide-react";
import { DomainAgeInfo } from "@/types/fraudshield";

interface WebsiteCheckResult {
  id: string;
  domainInfo: DomainAgeInfo;
  httpInfo: {
    reachable: boolean;
    usesHttps: boolean;
    statusCode: number | null;
    finalUrl: string | null;
    redirectedToDifferentDomain: boolean;
    pageTitle: string | null;
  };
  dnsInfo: {
    ipAddresses: string[];
    mxRecords: string[];
    nameservers: string[];
  };
  locationInfo?: {
    serverIp: string | null;
    serverCountry: string | null;
    serverCountryCode: string | null;
    serverCity: string | null;
    serverRegion: string | null;
    hostingOrg: string | null;
    isp: string | null;
    asn: number | null;
    isCdnProxy: boolean;
    likelyCountry: string | null;
    likelyCountrySource: string | null;
    note: string;
  };
  riskScore: number;
  riskLevel: "Low Risk" | "Medium Risk" | "High Risk";
  summary: string;
  signals: string[];
  recommendations: string[];
}

const sampleDomains = [
  "domarilabs.tech",
  "google.com",
  "usps-redelivery-tracking-secure.com",
];

function WebsiteCheckInner() {
  const searchParams = useSearchParams();
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WebsiteCheckResult | null>(null);

  const runCheck = useCallback(async (target: string) => {
    const trimmed = target.trim();
    if (!trimmed) {
      setError("Enter a website domain or URL to inspect (e.g. domarilabs.tech).");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/fraudshield/website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        setError(json.error || "Could not check this website. Verify the domain and try again.");
        return;
      }
      setResult(json.data);
    } catch {
      setError("Network error while checking website age and SSL. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = searchParams.get("url");
    if (!initial) return;
    const timer = setTimeout(() => {
      setUrlInput(initial);
      void runCheck(initial);
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams, runCheck]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runCheck(urlInput);
  };

  const statusTone =
    result?.riskLevel === "High Risk"
      ? {
          bg: "var(--danger-surface)",
          border: "var(--danger-line)",
          text: "var(--danger)",
        }
      : result?.riskLevel === "Medium Risk"
        ? {
            bg: "var(--caution-surface)",
            border: "var(--caution-line)",
            text: "var(--caution)",
          }
        : {
            bg: "var(--safe-surface)",
            border: "var(--safe-line)",
            text: "var(--safe)",
          };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header className="space-y-3 max-w-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--line)] text-xs font-semibold text-[var(--accent)]">
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          Live ICANN RDAP + HTTPS + DNS Check
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-[-0.025em] leading-[1.08] text-[var(--text)]">
          Website &amp; domain age checker
        </h1>
        <p className="text-base sm:text-lg text-[var(--text-muted)]">
          Inspect when a website was created, how old its domain is, when it expires, and whether HTTPS and DNS records look trustworthy before you trust or pay.
        </p>
      </header>

      {/* Search Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <label htmlFor="website-domain-input" className="sr-only">
              Website domain or URL
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              id="website-domain-input"
              type="text"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter a domain or URL, e.g. domarilabs.tech"
              className="field-input !pl-10"
              autoComplete="url"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary px-6 shrink-0">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Checking domain…
              </>
            ) : (
              <>
                Check website
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)] font-medium">Try an example:</span>
          {sampleDomains.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setUrlInput(sample);
                void runCheck(sample);
              }}
              className="min-h-[34px] px-3 rounded-full border border-[var(--line-strong)] bg-[var(--bg)] hover:border-[var(--accent)] text-[var(--text)] font-mono transition-colors cursor-pointer"
            >
              {sample}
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

      {/* Loading State */}
      {loading && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] p-10 text-center space-y-3">
          <Loader2 className="h-6 w-6 text-[var(--accent)] animate-spin mx-auto" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[var(--text)]">
            Querying RDAP registry, DNS, and HTTPS…
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Checking domain registration date, expiration, registrar, and live server security.
          </p>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <section aria-label="Website check report" className="space-y-6 animate-reveal">
          {/* Verdict Banner */}
          <div
            className="rounded-[var(--radius-lg)] border p-6 space-y-4"
            style={{
              backgroundColor: statusTone.bg,
              borderColor: statusTone.border,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {result.riskLevel === "Low Risk" ? (
                  <ShieldCheck className="h-6 w-6 shrink-0" style={{ color: statusTone.text }} />
                ) : (
                  <ShieldAlert className="h-6 w-6 shrink-0" style={{ color: statusTone.text }} />
                )}
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--text)] font-mono">
                  {result.domainInfo.domain}
                </h2>
              </div>

              <span
                className="inline-flex items-center px-3.5 py-1 rounded-full text-sm font-bold border bg-[var(--bg)]"
                style={{ borderColor: statusTone.border, color: statusTone.text }}
              >
                {result.riskLevel} · {result.riskScore}/100
              </span>
            </div>

            <p className="text-base text-[var(--text)] leading-relaxed">{result.summary}</p>
          </div>

          {/* Domain Age & Registry Table (DupliChecker-style clarity) */}
          <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] overflow-hidden">
            <div className="px-5 py-3.5 bg-[var(--surface)] border-b border-[var(--line)] flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[var(--text)]">
                Domain registration &amp; age
              </h3>
              {result.domainInfo.registrar && (
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Registrar: <strong className="text-[var(--text)]">{result.domainInfo.registrar}</strong>
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface)]/60 text-xs font-semibold text-[var(--text-muted)]">
                    <th className="px-5 py-3">Domain Name</th>
                    <th className="px-5 py-3">Domain Created on</th>
                    <th className="px-5 py-3">Age</th>
                    <th className="px-5 py-3">Domain Updated on</th>
                    <th className="px-5 py-3">Domain Expiration Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-5 py-4 font-mono font-semibold text-[var(--text)]">
                      {result.domainInfo.domain}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-[var(--text)] whitespace-nowrap">
                      {result.domainInfo.createdAt
                        ? result.domainInfo.createdAt.replace("T", " ").replace("Z", " UTC")
                        : "Unavailable"}
                    </td>
                    <td className="px-5 py-4 font-semibold text-[var(--text)] whitespace-nowrap">
                      {result.domainInfo.ageText}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {result.domainInfo.updatedAt
                        ? result.domainInfo.updatedAt.replace("T", " ").replace("Z", " UTC")
                        : "Unavailable"}
                    </td>
                    <td className="px-5 py-4 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {result.domainInfo.expiresAt
                        ? result.domainInfo.expiresAt.replace("T", " ").replace("Z", " UTC")
                        : "Unavailable"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Country, HTTPS & DNS Cards */}
          {result.locationInfo && (
            <div className="p-5 sm:p-6 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[var(--text)] flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  Country &amp; hosting location
                </h3>
                {result.locationInfo.isCdnProxy && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--line)]">
                    CDN / Cloud Proxy Active
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)]">
                  <dt className="text-xs text-[var(--text-muted)]">Likely operating country</dt>
                  <dd className="text-base font-bold text-[var(--text)] mt-1">
                    {result.locationInfo.likelyCountry || "Hidden behind CDN"}
                  </dd>
                  {result.locationInfo.likelyCountrySource && (
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {result.locationInfo.likelyCountrySource}
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)]">
                  <dt className="text-xs text-[var(--text-muted)]">Server IP location</dt>
                  <dd className="text-base font-bold text-[var(--text)] mt-1">
                    {result.locationInfo.serverCountry
                      ? `${result.locationInfo.serverCity ? `${result.locationInfo.serverCity}, ` : ""}${result.locationInfo.serverCountry}`
                      : "Unavailable"}
                  </dd>
                  {result.locationInfo.serverIp && (
                    <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                      IP {result.locationInfo.serverIp}
                    </p>
                  )}
                </div>

                <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--surface)] border border-[var(--line)]">
                  <dt className="text-xs text-[var(--text-muted)]">Hosting network</dt>
                  <dd className="text-base font-bold text-[var(--text)] mt-1 truncate">
                    {result.locationInfo.hostingOrg || result.locationInfo.isp || "Unknown"}
                  </dd>
                  {result.locationInfo.asn && (
                    <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                      AS{result.locationInfo.asn}
                    </p>
                  )}
                </div>
              </dl>

              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {result.locationInfo.note}
              </p>
            </div>
          )}

          {/* Live HTTPS & DNS Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
              <h3 className="text-base font-bold text-[var(--text)] flex items-center gap-2">
                {result.httpInfo.usesHttps ? (
                  <Lock className="h-4 w-4 text-[var(--safe)]" aria-hidden="true" />
                ) : (
                  <Unlock className="h-4 w-4 text-[var(--danger)]" aria-hidden="true" />
                )}
                HTTPS &amp; server reachability
              </h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">Status</dt>
                  <dd className="font-semibold text-[var(--text)]">
                    {result.httpInfo.reachable
                      ? `Online (HTTP ${result.httpInfo.statusCode})`
                      : "Unreachable"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--text-muted)]">HTTPS encryption</dt>
                  <dd className="font-semibold text-[var(--text)]">
                    {result.httpInfo.usesHttps ? "Active (HTTPS)" : "Not active"}
                  </dd>
                </div>
                {result.httpInfo.pageTitle && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)] shrink-0">Page title</dt>
                    <dd className="font-medium text-[var(--text)] text-right truncate">
                      {result.httpInfo.pageTitle}
                    </dd>
                  </div>
                )}
                {result.httpInfo.finalUrl && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--text-muted)] shrink-0">Resolved URL</dt>
                    <dd className="font-mono text-xs text-[var(--accent)] text-right truncate">
                      <a
                        href={result.httpInfo.finalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        {result.httpInfo.finalUrl}
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
              <h3 className="text-base font-bold text-[var(--text)] flex items-center gap-2">
                <Server className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                DNS infrastructure
              </h3>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-[var(--text-muted)] text-xs">IP addresses (A)</dt>
                  <dd className="font-mono text-xs text-[var(--text)] mt-0.5">
                    {result.dnsInfo.ipAddresses.length > 0
                      ? result.dnsInfo.ipAddresses.join(", ")
                      : "None resolved"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)] text-xs">Nameservers (NS)</dt>
                  <dd className="font-mono text-xs text-[var(--text)] mt-0.5">
                    {result.dnsInfo.nameservers.length > 0
                      ? result.dnsInfo.nameservers.join(", ")
                      : "None resolved"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--text-muted)] text-xs">Email servers (MX)</dt>
                  <dd className="font-mono text-xs text-[var(--text)] mt-0.5">
                    {result.dnsInfo.mxRecords.length > 0
                      ? result.dnsInfo.mxRecords.join(", ")
                      : "No MX records"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Signals & Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-2.5">
              <h3 className="text-base font-bold text-[var(--text)]">Key findings</h3>
              <ul className="space-y-2 text-sm text-[var(--text)] leading-relaxed list-disc pl-5">
                {result.signals.map((sig, i) => (
                  <li key={i}>{sig}</li>
                ))}
              </ul>
            </div>

            <div className="p-5 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-2.5">
              <h3 className="text-base font-bold text-[var(--text)]">What to do next</h3>
              <ul className="space-y-2 text-sm text-[var(--text)] leading-relaxed list-disc pl-5">
                {result.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Action links */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={`/check?q=${encodeURIComponent(result.domainInfo.domain)}`}
              className="btn-primary text-sm"
            >
              Run full AI scam scan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/report" className="btn-secondary text-sm">
              <Flag className="h-4 w-4" aria-hidden="true" />
              Report this website as a scam
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

export default function WebsiteCheckPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-[var(--text-muted)]">
          Loading website checker…
        </div>
      }
    >
      <WebsiteCheckInner />
    </Suspense>
  );
}
