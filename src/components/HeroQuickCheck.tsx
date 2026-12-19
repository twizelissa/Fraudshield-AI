"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, UploadCloud } from "lucide-react";

export default function HeroQuickCheck() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      router.push("/check");
      return;
    }
    router.push(`/check?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[var(--radius-lg)] border border-[var(--line-strong)] bg-[var(--bg)] p-2.5 sm:p-3 space-y-2.5 max-w-xl"
      aria-label="Quick scam check"
    >
      <label htmlFor="hero-quick-input" className="sr-only">
        Paste a suspicious message or link to check
      </label>
      <textarea
        id="hero-quick-input"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={2}
        placeholder="Paste a suspicious SMS, job offer, or link here..."
        className="w-full resize-none border-0 bg-transparent px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={() => router.push("/check?upload=1")}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
        >
          <UploadCloud className="h-4 w-4" aria-hidden="true" />
          Upload screenshot instead
        </button>

        <button type="submit" className="btn-primary text-sm px-5">
          Check message
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
