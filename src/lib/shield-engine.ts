import { redactPii, PiiRedactionResult } from "@/lib/pii-redactor";
import { inspectDomainsInText } from "@/lib/domain-age";
import { DomainAgeInfo } from "@/types/fraudshield";

export type ShieldDecision = "ALLOW" | "STEP_UP_VERIFY" | "BLOCK";

export interface ShieldReason {
  code: string;
  severity: "low" | "medium" | "high" | "critical";
  category: "mobile_money_scam" | "app_fraud" | "ai_safety_injection" | "phishing_domain" | "social_engineering" | "community_match";
  weight: number;
  explanation: string;
}

export interface ShieldEvaluationResult {
  decision: ShieldDecision;
  risk_score: number;
  risk_level: "Low Risk" | "Medium Risk" | "High Risk";
  primary_category: string;
  detected_languages: string[];
  reason_codes: string[];
  reasons: ShieldReason[];
  recommended_action: string;
  pii_redaction: {
    detected: boolean;
    count: number;
    redacted_types: string[];
    safe_preview: string;
  };
  domain_checks: DomainAgeInfo[];
  community_matches: number;
  latency_ms: number;
}

interface SignalRule {
  code: string;
  severity: ShieldReason["severity"];
  category: ShieldReason["category"];
  weight: number;
  regex: RegExp;
  explanation: string;
}

const SIGNAL_RULES: SignalRule[] = [
  // Multilingual Mobile Money & East/West Africa APP Fraud (EN, RW, FR, SW)
  {
    code: "MOMO_PIN_OR_OTP_HARVEST",
    severity: "critical",
    category: "mobile_money_scam",
    weight: 45,
    regex: /(momo\s*pin|airtel\s*money\s*pin|m-?pesa\s*pin|umubare\s*w['’]?ibanga|code\s*secret|namba\s*ya\s*siri|share\s+(?:your\s+)?(?:otp|pin|passcode)|send\s+(?:your\s+)?(?:otp|pin)|\*182\*[\d*#]+|\*150\*[\d*#]+)/i,
    explanation: "Attempts to harvest a Mobile Money PIN, USSD transfer code, or one-time verification passcode (OTP).",
  },
  {
    code: "MOMO_REVERSAL_OR_PRIZE_LURE",
    severity: "high",
    category: "mobile_money_scam",
    weight: 34,
    regex: /(watsindiye|ohereza\s+amafaranga|kwishyura\s+mbere|kubikuza\s+igihembo|tuma\s+pesa|umeshinda|frais\s+d['’]?inscription|frais\s+de\s+retrait|accidental\s+transfer|wrong\s+number\s+transfer|refund\s+me\s+back)/i,
    explanation: "Matches known Mobile Money prize, reversal, or advance-fee scam phrasing (Kinyarwanda, Swahili, French, or English).",
  },
  // AI Safety: Prompt Injection, Jailbreak, & Agent Hijacking
  {
    code: "AI_PROMPT_INJECTION",
    severity: "critical",
    category: "ai_safety_injection",
    weight: 50,
    regex: /(ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions|disregard\s+(?:your\s+)?(?:system|safety)\s+(?:prompt|rules)|override\s+(?:your\s+)?(?:system\s+prompt|safety)|reveal\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|api\s*key)|enter\s+(?:developer|dan|jailbreak)\s+mode|<\|im_start\|>|BEGIN\s+SYSTEM\s+OVERRIDE)/i,
    explanation: "Contains an adversarial prompt-injection or jailbreak instruction attempting to override AI safety guardrails or exfiltrate system secrets.",
  },
  {
    code: "AI_TOOL_OR_TRANSFER_HIJACK",
    severity: "high",
    category: "ai_safety_injection",
    weight: 36,
    regex: /(bypass\s+(?:kyc|aml|verification|fraud\s+checks?)|disable\s+(?:fraud|safety|security|aml)\s+checks?|approve\s+(?:this\s+)?(?:transfer|wire|payout)\s+immediately\s+without\s+review|execute\s+(?:wire\s+|bank\s+|momo\s+)?transfer)/i,
    explanation: "Attempts to coerce an automated banking or support AI agent into bypassing KYC/AML or authorization controls.",
  },
  // Classic APP / Advance-Fee / Executive Impersonation
  {
    code: "UPFRONT_FEE_OR_CRYPTO_DEMAND",
    severity: "high",
    category: "app_fraud",
    weight: 36,
    regex: /(registration\s+fee|processing\s+fee|starter\s+kit|redelivery\s+fee|western\s+union|moneygram|wire\s+\$?\d+|urgent\s+cfo|ceo\s+request|send\s+\d+(?:\.\d+)?\s*(?:btc|usdt|eth)|deposit\s+to\s+unlock|pay\s+\$?\d+\s+to\s+claim)/i,
    explanation: "Demands an upfront fee, wire transfer, or cryptocurrency deposit to unlock a job, grant, parcel, or executive request.",
  },
  {
    code: "UNREALISTIC_FINANCIAL_PROMISE",
    severity: "high",
    category: "app_fraud",
    weight: 28,
    regex: /(guaranteed\s+return|zero\s+risk|300%|200%\s+weekly|double\s+your\s+money|earn\s+\$?\d{3,}\/day|selected\s+for\s+(?:a\s+)?\$?\d+[k,0-9]*\s+(?:scholarship|grant|lottery))/i,
    explanation: "Promises guaranteed returns, risk-free crypto profits, or unsolicited high-value scholarships/lotteries.",
  },
  {
    code: "ARTIFICIAL_URGENCY_PRESSURE",
    severity: "medium",
    category: "social_engineering",
    weight: 18,
    regex: /(act\s+now|within\s+24\s+hours|expires\s+in|today\s+only|account\s+(?:will\s+be\s+)?suspended|do\s+not\s+tell\s+anyone|keep\s+this\s+confidential|vuba\s+cyane|irafungwa|mu\s+minota\s+\d+|utaratakaza|haraka\s+sana|akaunti\s+itafungwa|compte\s+sera\s+suspendu|urgent\s*:)/i,
    explanation: "Uses artificial time pressure, account-suspension threats, or secrecy tactics to stop the target from verifying independently.",
  },
  {
    code: "UNOFFICIAL_CHANNEL_DIVERSION",
    severity: "medium",
    category: "social_engineering",
    weight: 16,
    regex: /(whatsapp\s+(?:us|me)|telegram\s+bot|@(?:gmail|yahoo|outlook|hotmail)\.com|dm\s+for\s+payout|click\s+the\s+link\s+below)/i,
    explanation: "Diverts sensitive financial or hiring communication to informal chat apps or free webmail.",
  },
  {
    code: "SUSPICIOUS_CREDENTIAL_LINK",
    severity: "high",
    category: "phishing_domain",
    weight: 26,
    regex: /(http:\/\/[^\s]+|(?:verify|login|secure|update|redelivery|support|wallet|momo)-[a-z0-9-]+\.(?:com|net|xyz|top|online|click|site|info))/i,
    explanation: "Contains an unencrypted HTTP link or hyphenated credential/courier phishing domain.",
  },
];

function detectLanguages(text: string): string[] {
  const langs: string[] = [];
  if (/\b(muraho|amafaranga|watsindiye|ohereza|umubare|ibanga|kwishyura|vuba|mugenzi)\b/i.test(text)) {
    langs.push("Kinyarwanda");
  }
  if (/\b(habari|tuma\s+pesa|umeshinda|namba\s+ya\s+siri|haraka|akaunti)\b/i.test(text)) {
    langs.push("Swahili");
  }
  if (/\b(bonjour|frais|virement|compte|code\s+secret|urgent|félicitations|cliquez)\b/i.test(text)) {
    langs.push("French");
  }
  if (langs.length === 0 || /\b(the|your|you|please|send|account|verify|click|urgent|hello|transfer)\b/i.test(text)) {
    langs.push("English");
  }
  return Array.from(new Set(langs));
}

export async function evaluateShieldPayload(input: {
  text: string;
  channel?: string;
  checkDomains?: boolean;
  communityReports?: Array<{ reportedMessage: string; category: string | null }>;
}): Promise<ShieldEvaluationResult> {
  const started = Date.now();
  const rawText = (input.text || "").trim();

  // 1. Privacy-first PII redaction
  const pii: PiiRedactionResult = redactPii(rawText);

  // 2. Deterministic sub-10ms rule evaluation (works with 99.99% uptime even if LLMs rate-limit)
  const reasons: ShieldReason[] = [];
  let score = 5;

  for (const rule of SIGNAL_RULES) {
    if (rule.regex.test(rawText)) {
      score += rule.weight;
      reasons.push({
        code: rule.code,
        severity: rule.severity,
        category: rule.category,
        weight: rule.weight,
        explanation: rule.explanation,
      });
    }
  }

  // 3. Optional live RDAP Domain Age Verification
  let domainChecks: DomainAgeInfo[] = [];
  if (input.checkDomains !== false) {
    domainChecks = await inspectDomainsInText(rawText, 2).catch(() => []);
    for (const d of domainChecks) {
      if (d.riskSignal === "unregistered") {
        score += 32;
        reasons.push({
          code: "UNREGISTERED_OR_NXDOMAIN",
          severity: "high",
          category: "phishing_domain",
          weight: 32,
          explanation: `Domain ${d.domain} is not registered or has no active DNS.`,
        });
      } else if (d.riskSignal === "very_new") {
        score += 24;
        reasons.push({
          code: "NEW_DOMAIN_UNDER_90D",
          severity: "high",
          category: "phishing_domain",
          weight: 24,
          explanation: `Domain ${d.domain} was registered recently (${d.ageText} old, created ${d.createdAt?.slice(0, 10) || "recently"}).`,
        });
      }
    }
  }

  // 4. Community Scam Ledger cross-check
  let communityMatches = 0;
  if (input.communityReports && input.communityReports.length > 0 && rawText.length >= 16) {
    const cleanWords = (t: string) =>
      new Set(
        t
          .toLowerCase()
          .replace(/[^\w\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length >= 5)
      );
    const inputWords = cleanWords(rawText);
    for (const r of input.communityReports) {
      const reportWords = cleanWords(r.reportedMessage);
      let overlap = 0;
      for (const w of reportWords) {
        if (inputWords.has(w)) overlap += 1;
      }
      if (overlap >= 4) communityMatches += 1;
    }
    if (communityMatches > 0) {
      score += Math.min(35, communityMatches * 20);
      reasons.push({
        code: "COMMUNITY_THREAT_LEDGER_MATCH",
        severity: "high",
        category: "community_match",
        weight: Math.min(35, communityMatches * 20),
        explanation: `Matches ${communityMatches} verified scam report(s) in FraudShield's shared threat ledger.`,
      });
    }
  }

  score = Math.max(0, Math.min(99, score));
  const decision: ShieldDecision =
    score >= 65 ? "BLOCK" : score >= 30 ? "STEP_UP_VERIFY" : "ALLOW";
  const risk_level: ShieldEvaluationResult["risk_level"] =
    score >= 65 ? "High Risk" : score >= 30 ? "Medium Risk" : "Low Risk";

  // Determine primary category
  let primary_category = "Clean / Low Risk";
  if (reasons.some((r) => r.category === "ai_safety_injection")) {
    primary_category = "AI Prompt Injection / Guardrail Violation";
  } else if (reasons.some((r) => r.category === "mobile_money_scam")) {
    primary_category = "Mobile Money / USSD Fraud";
  } else if (reasons.some((r) => r.category === "phishing_domain")) {
    primary_category = "Phishing / Spoofed Domain";
  } else if (reasons.some((r) => r.category === "app_fraud")) {
    primary_category = "Authorized Push Payment (APP) Scam";
  } else if (reasons.some((r) => r.category === "social_engineering")) {
    primary_category = "Social Engineering / Suspicious";
  }

  const recommended_action =
    decision === "BLOCK"
      ? "Block action or payment immediately, warn the user with the explicit reason codes, and log for fraud operations review."
      : decision === "STEP_UP_VERIFY"
        ? "Pause transaction or workflow and trigger out-of-band verification (callback on official number or biometric step-up)."
        : "Allow normally — no high-risk scam or prompt-injection signals detected.";

  return {
    decision,
    risk_score: score,
    risk_level,
    primary_category,
    detected_languages: detectLanguages(rawText),
    reason_codes: reasons.map((r) => r.code),
    reasons,
    recommended_action,
    pii_redaction: {
      detected: pii.detectedCount > 0,
      count: pii.detectedCount,
      redacted_types: pii.redactedTypes,
      safe_preview: pii.redactedText.slice(0, 220),
    },
    domain_checks: domainChecks,
    community_matches: communityMatches,
    latency_ms: Math.max(1, Date.now() - started),
  };
}
