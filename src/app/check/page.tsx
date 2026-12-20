"use client";

import { Suspense, useState, useRef, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Loader2,
  ChevronDown,
  AlertCircle,
  UploadCloud,
  X,
  ScanText,
  ShieldCheck,
} from "lucide-react";
import { ScamAnalysis, MessageType, AnalyzeResponse } from "@/types/fraudshield";
import ScamResultCard from "@/components/ScamResultCard";
import { cn } from "@/lib/utils";

const messageTypes: { value: MessageType | ""; label: string }[] = [
  { value: "", label: "Detect automatically" },
  { value: "job", label: "Job offer" },
  { value: "scholarship", label: "Scholarship" },
  { value: "grant", label: "Grant or award" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS or WhatsApp" },
  { value: "investment", label: "Investment or crypto" },
];

const exampleTextMessages = {
  scholarship: {
    label: "Scholarship fee notice",
    type: "scholarship" as MessageType,
    text: `Congratulations! You have been selected for a $15,000 international scholarship. To claim your award, please send a registration fee of $200 via Western Union to secure your slot. Act now — only 3 spots remaining! Reply with your full name, ID number, and bank details to: scholarshipoffice247@gmail.com`,
  },
  job: {
    label: "Remote job starter-kit scam",
    type: "job" as MessageType,
    text: `URGENT HIRING: Remote Data Entry Clerk — Earn $500/day working from home. No experience needed. We will provide training. To start, purchase our starter kit for $150 and we will refund it on your first paycheck. WhatsApp us now: +1-555-0198. Limited positions available TODAY ONLY!`,
  },
};

const samplePostalSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="380" viewBox="0 0 600 380"><rect width="600" height="380" rx="16" fill="#0f172a"/><rect x="0" y="0" width="600" height="40" fill="#1e293b"/><text x="24" y="25" fill="#cbd5e1" font-family="sans-serif" font-size="14" font-weight="bold">Messages — 9:41 AM</text><rect x="28" y="58" width="544" height="294" rx="12" fill="#1e293b" stroke="#334155" stroke-width="2"/><text x="50" y="96" fill="#f87171" font-family="sans-serif" font-size="16" font-weight="bold">URGENT: Postal Redelivery Notice</text><text x="50" y="132" fill="#f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">Tracking: #US-9400-11883-SUSPENDED</text><text x="50" y="164" fill="#cbd5e1" font-family="sans-serif" font-size="13">Your parcel cannot be dispatched due to an incomplete street address.</text><text x="50" y="190" fill="#cbd5e1" font-family="sans-serif" font-size="13">A mandatory redelivery fee of $1.99 must be paid within 24 hours.</text><rect x="50" y="216" width="500" height="44" rx="8" fill="#b91c1c"/><text x="300" y="243" fill="#ffffff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">Pay Now: http://usps-redelivery-tracking-secure.com</text><text x="50" y="294" fill="#94a3b8" font-family="sans-serif" font-size="12">Automated dispatch alert. Reply STOP to opt out.</text></svg>`;

const sampleCryptoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="380" viewBox="0 0 600 380"><rect width="600" height="380" rx="16" fill="#0f1e3d"/><rect x="0" y="0" width="600" height="40" fill="#163063"/><text x="24" y="25" fill="#dce6f5" font-family="sans-serif" font-size="14" font-weight="bold">Telegram Bot — 11:20 PM</text><rect x="28" y="58" width="544" height="294" rx="12" fill="#1d3c7a" stroke="#3b82f6" stroke-width="1.5"/><text x="50" y="96" fill="#ffffff" font-family="sans-serif" font-size="17" font-weight="bold">VIP AUTOMATED CRYPTO ARBITRAGE BOT</text><text x="50" y="128" fill="#7db9ff" font-family="sans-serif" font-size="14" font-weight="bold">Guaranteed Return: 300% Weekly (Zero Risk)</text><text x="50" y="160" fill="#f1f5f9" font-family="sans-serif" font-size="13">Activate VIP tier by depositing 0.05 BTC ($3,200) to trading wallet:</text><text x="50" y="188" fill="#ffffff" font-family="monospace" font-size="13">bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh</text><rect x="50" y="220" width="500" height="44" rx="8" fill="#b91c1c"/><text x="300" y="247" fill="#ffffff" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">OFFER EXPIRES IN 02:45:10 — DEPOSIT NOW</text><text x="50" y="296" fill="#dce6f5" font-family="sans-serif" font-size="12">Telegram VIP Trading Network — Unregulated Program</text></svg>`;

interface SelectedImageState {
  dataUrl: string;
  base64: string;
  mimeType: string;
  fileName: string;
  fileSize: string;
}

async function rasterizeSvgToPng(svgContent: string): Promise<{ dataUrl: string; base64: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 600;
      canvas.height = 380;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, 600, 380);
      URL.revokeObjectURL(url);
      const dataUrl = canvas.toDataURL("image/png");
      const base64 = dataUrl.split(",")[1] || "";
      const sizeKb = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
      resolve({ dataUrl, base64, sizeKb });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not render sample screenshot"));
    };
    img.src = url;
  });
}

function ScannerWorkspace() {
  const searchParams = useSearchParams();
  const [text, setText] = useState("");
  const [selectedType, setSelectedType] = useState<MessageType | "">("");
  const [selectedImage, setSelectedImage] = useState<SelectedImageState | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(ScamAnalysis & { id: string }) | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const charCount = text.length;
  const isOverLimit = charCount > 10000;

  const processImageFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Upload an image file (PNG, JPG, or WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image size must be under 10 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = reader.result as string;
      if (file.type === "image/svg+xml") {
        try {
          const svgText = await file.text();
          const png = await rasterizeSvgToPng(svgText);
          setSelectedImage({
            dataUrl: png.dataUrl,
            base64: png.base64,
            mimeType: "image/png",
            fileName: file.name.replace(/\.svg$/i, ".png"),
            fileSize: `${png.sizeKb} KB`,
          });
          setError(null);
        } catch {
          setError("Could not process SVG image. Upload a PNG, JPG, or WebP screenshot.");
        }
        return;
      }

      const base64 = rawDataUrl.split(",")[1] || "";
      setSelectedImage({
        dataUrl: rawDataUrl,
        base64,
        mimeType: file.type === "image/jpg" ? "image/jpeg" : file.type || "image/png",
        fileName: file.name,
        fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      });
      setError(null);
    };
    reader.readAsDataURL(file);
  }, []);

  const loadSampleImage = useCallback(async (title: string, svgContent: string, type: MessageType) => {
    try {
      const png = await rasterizeSvgToPng(svgContent);
      setSelectedImage({
        dataUrl: png.dataUrl,
        base64: png.base64,
        mimeType: "image/png",
        fileName: `${title.toLowerCase().replace(/\s+/g, "_")}.png`,
        fileSize: `${png.sizeKb} KB`,
      });
      setSelectedType(type);
      setError(null);
    } catch {
      setError("Could not load sample screenshot.");
    }
  }, []);

  // Honor ?sample= and ?q= from homepage hero quick-check & campaign flyers
  useEffect(() => {
    const sample = searchParams.get("sample");
    const q = searchParams.get("q");
    if (!sample && !q) return;

    const timer = setTimeout(() => {
      if (q) {
        setText(q);
      } else if (sample === "job") {
        setText(exampleTextMessages.job.text);
        setSelectedType("job");
      } else if (sample === "scholarship") {
        setText(exampleTextMessages.scholarship.text);
        setSelectedType("scholarship");
      } else if (sample === "postal") {
        void loadSampleImage("Postal SMS Notice", samplePostalSvg, "sms");
      } else if (sample === "crypto") {
        void loadSampleImage("Crypto Bot Flyer", sampleCryptoSvg, "investment");
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams, loadSampleImage]);

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            processImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [processImageFile]);

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const hasImage = Boolean(selectedImage);
    const hasText = text.trim().length >= 10;

    if (!hasImage && !hasText) {
      setError("Upload a screenshot or enter at least 10 characters of text.");
      return;
    }

    if (isOverLimit) {
      setError("Keep your text under 10,000 characters.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/fraudshield/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputText: text.trim(),
          imageBase64: selectedImage?.base64,
          imageMimeType: selectedImage?.mimeType,
          selectedType: selectedType || "unknown",
        }),
      });

      const data: AnalyzeResponse = await res.json();

      if (!res.ok || !data.success || !data.data) {
        setError(data.error ?? "Analysis could not be completed. Try again.");
        return;
      }

      setResult({
        ...data.data,
        image_preview: selectedImage?.dataUrl,
      });

      setTimeout(() => {
        document.getElementById("results-section")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch {
      setError("Could not reach the FraudShield scanner. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
    setText("");
    setSelectedImage(null);
    setSelectedType("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isSubmitDisabled =
    loading || (!selectedImage && text.trim().length < 10) || isOverLimit;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <header className="space-y-2 max-w-[58ch]">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-[-0.025em] leading-[1.08] text-[var(--text)]">
          Scam scanner
        </h1>
        <p className="text-base sm:text-lg text-[var(--text-muted)]">
          Paste a message or drop a screenshot. FraudShield checks fee demands, spoofed domains, and verified community reports.
        </p>
      </header>

      {/* Two-Column Workbench Layout on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-8 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-8 space-y-6"
        >
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="screenshot-input" className="text-sm font-semibold text-[var(--text)]">
                Screenshot or flyer (optional)
              </label>
              <span className="text-xs text-[var(--text-muted)]">PNG, JPG, WebP up to 10 MB</span>
            </div>

            <input
              id="screenshot-input"
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processImageFile(file);
              }}
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
            />

            {selectedImage ? (
              <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--line-strong)] bg-[var(--bg)] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-14 w-16 rounded-[var(--radius-sm)] overflow-hidden border border-[var(--line)] bg-[var(--surface)] shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedImage.dataUrl}
                      alt="Attached screenshot preview"
                      width={64}
                      height={56}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text)] truncate">
                      {selectedImage.fileName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {selectedImage.fileSize}, ready for text and visual scan
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedImage(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg)] text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer shrink-0"
                  aria-label="Remove attached image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processImageFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "w-full min-h-[116px] p-5 rounded-[var(--radius-md)] border border-dashed text-center cursor-pointer transition-colors flex flex-col items-center justify-center gap-1.5",
                  isDragging
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--line-strong)] bg-[var(--bg)] hover:border-[var(--accent)]"
                )}
              >
                <UploadCloud className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
                <span className="text-sm font-semibold text-[var(--text)]">
                  Choose a screenshot, drag it here, or press Ctrl+V
                </span>
                <span className="text-xs text-[var(--text-muted)]">
                  Extracts text, payment links, and spoofed seals automatically.
                </span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="message-text" className="text-sm font-semibold text-[var(--text)]">
                {selectedImage ? "Extra notes (optional)" : "Message text"}
              </label>
              <span
                className={cn(
                  "text-xs tabular-nums",
                  isOverLimit ? "text-[var(--danger)] font-semibold" : "text-[var(--text-muted)]"
                )}
              >
                {charCount.toLocaleString()} / 10,000
              </span>
            </div>
            <textarea
              id="message-text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              rows={5}
              placeholder={
                selectedImage
                  ? "Add context about who sent this screenshot..."
                  : "Paste the SMS, WhatsApp message, email, or offer here..."
              }
              className="field-input resize-y min-h-[144px]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="message-category" className="block text-sm font-semibold text-[var(--text)]">
              Message type
            </label>
            <div className="relative">
              <select
                id="message-category"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as MessageType | "")}
                className="field-input appearance-none pr-10 cursor-pointer"
              >
                {messageTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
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

          <button type="submit" disabled={isSubmitDisabled} className="btn-primary w-full">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {selectedImage ? "Reading screenshot and checking patterns…" : "Checking message patterns…"}
              </>
            ) : selectedImage ? (
              <>
                <ScanText className="h-4 w-4" aria-hidden="true" />
                Check screenshot{text.trim() ? " and notes" : ""}
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Check this message
              </>
            )}
          </button>
        </form>

        {/* Right Companion Rail: Quick Samples & Inspection Checklist */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="p-6 rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] space-y-4">
            <h2 className="text-base font-bold text-[var(--text)]">
              Test with a real example
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              Load a sample screenshot or text message to see how FraudShield scores and explains it.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void loadSampleImage("Postal SMS Notice", samplePostalSvg, "sms")}
                className="btn-secondary w-full justify-start text-sm"
              >
                Postal SMS screenshot
              </button>
              <button
                type="button"
                onClick={() => void loadSampleImage("Crypto Bot Flyer", sampleCryptoSvg, "investment")}
                className="btn-secondary w-full justify-start text-sm"
              >
                Crypto bot screenshot
              </button>
              <button
                type="button"
                onClick={() => {
                  setText(exampleTextMessages.job.text);
                  setSelectedType("job");
                  setSelectedImage(null);
                }}
                className="btn-secondary w-full justify-start text-sm"
              >
                Remote job starter-kit scam
              </button>
              <button
                type="button"
                onClick={() => {
                  setText(exampleTextMessages.scholarship.text);
                  setSelectedType("scholarship");
                  setSelectedImage(null);
                }}
                className="btn-secondary w-full justify-start text-sm"
              >
                Scholarship fee notice
              </button>
            </div>
          </div>

          <div className="p-6 rounded-[var(--radius-lg)] bg-[var(--surface)] space-y-3">
            <h2 className="text-base font-bold text-[var(--text)]">
              What gets inspected
            </h2>
            <ul className="space-y-2 text-sm text-[var(--text-muted)] leading-relaxed">
              <li>Upfront payment, deposit, or crypto requests</li>
              <li>Spoofed domains, free webmail, or WhatsApp recruiters</li>
              <li>OCR text and visual badges inside screenshots</li>
              <li>Matches against prior community scam reports</li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Results Area */}
      <div id="results-section" className="scroll-mt-24">
        {loading && (
          <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] p-10 text-center space-y-3">
            <Loader2 className="h-6 w-6 text-[var(--accent)] animate-spin mx-auto" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[var(--text)]">
              {selectedImage ? "Reading your screenshot…" : "Analyzing your message…"}
            </h2>
            <p className="text-sm text-[var(--text-muted)] max-w-[46ch] mx-auto">
              Checking fee demands, sender channels, web records, and prior community reports.
            </p>
          </div>
        )}

        {result && !loading && (
          <ScamResultCard result={result} onReset={handleReset} />
        )}
      </div>
    </div>
  );
}

export default function CheckPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-16 text-base text-[var(--text-muted)]">
          Loading scanner…
        </div>
      }
    >
      <ScannerWorkspace />
    </Suspense>
  );
}
