"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, UploadCloud, ScanText, Globe, Users } from "lucide-react";
import { cn } from "@/lib/utils";

type HeroMode = "message" | "website" | "social";

export default function HeroQuickCheck() {
  const router = useRouter();
  const [mode, setMode] = useState<HeroMode>("message");
  const [value, setValue] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const forwardImageToScanner = (file: File) => {
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
      router.push("/check");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(",")[1] || "";
      try {
        sessionStorage.setItem(
          "fs_dropped_image",
          JSON.stringify({
            dataUrl,
            base64,
            mimeType: file.type === "image/jpg" ? "image/jpeg" : file.type || "image/png",
            fileName: file.name || "dropped-screenshot.png",
            fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          })
        );
      } catch {
        // Ignore quota limits
      }
      router.push("/check");
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (mode === "website") {
      router.push(trimmed ? `/website?url=${encodeURIComponent(trimmed)}` : "/website");
      return;
    }
    if (mode === "social") {
      router.push(trimmed ? `/social?q=${encodeURIComponent(trimmed)}` : "/social");
      return;
    }
    router.push(trimmed ? `/check?q=${encodeURIComponent(trimmed)}` : "/check");
  };

  return (
    <form
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setMode("message");
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) forwardImageToScanner(file);
      }}
      className={cn(
        "rounded-2xl border bg-[var(--bg)] shadow-sm overflow-hidden max-w-xl transition-colors",
        isDragging
          ? "border-[var(--accent)] border-dashed bg-[var(--accent-soft)]"
          : "border-[var(--line-strong)] focus-within:border-[var(--accent)]"
      )}
      aria-label="Quick scam verification"
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) forwardImageToScanner(file);
        }}
      />

      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-1 p-1.5 bg-[var(--surface)] border-b border-[var(--line)]">
        {(
          [
            { id: "message", label: "Message / Image", icon: ScanText },
            { id: "website", label: "Website Age", icon: Globe },
            { id: "social", label: "TikTok · IG · YT", icon: Users },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setValue("");
              }}
              className={cn(
                "flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer",
                active
                  ? "bg-[var(--bg)] text-[var(--accent)] shadow-xs border border-[var(--line)]"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Input Area — clean borderless input with zero harsh browser outline */}
      <div className="p-3 sm:p-4">
        <label htmlFor="hero-quick-input" className="sr-only">
          Verification input
        </label>
        {mode === "message" ? (
          <textarea
            id="hero-quick-input"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={2}
            placeholder={
              isDragging
                ? "Drop your screenshot here to scan..."
                : "Paste a suspicious SMS, job offer, email, or drag & drop a screenshot..."
            }
            className="w-full resize-none border-0 bg-transparent text-[0.9375rem] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:outline-none ring-0 leading-relaxed"
          />
        ) : (
          <input
            id="hero-quick-input"
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={
              mode === "website"
                ? "Enter a website domain or URL (e.g. domarilabs.tech)..."
                : "Paste a TikTok, Instagram, or YouTube URL or @username..."
            }
            className="w-full min-h-[48px] border-0 bg-transparent text-[0.9375rem] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:outline-none ring-0"
          />
        )}
      </div>

      {/* Bottom Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-[var(--surface)]/50 border-t border-[var(--line)]">
        {mode === "message" ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          >
            <UploadCloud className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            Drop or upload screenshot
          </button>
        ) : mode === "website" ? (
          <span className="text-xs text-[var(--text-muted)] px-2">
            Checks RDAP creation date, domain age, SSL &amp; DNS
          </span>
        ) : (
          <span className="text-xs text-[var(--text-muted)] px-2">
            Checks account status, handle-change count &amp; scam reports
          </span>
        )}

        <button type="submit" className="btn-primary text-sm min-h-[40px] px-5 whitespace-nowrap">
          {mode === "website"
            ? "Check website"
            : mode === "social"
              ? "Check account"
              : "Check message"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
