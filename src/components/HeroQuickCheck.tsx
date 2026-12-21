"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

export default function HeroQuickCheck() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const forwardImageToWorkspace = (file: File) => {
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
        // Ignore quota limits for very large previews
      }
      router.push("/check");
    };
    reader.readAsDataURL(file);
  };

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
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) forwardImageToWorkspace(file);
      }}
      className={cn(
        "rounded-[var(--radius-lg)] border p-2.5 sm:p-3 space-y-2.5 max-w-xl transition-colors",
        isDragging
          ? "border-[var(--accent)] border-dashed bg-[var(--accent-soft)]"
          : "border-[var(--line-strong)] bg-[var(--bg)]"
      )}
      aria-label="Quick scam check"
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) forwardImageToWorkspace(file);
        }}
      />
      <label htmlFor="hero-quick-input" className="sr-only">
        Paste a suspicious message or link, or drop a screenshot to check
      </label>
      <textarea
        id="hero-quick-input"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={2}
        placeholder={
          isDragging
            ? "Drop your screenshot here to scan with FraudShield Vision..."
            : "Paste a suspicious SMS, job offer, or drag & drop a screenshot here..."
        }
        className="w-full resize-none border-0 bg-transparent px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-[var(--radius-sm)] text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
        >
          <UploadCloud className="h-4 w-4" aria-hidden="true" />
          Drop or upload screenshot
        </button>

        <button type="submit" className="btn-primary text-sm px-5">
          Check message
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
