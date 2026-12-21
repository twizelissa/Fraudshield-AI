"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  ExternalLink,
  Check,
  ScanText,
  Database,
  Globe,
} from "lucide-react";
import { ScamAnalysis, ScamReportItem } from "@/types/fraudshield";
import RiskGauge from "./RiskGauge";

interface ScamResultCardProps {
  result: ScamAnalysis & {
    id: string;
    matchingReports?: ScamReportItem[];
  };
  onReset: () => void;
}

function GroundingSourceItem({ text }: { text: string }) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const match = text.match(urlRegex);

  if (match) {
    const url = match[0];
    const label =
      text.replace(url, "").trim().replace(/^[-:–]\s*/, "").replace(/\s*[-:–]$/, "") ||
      url.replace(/^https?:\/\//, "").slice(0, 48);

    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-3 px-4 py-3 min-h-[44px] rounded-[var(--radius-sm)] bg-[var(--surface)] hover:bg-[var(--surface-raised)] transition-colors cursor-pointer"
      >
        <span className="text-sm font-medium text-[var(--text)] truncate">{label}</span>
        <ExternalLink className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
      </a>
    );
  }

  return (
    <div className="px-4 py-3 rounded-[var(--radius-sm)] bg-[var(--surface)] text-sm text-[var(--text)]">
      {text}
    </div>
  );
}

export default function ScamResultCard({ result, onReset }: ScamResultCardProps) {
  const [copied, setCopied] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState<0 | 1 | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const isHighRisk = result.risk_level === "High Risk";
  const isMediumRisk = result.risk_level === "Medium Risk";

  const statusStyle = isHighRisk
    ? {
        bg: "var(--danger-surface)",
        border: "var(--danger-line)",
        text: "var(--danger)",
      }
    : isMediumRisk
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

  const handleCopy = async () => {
    const report = [
      "FraudShield Verification Report",
      `Report ID: #fs-${result.id.slice(0, 8)}`,
      `Risk Score: ${result.risk_score}/100 (${result.risk_level})`,
      `Category: ${result.scam_category}`,
      `Confidence: ${result.confidence_level}`,
      "",
      `Summary: ${result.summary}`,
      result.domain_checks && result.domain_checks.length
        ? `\nWebsite & domain age:\n${result.domain_checks
            .map(
              (d) =>
                `- ${d.domain}: ${d.ageText} (created ${d.createdAt ? d.createdAt.slice(0, 10) : "unknown"}, expires ${d.expiresAt ? d.expiresAt.slice(0, 10) : "unknown"})`
            )
            .join("\n")}`
        : "",
      result.extracted_text ? `\nExtracted screenshot text:\n${result.extracted_text}` : "",
      result.warning_signs.length
        ? `\nWarning signs:\n${result.warning_signs.map((w) => `- ${w}`).join("\n")}`
        : "",
      result.recommended_actions.length
        ? `\nRecommended steps:\n${result.recommended_actions.map((a) => `- ${a}`).join("\n")}`
        : "",
      "",
      result.disclaimer,
    ]
      .filter(Boolean)
      .join("\n");

    await navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFeedback = async (rating: 0 | 1) => {
    if (feedbackSent !== null || feedbackLoading) return;
    setFeedbackLoading(true);
    setFeedbackError(null);
    try {
      const res = await fetch("/api/fraudshield/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scamCheckId: result.id, userRating: rating }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedbackError(data.error || "Could not record feedback.");
        return;
      }
      setFeedbackSent(rating);
    } catch {
      setFeedbackError("Network error while saving feedback.");
    } finally {
      setFeedbackLoading(false);
    }
  };

  return (
    <section
      aria-label="Scan verification result"
      className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] overflow-hidden animate-reveal"
    >
      <div className="px-5 sm:px-8 py-4 bg-[var(--surface)] border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <span className="font-[family-name:var(--font-mono)] font-medium text-[var(--text)]">
            #fs-{result.id.slice(0, 8)}
          </span>
          <span className="text-[var(--text-muted)]">
            {result.has_image ? "Screenshot + text check" : "Message check"}
          </span>
        </div>

        <span
          className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border"
          style={{
            backgroundColor: statusStyle.bg,
            borderColor: statusStyle.border,
            color: statusStyle.text,
          }}
        >
          {result.risk_level}
        </span>
      </div>

      <div className="p-5 sm:p-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-4 flex flex-col items-center p-6 rounded-[var(--radius-md)] bg-[var(--surface)]">
            <RiskGauge score={result.risk_score} riskLevel={result.risk_level} />
          </div>

          <div className="md:col-span-8 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">
              {result.scam_category}
            </h2>
            <p className="text-base text-[var(--text)] leading-relaxed max-w-[60ch]">
              {result.summary}
            </p>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 text-sm">
              <div>
                <dt className="text-[var(--text-muted)]">Confidence</dt>
                <dd className="font-semibold text-[var(--text)] mt-0.5">
                  {result.confidence_level}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Indexed memory</dt>
                <dd className="font-semibold text-[var(--text)] tabular-nums mt-0.5">
                  {result.learned_patterns_count ?? 0} prior cases
                </dd>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-[var(--text-muted)]">Assessment note</dt>
                <dd className="font-medium text-[var(--text)] mt-0.5">
                  {result.decisiveness_factor || "Checked against threat memory"}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-[var(--radius-md)] bg-[var(--danger-surface)] space-y-3">
            <h3 className="text-base font-semibold text-[var(--danger)] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Warning signs found
            </h3>
            {result.warning_signs.length > 0 ? (
              <ul className="space-y-2.5 text-[0.9375rem] text-[var(--text)]">
                {result.warning_signs.map((sign, i) => (
                  <li key={i} className="leading-relaxed">
                    {sign}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[0.9375rem] text-[var(--text-muted)]">
                No major warning signs detected.
              </p>
            )}
          </div>

          <div className="p-5 rounded-[var(--radius-md)] bg-[var(--safe-surface)] space-y-3">
            <h3 className="text-base font-semibold text-[var(--safe)] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              What to do next
            </h3>
            {result.recommended_actions.length > 0 ? (
              <ul className="space-y-2.5 text-[0.9375rem] text-[var(--text)]">
                {result.recommended_actions.map((action, i) => (
                  <li key={i} className="leading-relaxed">
                    {action}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[0.9375rem] text-[var(--text-muted)]">
                No protective action required.
              </p>
            )}
          </div>
        </div>

        {result.domain_checks && result.domain_checks.length > 0 && (
          <div className="p-5 sm:p-6 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                Website &amp; domain age verification
              </h3>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Live RDAP registry check
              </span>
            </div>

            <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg)]">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--text-muted)]">
                    <th className="px-4 py-2.5">Domain</th>
                    <th className="px-4 py-2.5">Created on</th>
                    <th className="px-4 py-2.5">Age</th>
                    <th className="px-4 py-2.5">Updated on</th>
                    <th className="px-4 py-2.5">Expires on</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {result.domain_checks.map((d) => {
                    const badgeStyle =
                      d.riskSignal === "very_new" || d.riskSignal === "unregistered"
                        ? {
                            bg: "var(--danger-surface)",
                            border: "var(--danger-line)",
                            text: "var(--danger)",
                            label: d.riskSignal === "unregistered" ? "Unregistered" : "Newly registered",
                          }
                        : d.riskSignal === "young"
                          ? {
                              bg: "var(--caution-surface)",
                              border: "var(--caution-line)",
                              text: "var(--caution)",
                              label: "Under 1 year",
                            }
                          : d.riskSignal === "established"
                            ? {
                                bg: "var(--safe-surface)",
                                border: "var(--safe-line)",
                                text: "var(--safe)",
                                label: "Established",
                              }
                            : {
                                bg: "var(--surface)",
                                border: "var(--line)",
                                text: "var(--text-muted)",
                                label: "Unverified",
                              };

                    return (
                      <tr key={d.domain} className="align-top">
                        <td className="px-4 py-3 font-mono text-xs sm:text-sm font-semibold text-[var(--text)]">
                          <div>{d.domain}</div>
                          {d.registrar && (
                            <div className="font-sans text-[11px] font-normal text-[var(--text-muted)] mt-0.5">
                              {d.registrar}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-xs sm:text-sm text-[var(--text)] whitespace-nowrap">
                          {d.createdAt ? d.createdAt.slice(0, 10) : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs sm:text-sm">
                          <div className="font-semibold text-[var(--text)] whitespace-nowrap">
                            {d.ageText}
                          </div>
                          <span
                            className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border"
                            style={{
                              backgroundColor: badgeStyle.bg,
                              borderColor: badgeStyle.border,
                              color: badgeStyle.text,
                            }}
                          >
                            {badgeStyle.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-xs sm:text-sm text-[var(--text-muted)] whitespace-nowrap">
                          {d.updatedAt ? d.updatedAt.slice(0, 10) : "—"}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-xs sm:text-sm text-[var(--text-muted)] whitespace-nowrap">
                          {d.expiresAt ? d.expiresAt.slice(0, 10) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="space-y-1 text-xs sm:text-sm text-[var(--text-muted)]">
              {result.domain_checks.map((d) => (
                <li key={`sum-${d.domain}`}>{d.summary}</li>
              ))}
            </ul>
          </div>
        )}

        {(result.has_image || result.extracted_text) && (
          <div className="p-5 sm:p-6 rounded-[var(--radius-md)] bg-[var(--surface)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
                <ScanText className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                What we read from your screenshot
              </h3>
              {result.image_url && (
                <a
                  href={result.image_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Saved in Google Drive
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
              {result.image_preview && (
                <div className="sm:col-span-4 rounded-[var(--radius-sm)] overflow-hidden border border-[var(--line)] bg-[var(--bg)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={result.image_preview}
                    alt="Scanned screenshot"
                    width={400}
                    height={300}
                    className="w-full h-auto max-h-52 object-cover"
                  />
                </div>
              )}

              <div className={result.image_preview ? "sm:col-span-8 space-y-3" : "sm:col-span-12 space-y-3"}>
                {result.extracted_text && (
                  <pre className="p-4 rounded-[var(--radius-sm)] bg-[var(--bg)] border border-[var(--line)] font-[family-name:var(--font-mono)] text-xs sm:text-sm text-[var(--text)] whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                    {result.extracted_text}
                  </pre>
                )}

                {result.visual_indicators && result.visual_indicators.length > 0 && (
                  <ul className="space-y-1.5 text-sm text-[var(--text)]">
                    {result.visual_indicators.map((ind, i) => (
                      <li key={i}>{ind}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {result.matchingReports && result.matchingReports.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[var(--text)] flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--danger)]" aria-hidden="true" />
              Similar reports from the community ({result.matchingReports.length})
            </h3>
            <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {result.matchingReports.map((report) => (
                <div key={report.id} className="py-3.5 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-[var(--danger)]">
                      {report.category || "Scam report"}
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {report.country ? `${report.country}, ` : ""}
                      {new Date(report.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text)] line-clamp-2">
                    “{report.reportedMessage}”
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {result.sources && result.sources.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-[var(--text)]">
              Verification references
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {result.sources.slice(0, 4).map((source, i) => (
                <GroundingSourceItem key={i} text={source} />
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={handleCopy} className="btn-primary text-sm">
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Copied report
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  Copy report
                </>
              )}
            </button>
            <button type="button" onClick={onReset} className="btn-secondary text-sm">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Check another
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-[var(--text-muted)]">
              Was this result helpful?
            </span>
            {feedbackSent !== null ? (
              <span className="text-sm font-semibold text-[var(--safe)]">
                Thanks for your feedback.
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleFeedback(1)}
                  disabled={feedbackLoading}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Mark result as helpful"
                >
                  <ThumbsUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleFeedback(0)}
                  disabled={feedbackLoading}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Mark result as not helpful"
                >
                  <ThumbsDown className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {feedbackError && (
          <p role="alert" className="text-sm font-medium text-[var(--danger)]">
            {feedbackError}
          </p>
        )}

        <p className="text-sm text-[var(--text-muted)] leading-relaxed">
          {result.disclaimer}
        </p>
      </div>
    </section>
  );
}
