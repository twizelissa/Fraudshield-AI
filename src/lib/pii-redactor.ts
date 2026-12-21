export interface PiiRedactionResult {
  redactedText: string;
  detectedCount: number;
  redactedTypes: string[];
}

interface PiiRule {
  type: string;
  regex: RegExp;
  replacement: string;
}

const PII_RULES: PiiRule[] = [
  {
    type: "email_address",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: "[REDACTED_EMAIL]",
  },
  {
    type: "payment_card",
    regex: /\b(?:\d[ -]*?){13,16}\b/g,
    replacement: "[REDACTED_CARD]",
  },
  {
    type: "rwanda_national_id",
    regex: /\b1\s?(?:19|20)\d{2}\s?[78]\s?\d{7}\s?\d\s?\d{2}\b/g,
    replacement: "[REDACTED_NATIONAL_ID]",
  },
  {
    type: "phone_number",
    regex: /(?:\+\d{1,3}[\s.-]?)?(?:\(?0?7\d\)?[\s.-]?\d{3}[\s.-]?\d{4}|\+\d{1,3}[\s.-]?\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4})/g,
    replacement: "[REDACTED_PHONE]",
  },
  {
    type: "crypto_wallet",
    regex: /\b(?:bc1[a-z0-9]{25,62}|0x[a-fA-F0-9]{40}|T[A-Za-z1-9]{33})\b/g,
    replacement: "[REDACTED_WALLET]",
  },
  {
    type: "otp_or_pin",
    regex: /\b(?:(?:pin|otp|code|passcode|momo\s*pin|umubare\s*w['’]?ibanga|code\s*secret|namba\s*ya\s*siri)\s*(?:is|:|=)?\s*)(\d{4,8})\b/gi,
    replacement: "[REDACTED_PIN_OR_OTP]",
  },
];

export function redactPii(text: string): PiiRedactionResult {
  if (!text) {
    return { redactedText: "", detectedCount: 0, redactedTypes: [] };
  }

  let redactedText = text;
  let detectedCount = 0;
  const types = new Set<string>();

  for (const rule of PII_RULES) {
    const matches = redactedText.match(rule.regex);
    if (matches && matches.length > 0) {
      detectedCount += matches.length;
      types.add(rule.type);
      redactedText = redactedText.replace(rule.regex, rule.replacement);
    }
  }

  return {
    redactedText,
    detectedCount,
    redactedTypes: Array.from(types),
  };
}
