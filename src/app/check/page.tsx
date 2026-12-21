"use client";

import { Suspense, useState, useRef, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  AlertCircle,
  UploadCloud,
  X,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  ImagePlus,
  ArrowUp,
  Search,
  Trash2,
  LogOut,
  ShieldAlert,
  Flag,
  Home,
  Lock,
  Image as ImageIcon,
  MessageSquareText,
  ExternalLink,
  ChevronDown,
  Globe,
  Users,
} from "lucide-react";
import { ScamAnalysis, MessageType, AnalyzeResponse, DomainAgeInfo } from "@/types/fraudshield";
import ScamResultCard from "@/components/ScamResultCard";
import FraudShieldLogo from "@/components/FraudShieldLogo";
import UserAvatar from "@/components/UserAvatar";
import { cn } from "@/lib/utils";

const messageTypes: { value: MessageType | ""; label: string }[] = [
  { value: "", label: "Auto-detect" },
  { value: "job", label: "Job offer" },
  { value: "scholarship", label: "Scholarship" },
  { value: "grant", label: "Grant or award" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS / WhatsApp" },
  { value: "investment", label: "Investment / crypto" },
];

const exampleTextMessages = {
  scholarship: {
    label: "Scholarship fee notice",
    subtitle: "$15,000 award asking for $200 Western Union fee",
    type: "scholarship" as MessageType,
    text: `Congratulations! You have been selected for a $15,000 international scholarship. To claim your award, please send a registration fee of $200 via Western Union to secure your slot. Act now — only 3 spots remaining! Reply with your full name, ID number, and bank details to: scholarshipoffice247@gmail.com`,
  },
  job: {
    label: "Remote job starter-kit scam",
    subtitle: "$500/day data entry asking for $150 upfront",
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

interface WorkspaceUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  avatarUrl?: string | null;
}

interface HistoryCheck {
  id: string;
  inputText: string;
  selectedType: string | null;
  riskScore: number;
  riskLevel: ScamAnalysis["risk_level"];
  scamCategory: ScamAnalysis["scam_category"];
  summary: string;
  warningSigns: string[];
  recommendedActions: string[];
  confidenceLevel: "Low" | "Medium" | "High";
  sources: string[];
  disclaimer: string;
  hasImage: boolean;
  imageUrl: string | null;
  driveFileId: string | null;
  extractedText: string | null;
  visualIndicators: string[];
  decisivenessFactor: string | null;
  domainChecks?: DomainAgeInfo[];
  createdAt: string;
}

interface ThreadTurn {
  id: string;
  inputText: string;
  selectedType: string;
  imagePreview?: string;
  imageFileName?: string;
  imageUrl?: string | null;
  createdAt: string;
  loading?: boolean;
  error?: string;
  result?: ScamAnalysis & { id: string };
}

async function rasterizeSvgToPng(
  svgContent: string
): Promise<{ dataUrl: string; base64: string; sizeKb: number }> {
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

function historyToTurn(item: HistoryCheck): ThreadTurn {
  const driveThumb = item.driveFileId
    ? `https://drive.google.com/thumbnail?id=${item.driveFileId}&sz=w1000`
    : undefined;

  return {
    id: item.id,
    inputText: item.inputText,
    selectedType: item.selectedType || "",
    imagePreview: driveThumb,
    imageUrl: item.imageUrl,
    createdAt: item.createdAt,
    result: {
      id: item.id,
      risk_score: item.riskScore,
      risk_level: item.riskLevel,
      scam_category: item.scamCategory,
      summary: item.summary,
      warning_signs: item.warningSigns,
      recommended_actions: item.recommendedActions,
      confidence_level: item.confidenceLevel,
      sources: item.sources,
      disclaimer: item.disclaimer,
      has_image: item.hasImage,
      image_url: item.imageUrl,
      drive_file_id: item.driveFileId,
      image_preview: driveThumb,
      extracted_text: item.extractedText || undefined,
      visual_indicators: item.visualIndicators,
      decisiveness_factor: item.decisivenessFactor || undefined,
      domain_checks: item.domainChecks || [],
    },
  };
}

function getRiskDotColor(riskLevel: string): string {
  if (riskLevel === "High Risk") return "bg-[var(--danger)]";
  if (riskLevel === "Medium Risk" || riskLevel === "Suspicious") return "bg-[var(--caution)]";
  return "bg-[var(--safe)]";
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function ScannerWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [history, setHistory] = useState<HistoryCheck[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [turns, setTurns] = useState<ThreadTurn[]>([]);
  const [text, setText] = useState("");
  const [selectedType, setSelectedType] = useState<MessageType | "">("");
  const [selectedImage, setSelectedImage] = useState<SelectedImageState | null>(null);
  const [isWindowDragging, setIsWindowDragging] = useState(false);
  const [isComposerDragging, setIsComposerDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const dragDepthRef = useRef(0);

  const charCount = text.length;
  const isOverLimit = charCount > 10000;

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch("/api/fraudshield/checks", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setHistory(json.data);
      }
    } catch {
      // ignore non-blocking history error
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/fraudshield/auth/user", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        if (data.user) {
          void loadHistory();
        } else {
          setHistory([]);
        }
      }
    } catch {
      // ignore
    } finally {
      setAuthLoaded(true);
    }
  }, [loadHistory]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSession();
    }, 0);
    const onAuthChange = () => void loadSession();
    window.addEventListener("fs-auth-changed", onAuthChange);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("fs-auth-changed", onAuthChange);
    };
  }, [loadSession]);

  // Auto-resize composer textarea like ChatGPT
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  const processImageFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Drop or upload an image file (PNG, JPG, or WebP).");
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
          textareaRef.current?.focus();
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
        fileName: file.name || "pasted-screenshot.png",
        fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      });
      setError(null);
      textareaRef.current?.focus();
    };
    reader.readAsDataURL(file);
  }, []);

  const loadSampleImage = useCallback(
    async (title: string, svgContent: string, type: MessageType) => {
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
        textareaRef.current?.focus();
      } catch {
        setError("Could not load sample screenshot.");
      }
    },
    []
  );

  // Pick up dropped image passed from homepage HeroQuickCheck
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem("fs_dropped_image");
        if (raw) {
          sessionStorage.removeItem("fs_dropped_image");
          const parsed = JSON.parse(raw) as SelectedImageState;
          if (parsed?.dataUrl && parsed?.base64) {
            setSelectedImage(parsed);
          }
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Honor ?sample= and ?q= and ?upload=1
  useEffect(() => {
    const sample = searchParams.get("sample");
    const q = searchParams.get("q");
    const upload = searchParams.get("upload");
    if (!sample && !q && !upload) return;

    const timer = setTimeout(() => {
      if (q) {
        setText(q);
        textareaRef.current?.focus();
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
      } else if (upload === "1") {
        fileInputRef.current?.click();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [searchParams, loadSampleImage]);

  // Global clipboard paste for screenshots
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

  // Full-window drag and drop handlers
  const handleWindowDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (!e.dataTransfer.types.includes("Files")) return;
    dragDepthRef.current += 1;
    setIsWindowDragging(true);
  };

  const handleWindowDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsWindowDragging(false);
    }
  };

  const handleWindowDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleWindowDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsWindowDragging(false);
    setIsComposerDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;

    const hasImage = Boolean(selectedImage);
    const trimmed = text.trim();
    const looksLikeDomain = /[a-z0-9-]+\.[a-z]{2,}/i.test(trimmed);
    const hasText = trimmed.length >= 10 || looksLikeDomain;

    if (!hasImage && !hasText) {
      setError("Drop a screenshot, enter a website domain (e.g. example.com), or paste at least 10 characters.");
      return;
    }

    if (isOverLimit) {
      setError("Keep your text under 10,000 characters.");
      return;
    }

    const currentImage = selectedImage;
    const currentType = selectedType;
    const turnId = `turn-${Date.now()}`;

    const pendingTurn: ThreadTurn = {
      id: turnId,
      inputText: trimmed || (currentImage ? `Screenshot check: ${currentImage.fileName}` : ""),
      selectedType: currentType,
      imagePreview: currentImage?.dataUrl,
      imageFileName: currentImage?.fileName,
      createdAt: new Date().toISOString(),
      loading: true,
    };

    setTurns((prev) => [...prev, pendingTurn]);
    setActiveHistoryId(null);
    setText("");
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setError(null);
    setLoading(true);

    setTimeout(() => {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 60);

    try {
      const res = await fetch("/api/fraudshield/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputText: trimmed,
          imageBase64: currentImage?.base64,
          imageMimeType: currentImage?.mimeType,
          selectedType: currentType || "unknown",
        }),
      });

      const data: AnalyzeResponse = await res.json();

      if (!res.ok || !data.success || !data.data) {
        const errMsg = data.error ?? "Analysis could not be completed. Try again.";
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, loading: false, error: errMsg } : t))
        );
        return;
      }

      const fullResult = {
        ...data.data,
        image_preview: currentImage?.dataUrl,
      };

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                id: fullResult.id,
                loading: false,
                imageUrl: fullResult.image_url,
                result: fullResult,
              }
            : t
        )
      );
      setActiveHistoryId(fullResult.id);

      if (user) {
        void loadHistory();
      }

      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 120);
    } catch {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                loading: false,
                error: "Could not reach the FraudShield scanner. Check your connection and try again.",
              }
            : t
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleNewCheck = () => {
    setTurns([]);
    setActiveHistoryId(null);
    setError(null);
    setText("");
    setSelectedImage(null);
    setSelectedType("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setMobileSidebarOpen(false);
    textareaRef.current?.focus();
  };

  const handleOpenHistoryItem = (item: HistoryCheck) => {
    setTurns([historyToTurn(item)]);
    setActiveHistoryId(item.id);
    setError(null);
    setMobileSidebarOpen(false);
  };

  const handleDeleteHistoryItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/fraudshield/checks?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        if (activeHistoryId === id) {
          handleNewCheck();
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/fraudshield/auth/user", { method: "DELETE" });
    setUser(null);
    setHistory([]);
    window.dispatchEvent(new Event("fs-auth-changed"));
    router.push("/");
    router.refresh();
  };

  const filteredHistory = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.inputText.toLowerCase().includes(q) ||
        item.scamCategory.toLowerCase().includes(q) ||
        (item.extractedText || "").toLowerCase().includes(q)
    );
  }, [history, historyQuery]);

  const groupedHistory = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today: HistoryCheck[] = [];
    const earlier: HistoryCheck[] = [];
    for (const item of filteredHistory) {
      if (new Date(item.createdAt) >= startOfToday) {
        today.push(item);
      } else {
        earlier.push(item);
      }
    }
    return { today, earlier };
  }, [filteredHistory]);

  const trimmedInput = text.trim();
  const looksLikeDomain = /[a-z0-9-]+\.[a-z]{2,}/i.test(trimmedInput);
  const isSubmitDisabled =
    loading || (!selectedImage && trimmedInput.length < 10 && !looksLikeDomain) || isOverLimit;

  const firstName = user?.name?.split(" ")[0] || "";
  const activeTitle =
    turns.length > 0
      ? turns[turns.length - 1].result?.scam_category ||
        turns[turns.length - 1].inputText.slice(0, 42)
      : "New verification";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--surface)] border-r border-[var(--line)]">
      {/* Sidebar Top */}
      <div className="h-14 px-3 flex items-center justify-between gap-2 border-b border-[var(--line)] shrink-0">
        <Link
          href="/"
          className="inline-flex items-center gap-2 min-h-[44px] px-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--bg)] transition-colors"
        >
          <FraudShieldLogo className="h-7 w-7 text-[var(--accent)] shrink-0" />
          <span className="font-[family-name:var(--font-display)] text-base font-bold tracking-tight text-[var(--text)]">
            FraudShield
          </span>
        </Link>

        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            setMobileSidebarOpen(false);
          }}
          className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors cursor-pointer"
          aria-label="Close sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* New Check Button */}
      <div className="p-3 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={handleNewCheck}
          className="w-full min-h-[44px] px-3.5 rounded-[var(--radius-md)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New check
          </span>
          <span className="text-[11px] font-mono opacity-80">AI</span>
        </button>

        {user && history.length > 3 && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Search history…"
              className="w-full min-h-[38px] pl-8 pr-3 rounded-[var(--radius-sm)] border border-[var(--line)] bg-[var(--bg)] text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}
      </div>

      {/* Scrollable Scan History */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {!authLoaded ? (
          <div className="px-2 py-4 text-xs text-[var(--text-muted)]">Loading workspace…</div>
        ) : !user ? (
          <div className="mx-1 p-3.5 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] space-y-2.5">
            <p className="text-xs font-semibold text-[var(--text)]">
              Save your scan history
            </p>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Sign in with Google or email to keep your checks and Drive screenshots organized in one place.
            </p>
            <Link
              href="/login?next=/check"
              className="btn-primary w-full text-xs min-h-[38px]"
            >
              Sign in to sync
            </Link>
          </div>
        ) : historyLoading && history.length === 0 ? (
          <div className="px-2 py-4 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Loading history…
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="px-2.5 py-4 text-xs text-[var(--text-muted)] leading-relaxed">
            {historyQuery
              ? "No matching checks found."
              : "Your verified messages and screenshots will appear here automatically."}
          </div>
        ) : (
          <>
            {groupedHistory.today.length > 0 && (
              <div className="space-y-1">
                <p className="px-2.5 pt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  Today
                </p>
                {groupedHistory.today.map((item) => {
                  const isActive = activeHistoryId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleOpenHistoryItem(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenHistoryItem(item);
                        }
                      }}
                      className={cn(
                        "group flex items-center justify-between gap-2 px-2.5 py-2 min-h-[42px] rounded-[var(--radius-sm)] cursor-pointer transition-colors",
                        isActive
                          ? "bg-[var(--bg)] border border-[var(--line-strong)] text-[var(--text)]"
                          : "text-[var(--text)] hover:bg-[var(--bg)] border border-transparent"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn("h-2 w-2 rounded-full shrink-0", getRiskDotColor(item.riskLevel))}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {item.inputText || item.scamCategory}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                            <span>{item.riskScore}/100</span>
                            {item.hasImage && (
                              <ImageIcon className="h-3 w-3 shrink-0" aria-label="Has screenshot" />
                            )}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => void handleDeleteHistoryItem(e, item.id)}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center justify-center h-7 w-7 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-surface)] transition-all cursor-pointer shrink-0"
                        aria-label="Delete check from history"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {groupedHistory.earlier.length > 0 && (
              <div className="space-y-1">
                <p className="px-2.5 pt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  Earlier
                </p>
                {groupedHistory.earlier.map((item) => {
                  const isActive = activeHistoryId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleOpenHistoryItem(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenHistoryItem(item);
                        }
                      }}
                      className={cn(
                        "group flex items-center justify-between gap-2 px-2.5 py-2 min-h-[42px] rounded-[var(--radius-sm)] cursor-pointer transition-colors",
                        isActive
                          ? "bg-[var(--bg)] border border-[var(--line-strong)] text-[var(--text)]"
                          : "text-[var(--text)] hover:bg-[var(--bg)] border border-transparent"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn("h-2 w-2 rounded-full shrink-0", getRiskDotColor(item.riskLevel))}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {item.inputText || item.scamCategory}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                            <span>{item.riskScore}/100</span>
                            {item.hasImage && (
                              <ImageIcon className="h-3 w-3 shrink-0" aria-label="Has screenshot" />
                            )}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => void handleDeleteHistoryItem(e, item.id)}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center justify-center h-7 w-7 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-surface)] transition-all cursor-pointer shrink-0"
                        aria-label="Delete check from history"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Sidebar Quick Links & User Profile */}
      <div className="border-t border-[var(--line)] p-2.5 space-y-1 shrink-0">
        <div className="grid grid-cols-2 gap-1 pb-1.5">
          <Link
            href="/website"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Website check
          </Link>
          <Link
            href="/social"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors"
          >
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Social check
          </Link>
          <Link
            href="/threats"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Threat feed
          </Link>
          <Link
            href="/report"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors"
          >
            <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Report
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors"
          >
            <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Home
          </Link>
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-[var(--radius-sm)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg)] transition-colors"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Admin
            </Link>
          )}
        </div>

        {user ? (
          <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-[var(--radius-md)] bg-[var(--bg)] border border-[var(--line)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text)] truncate">{user.name}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center justify-center h-8 w-8 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-surface)] transition-colors cursor-pointer shrink-0"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link
            href="/login?next=/check"
            className="w-full min-h-[40px] px-3 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-raised)] flex items-center justify-center transition-colors"
          >
            Log in or create account
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="relative flex h-dvh w-full overflow-hidden bg-[var(--bg)]"
      onDragEnter={handleWindowDragEnter}
      onDragLeave={handleWindowDragLeave}
      onDragOver={handleWindowDragOver}
      onDrop={handleWindowDrop}
    >
      {/* Full-Window Drag-and-Drop Overlay */}
      {isWindowDragging && (
        <div
          className="fixed inset-0 z-50 bg-[var(--surface-ink)]/85 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none"
          aria-live="polite"
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-dashed border-white/70 bg-[var(--surface-ink)] p-10 text-center space-y-3 text-white">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[var(--accent)] flex items-center justify-center">
              <UploadCloud className="h-7 w-7 text-white" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Drop screenshot to inspect
            </h2>
            <p className="text-sm text-[var(--text-on-ink-muted)]">
              FraudShield Vision reads text, links, and visual red flags — and archives evidence in Google Drive.
            </p>
          </div>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden md:block shrink-0 transition-all duration-200 overflow-hidden",
          sidebarOpen ? "w-72" : "w-0"
        )}
        aria-label="Scan history sidebar"
      >
        <div className="w-72 h-full">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main ChatGPT-Style AI Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full bg-[var(--bg)]">
        {/* Top Minimal Workspace Header */}
        <header className="h-14 px-3 sm:px-5 border-b border-[var(--line)] flex items-center justify-between gap-3 shrink-0 bg-[var(--bg)]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileSidebarOpen(true);
                } else {
                  setSidebarOpen((prev) => !prev);
                }
              }}
              className={cn(
                "inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer",
                sidebarOpen && "md:hidden"
              )}
              aria-label="Open sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="font-[family-name:var(--font-display)] text-sm sm:text-base font-bold text-[var(--text)] shrink-0">
                FraudShield AI
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--line)] text-[var(--text-muted)] hidden sm:inline-block shrink-0">
                Vision 2.5
              </span>
              {turns.length > 0 && (
                <span className="text-xs text-[var(--text-muted)] truncate hidden md:inline">
                  / {activeTitle}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={handleNewCheck}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[var(--radius-sm)] border border-[var(--line-strong)] bg-[var(--bg)] hover:bg-[var(--surface)] text-xs font-semibold text-[var(--text)] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New check
              </button>
            )}
            {!user && authLoaded && (
              <Link
                href="/login?next=/check"
                className="inline-flex items-center min-h-[38px] px-3.5 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
              >
                Log in
              </Link>
            )}
          </div>
        </header>

        {/* Scrollable Thread / Empty Greeting Canvas */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6">
          {turns.length === 0 ? (
            <div className="min-h-full max-w-3xl mx-auto flex flex-col items-center justify-center py-10 space-y-8">
              <div className="text-center space-y-3 max-w-xl">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center">
                  <FraudShieldLogo className="h-7 w-7 text-[var(--accent)]" />
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--text)]">
                  {firstName ? `${getGreeting()}, ${firstName}` : "What would you like to verify?"}
                </h1>
                <p className="text-sm sm:text-base text-[var(--text-muted)]">
                  Paste any suspicious message or drag and drop a screenshot anywhere on this window for an instant forensic verdict.
                </p>
              </div>

              {/* 4 Clean Quick-Start Cards */}
              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void loadSampleImage("Postal SMS Notice", samplePostalSvg, "sms")}
                  className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--bg)] text-left transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <ImageIcon className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    Postal SMS screenshot
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Test Vision OCR on a fake $1.99 parcel redelivery alert
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => void loadSampleImage("Crypto Bot Flyer", sampleCryptoSvg, "investment")}
                  className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--bg)] text-left transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <ImageIcon className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    Crypto bot flyer
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Inspect a 300% weekly return Telegram wallet deposit flyer
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setText(exampleTextMessages.job.text);
                    setSelectedType("job");
                    setSelectedImage(null);
                    textareaRef.current?.focus();
                  }}
                  className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--bg)] text-left transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <MessageSquareText className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    {exampleTextMessages.job.label}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {exampleTextMessages.job.subtitle}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setText(exampleTextMessages.scholarship.text);
                    setSelectedType("scholarship");
                    setSelectedImage(null);
                    textareaRef.current?.focus();
                  }}
                  className="p-4 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--bg)] text-left transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <MessageSquareText className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                    {exampleTextMessages.scholarship.label}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {exampleTextMessages.scholarship.subtitle}
                  </p>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-8 space-y-8">
              {turns.map((turn) => (
                <div key={turn.id} className="space-y-5">
                  {/* User Message Turn */}
                  <div className="flex justify-end">
                    <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 space-y-3">
                      {turn.imagePreview && (
                        <div className="space-y-1.5">
                          <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--bg)] max-w-xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={turn.imagePreview}
                              alt="Submitted scam screenshot"
                              className="max-h-56 w-auto object-contain"
                            />
                          </div>
                          {turn.imageUrl && (
                            <a
                              href={turn.imageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                            >
                              Open in Google Drive
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}

                      {turn.inputText && (
                        <p className="text-sm sm:text-[0.9375rem] text-[var(--text)] whitespace-pre-wrap leading-relaxed">
                          {turn.inputText}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* AI Forensic Response Turn */}
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center shrink-0 mt-1">
                      <FraudShieldLogo className="h-4 w-4 text-[var(--accent)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      {turn.loading ? (
                        <div className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--bg)] p-6 flex items-center gap-3">
                          <Loader2
                            className="h-5 w-5 text-[var(--accent)] animate-spin shrink-0"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="text-sm font-semibold text-[var(--text)]">
                              {turn.imagePreview
                                ? "Reading screenshot with FraudShield Vision…"
                                : "Analyzing message patterns…"}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              Checking payment demands, spoofed domains, Drive archive, and community threat ledger.
                            </p>
                          </div>
                        </div>
                      ) : turn.error ? (
                        <div
                          role="alert"
                          className="flex items-start gap-2.5 p-4 rounded-[var(--radius-md)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-sm font-medium text-[var(--danger)]"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{turn.error}</span>
                        </div>
                      ) : turn.result ? (
                        <ScamResultCard result={turn.result} onReset={handleNewCheck} />
                      ) : null}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={threadEndRef} />
            </div>
          )}
        </div>

        {/* Sticky Bottom ChatGPT-Style Multimodal Composer */}
        <div className="px-4 sm:px-6 pb-4 pt-2 bg-[var(--bg)] border-t border-[var(--line)]/60 shrink-0">
          <form
            onSubmit={handleAnalyze}
            onDragOver={(e) => {
              e.preventDefault();
              setIsComposerDragging(true);
            }}
            onDragLeave={() => setIsComposerDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              dragDepthRef.current = 0;
              setIsWindowDragging(false);
              setIsComposerDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) processImageFile(file);
            }}
            className="max-w-3xl mx-auto space-y-2"
          >
            <input
              id="workspace-screenshot-input"
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processImageFile(file);
              }}
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
            />

            {error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-line)] text-xs font-medium text-[var(--danger)]"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {error}
                </span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="p-1 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div
              className={cn(
                "rounded-2xl border bg-[var(--bg)] transition-colors",
                isComposerDragging
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--line-strong)] focus-within:border-[var(--accent)]"
              )}
            >
              {/* Attached Image Preview Strip */}
              {selectedImage && (
                <div className="px-3.5 pt-3 pb-1 flex items-center gap-3">
                  <div className="relative inline-flex items-center gap-2.5 p-2 pr-3 rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)]">
                    <div className="h-12 w-12 rounded-[var(--radius-sm)] overflow-hidden border border-[var(--line)] bg-[var(--bg)] shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedImage.dataUrl}
                        alt="Attached screenshot"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 max-w-[200px]">
                      <p className="text-xs font-semibold text-[var(--text)] truncate">
                        {selectedImage.fileName}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {selectedImage.fileSize} · Ready for Vision scan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedImage(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[var(--bg)] border border-[var(--line-strong)] text-[var(--text)] hover:bg-[var(--danger-surface)] hover:text-[var(--danger)] transition-colors cursor-pointer shrink-0"
                      aria-label="Remove attached image"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Prompt Textarea */}
              <div className="px-4 pt-3 pb-1">
                <label htmlFor="workspace-prompt" className="sr-only">
                  Paste suspicious message or add notes about your screenshot
                </label>
                <textarea
                  id="workspace-prompt"
                  ref={textareaRef}
                  rows={1}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (!isSubmitDisabled) {
                        void handleAnalyze();
                      }
                    }
                  }}
                  placeholder={
                    selectedImage
                      ? "Add optional context about this screenshot, or press Enter to scan…"
                      : "Message FraudShield — paste suspicious text, enter a website (e.g. domarilabs.tech), or drop a screenshot…"
                  }
                  className="w-full resize-none bg-transparent text-sm sm:text-[0.9375rem] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-[180px] leading-relaxed"
                />
              </div>

              {/* Composer Bottom Toolbar */}
              <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
                    title="Upload or drag and drop a screenshot"
                  >
                    <ImagePlus className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Add image</span>
                  </button>

                  <div className="relative">
                    <label htmlFor="workspace-category" className="sr-only">
                      Message category
                    </label>
                    <select
                      id="workspace-category"
                      value={selectedType}
                      onChange={(e) => setSelectedType(e.target.value as MessageType | "")}
                      className="min-h-[40px] pl-3 pr-7 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-xs font-medium text-[var(--text)] appearance-none cursor-pointer focus:outline-none focus:border-[var(--accent)]"
                    >
                      {messageTypes.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {charCount > 0 && (
                    <span
                      className={cn(
                        "text-[11px] tabular-nums hidden sm:inline",
                        isOverLimit ? "text-[var(--danger)] font-semibold" : "text-[var(--text-muted)]"
                      )}
                    >
                      {charCount.toLocaleString()} / 10,000
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmitDisabled}
                    className="inline-flex items-center justify-center h-10 w-10 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors cursor-pointer shrink-0"
                    aria-label="Check message or screenshot"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-center text-[var(--text-muted)]">
              Drag &amp; drop screenshots anywhere · Saved checks sync to Supabase &amp; Google Drive
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function CheckPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
          Loading FraudShield scanner…
        </div>
      }
    >
      <ScannerWorkspace />
    </Suspense>
  );
}
