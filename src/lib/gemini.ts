import { GoogleGenerativeAI } from "@google/generative-ai";
import { ScamAnalysis, MessageType, DomainAgeInfo } from "@/types/fraudshield";

function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set. Please check your .env.local file.");
  }
  return new GoogleGenerativeAI(apiKey);
}

const messageTypeLabels: Record<MessageType, string> = {
  job: "job offer",
  scholarship: "scholarship offer",
  grant: "grant offer",
  email: "email",
  sms: "SMS or WhatsApp message",
  investment: "investment opportunity",
  unknown: "message or offer",
};

const SUPPORTED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/heic",
  "image/heif",
]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripEmojis(text: string): string {
  if (!text) return "";
  return text
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1FA70}-\u{1FAFF}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

async function callGeminiWithRetry(
  model: ReturnType<typeof GoogleGenerativeAI.prototype.getGenerativeModel>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  contentParts: string | Array<any>,
  retries = 2
): Promise<string> {
  try {
    const parts = Array.isArray(contentParts) ? contentParts : [contentParts];
    const result = await model.generateContent(parts);
    return result.response.text().trim();
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    const errMsg = error?.message || (err instanceof Error ? err.message : String(err));

    const isTransient =
      error?.status === 429 ||
      error?.status === 503 ||
      error?.status === 502 ||
      error?.status === 504 ||
      errMsg.includes("429") ||
      errMsg.includes("503") ||
      errMsg.includes("overloaded") ||
      errMsg.includes("high demand");

    if (isTransient && retries > 0) {
      await sleep(retries === 2 ? 2500 : 5000);
      return callGeminiWithRetry(model, contentParts, retries - 1);
    }
    throw err;
  }
}

function runHeuristicFallback(
  text: string,
  hasImage: boolean,
  messageType: MessageType,
  learnedThreatCount: number,
  domainChecks: DomainAgeInfo[] = []
): ScamAnalysis {
  const lower = text.toLowerCase();
  const signs: string[] = [];
  let score = 15;

  const patterns: Array<{ regex: RegExp; weight: number; label: string }> = [
    { regex: /(registration fee|processing fee|starter kit|redelivery fee|western union|deposit|advance fee|upfront|pay \$\d+|send \d+\s*(btc|usdt|eth))/i, weight: 35, label: "Demands an upfront fee, deposit, or cryptocurrency transfer before delivering the promised offer." },
    { regex: /(urgent|act now|expires in|within 24 hours|today only|limited (spots|slots|positions)|suspended)/i, weight: 20, label: "Applies artificial urgency or countdown pressure to rush your decision." },
    { regex: /(guaranteed return|300%|zero risk|earn \$\d+\/day|no experience needed|selected for.*scholarship|won.*lottery)/i, weight: 28, label: "Makes unrealistic financial or opportunity guarantees that legitimate organizations do not offer." },
    { regex: /(whatsapp|telegram|@gmail\.com|@yahoo\.com|@outlook\.com|bot|bc1q)/i, weight: 15, label: "Directs communication through personal messaging apps, webmail, or unverified crypto wallets." },
    { regex: /(password|otp|pin|bank details|id number|passport|verify your account|http:\/\/)/i, weight: 25, label: "Requests sensitive identity/banking credentials or links to an unencrypted domain." },
  ];

  for (const p of patterns) {
    if (p.regex.test(lower)) {
      score += p.weight;
      signs.push(p.label);
    }
  }

  for (const d of domainChecks) {
    if (d.riskSignal === "unregistered") {
      score += 30;
      signs.push(`Domain ${d.domain} is not registered or has no active DNS record.`);
    } else if (d.riskSignal === "very_new") {
      score += 22;
      signs.push(`Domain ${d.domain} is newly registered (${d.ageText} old, created ${d.createdAt?.slice(0, 10) || "recently"}).`);
    }
  }

  if (hasImage && !text.trim()) {
    score = Math.max(score, 45);
    signs.push("Live vision engine temporarily busy; verify sender domain, fee demands, and official channels manually.");
  }

  score = Math.max(5, Math.min(96, score));
  const risk_level: ScamAnalysis["risk_level"] =
    score <= 30 ? "Low Risk" : score <= 70 ? "Medium Risk" : "High Risk";

  let scam_category: ScamAnalysis["scam_category"] = "General suspicious message";
  if (/job|hiring|clerk|salary|remote/i.test(lower) || messageType === "job") scam_category = "Fake job";
  else if (/scholarship|tuition|university/i.test(lower) || messageType === "scholarship") scam_category = "Fake scholarship";
  else if (/grant|award/i.test(lower) || messageType === "grant") scam_category = "Fake grant";
  else if (/btc|crypto|investment|return|trading/i.test(lower) || messageType === "investment") scam_category = "Fake investment";
  else if (/parcel|delivery|tracking|usps|dhl|redelivery/i.test(lower)) scam_category = "Fake delivery/payment scam";
  else if (/http|verify|account|password|login/i.test(lower)) scam_category = "Phishing";
  else if (score <= 30) scam_category = "Unknown";

  return {
    risk_score: score,
    risk_level,
    scam_category,
    confidence_level: signs.length >= 2 ? "High" : "Medium",
    summary:
      score > 70
        ? "This message contains multiple high-confidence scam signatures, including payment or urgency tactics commonly used in advance-fee and phishing fraud."
        : score > 30
          ? "This submission shows suspicious indicators that require independent verification before you reply or share personal information."
          : "No major automated fraud signatures were triggered, though you should still verify the sender through official channels.",
    warning_signs: signs.length > 0 ? signs : ["No immediate payment or credential theft keywords detected."],
    recommended_actions: [
      "Do not send money, registration fees, or cryptocurrency to claim an offer.",
      "Do not click links inside the message; look up the organization's official website independently.",
      "Never share passwords, one-time codes (OTPs), national ID photos, or banking credentials over SMS or WhatsApp.",
      "Report the sender and block the number if they pressure you to act immediately.",
    ],
    sources: [],
    disclaimer: "This result is for guidance only. Always verify important opportunities through official sources.",
    extracted_text: "",
    visual_indicators: [],
    has_image: hasImage,
    learned_patterns_count: learnedThreatCount,
    decisiveness_factor: "Evaluated with FraudShield local heuristic engine (live AI fallback active)",
    matched_learned_patterns: [],
  };
}

export interface AnalyzeScamOptions {
  text?: string;
  image?: {
    base64: string;
    mimeType: string;
  };
  messageType?: MessageType;
  learnedThreatCount?: number;
  learnedThreatExamples?: Array<{ snippet: string; category?: string | null }>;
  domainChecks?: DomainAgeInfo[];
}

export async function analyzeScam(options: AnalyzeScamOptions): Promise<ScamAnalysis> {
  const {
    text = "",
    image,
    messageType = "unknown",
    learnedThreatCount = 0,
    learnedThreatExamples = [],
    domainChecks = [],
  } = options;

  const hasImage = Boolean(image?.base64);
  const normalizedMime = (image?.mimeType || "image/png").toLowerCase();

  if (hasImage && !SUPPORTED_IMAGE_MIMES.has(normalizedMime)) {
    throw new Error(
      `Unsupported image format (${normalizedMime}). Upload a PNG, JPEG, or WebP screenshot.`
    );
  }

  const typeLabel = messageTypeLabels[messageType];

  const memoryBlock =
    learnedThreatExamples.length > 0
      ? `ADAPTIVE THREAT TRAINING MEMORY (${learnedThreatCount} historical cases indexed):
FraudShield's adaptive network has accumulated verified scam patterns and image scans. Use these precedents to inform your decision:
${learnedThreatExamples
        .slice(0, 6)
        .map(
          (ex, idx) =>
            `[Precedent #${idx + 1}] Type: ${ex.category || "Scam"} | Pattern: "${ex.snippet.slice(0, 160).replace(/\n/g, " ")}"`
        )
        .join("\n")}

DECISIVENESS DIRECTIVE:
1. If the current scan exhibits traits matching any historical precedents, cite the matched vector in "matched_learned_patterns" and state a specific decisiveness rating in "decisiveness_factor".
2. If this is a novel vector, note that it will be indexed for future scans.`
      : `ADAPTIVE THREAT TRAINING MEMORY:
Baseline threat memory active. This scan will be indexed to improve future checks.`;

  const domainIntelBlock =
    domainChecks.length > 0
      ? `LIVE WEBSITE / DOMAIN AGE VERIFICATION (Official ICANN RDAP):
${domainChecks
        .map(
          (d) =>
            `- Domain: ${d.domain} | Created: ${d.createdAt ? d.createdAt.slice(0, 10) : "Unknown"} | Age: ${d.ageText} | Updated: ${d.updatedAt ? d.updatedAt.slice(0, 10) : "Unknown"} | Expires: ${d.expiresAt ? d.expiresAt.slice(0, 10) : "Unknown"} | Registrar: ${d.registrar || "Unknown"} | Signal: ${d.riskSignal.toUpperCase()} (${d.summary})`
        )
        .join("\n")}

DOMAIN AGE DIRECTIVE:
- Factor the real domain registration age above directly into your risk_score, summary, and warning_signs.
- A domain under 90 days old or unregistered/NXDOMAIN is a significant fraud/phishing signal if combined with financial requests, job/scholarship offers, or impersonation of an older brand; if a user is simply checking a legitimate new website with no scam claims, explain clearly that the site is newly registered (${domainChecks[0]?.ageText || "new"}) so they should verify ownership independently.`
      : "";

  const prompt = `You are FraudShield, a scam detection and verification engine with web search and multimodal vision capabilities.
Analyze the following ${typeLabel} ${hasImage ? "screenshot/image and accompanying context" : "text"} and determine whether it is a scam, phishing attempt, fake job offer, fake scholarship, fake grant, fake investment, fraudulent delivery notice, or suspicious offer.

${hasImage ? `IMAGE / VISION & OCR INSTRUCTIONS:
- Transcribe all visible text accurately into "extracted_text".
- Inspect visual markers, formatting, logos, seals, sender handles, URL bars, watermark forgery, and urgency banners. Detail these in "visual_indicators".
- Evaluate whether visual elements mimic trusted institutions (banks, government, delivery couriers, universities) or use spoofed branding.` : ""}

EVALUATION CRITERIA:
1. Requests for money, fees, deposits, starter kit purchases, registration payments, or processing fees.
2. Requests for passwords, OTPs, bank credentials, ID numbers, passport photos, or sensitive documents.
3. Unrealistic promises such as guaranteed jobs, instant scholarship grants, high investment returns, or lottery winnings.
4. Artificial urgency, pressure tactics, countdowns, or instructions to hide the conversation.
5. Suspicious contact channels (unofficial domains, personal WhatsApp/Telegram recruitment, generic webmail).
6. Grammar errors, odd phrasing, mismatched company names, or domain spoofing.

${memoryBlock}

${domainIntelBlock}

Use web search when helpful to verify reported domains, scam templates, or public advisories and include verified URLs in "sources".

${text ? `Accompanying Text:\n"""\n${text}\n"""` : ""}

Return ONLY valid JSON (no markdown fences, no explanatory prose) matching this exact schema:
{
  "risk_score": <integer 0-100>,
  "risk_level": <"Low Risk" | "Medium Risk" | "High Risk">,
  "scam_category": <"Fake job" | "Fake scholarship" | "Fake grant" | "Phishing" | "Fake investment" | "Romance/social scam" | "Fake delivery/payment scam" | "General suspicious message" | "Unknown">,
  "confidence_level": <"Low" | "Medium" | "High">,
  "summary": <string: 1-2 sentence concise, factual summary>,
  "warning_signs": <array of strings: specific red flags detected>,
  "recommended_actions": <array of strings: practical next steps to protect the user>,
  "sources": <array of strings: relevant URLs or verified external warnings found online>,
  "disclaimer": "This result is for guidance only. Always verify important opportunities through official sources.",
  "extracted_text": <string: all text recognized from the image via OCR, or empty string if no image>,
  "visual_indicators": <array of strings: detected visual artifacts, spoofed logos, layout cues, or empty array if none>,
  "decisiveness_factor": <string: concise explanation of confidence grounded in threat memory>,
  "matched_learned_patterns": <array of strings: specific learned threat templates matching this submission>
}

CRITICAL RULES:
- Do NOT include emojis or pictorial symbols in any field.
- Risk score: 0-30 = Low Risk, 31-70 = Medium Risk, 71-100 = High Risk. Risk level must strictly correspond.
- Maintain a calm, direct, factual tone.`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const contentParts: Array<any> = [prompt];

  if (hasImage && image) {
    const cleanBase64 = image.base64.replace(/^data:[^;]+;base64,/, "").trim();
    contentParts.push({
      inlineData: {
        data: cleanBase64,
        mimeType: normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime,
      },
    });
  }

  let responseText: string;
  try {
    const genAI = getGenAI();
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tools: [{ googleSearch: {} }] as any,
    });
    responseText = await callGeminiWithRetry(model, contentParts);
  } catch (err) {
    console.warn("Gemini API unavailable or rate-limited; using local heuristic fallback:", err);
    return runHeuristicFallback(text, hasImage, messageType, learnedThreatCount, domainChecks);
  }

  const cleaned = responseText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: ScamAnalysis;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      parsed = JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
    } else {
      return runHeuristicFallback(text, hasImage, messageType, learnedThreatCount, domainChecks);
    }
  }

  parsed.risk_score = Math.max(0, Math.min(100, Math.round(Number(parsed.risk_score) || 0)));

  if (parsed.risk_score <= 30) parsed.risk_level = "Low Risk";
  else if (parsed.risk_score <= 70) parsed.risk_level = "Medium Risk";
  else parsed.risk_level = "High Risk";

  parsed.summary = stripEmojis(parsed.summary || "");
  parsed.warning_signs = (parsed.warning_signs || []).map(stripEmojis).filter(Boolean);
  parsed.recommended_actions = (parsed.recommended_actions || []).map(stripEmojis).filter(Boolean);
  parsed.sources = Array.isArray(parsed.sources) ? parsed.sources : [];

  parsed.extracted_text = stripEmojis(parsed.extracted_text || "");
  parsed.visual_indicators = (parsed.visual_indicators || []).map(stripEmojis).filter(Boolean);
  parsed.has_image = hasImage;

  parsed.learned_patterns_count = learnedThreatCount;
  parsed.decisiveness_factor = stripEmojis(
    parsed.decisiveness_factor ||
      (parsed.risk_score > 70
        ? "High confidence — grounded against FraudShield threat memory"
        : "Verified against FraudShield threat memory")
  );
  parsed.matched_learned_patterns = (parsed.matched_learned_patterns || []).map(stripEmojis).filter(Boolean);

  return parsed;
}

export async function analyzeScamText(
  text: string,
  messageType: MessageType = "unknown"
): Promise<ScamAnalysis> {
  return analyzeScam({ text, messageType });
}
