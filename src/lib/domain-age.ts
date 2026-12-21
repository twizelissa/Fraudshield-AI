import dns from "node:dns/promises";
import { DomainAgeInfo } from "@/types/fraudshield";

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "ymail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "zoho.com",
]);

const MULTI_PART_TLDS = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "co.rw",
  "ac.rw",
  "gov.rw",
  "co.ke",
  "or.ke",
  "ac.ke",
  "co.za",
  "com.au",
  "com.br",
  "com.ng",
  "co.in",
  "com.cn",
  "co.jp",
]);

function toRegistrableDomain(rawHost: string): string {
  const host = rawHost
    .toLowerCase()
    .trim()
    .replace(/^www\./, "")
    .replace(/\.$/, "");

  const parts = host.split(".").filter(Boolean);
  if (parts.length <= 2) return host;

  const lastTwo = parts.slice(-2).join(".");
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

/**
 * Extracts unique website / sender domains from pasted text or OCR screenshot text.
 */
export function extractDomainsFromText(text: string, maxDomains = 3): string[] {
  if (!text || !text.trim()) return [];
  const found = new Set<string>();

  // 1. Explicit URLs (http://, https://, www.)
  const urlMatches = text.match(/(?:https?:\/\/|www\.)[^\s<>()\[\]"'`,;]+/gi) || [];
  for (const raw of urlMatches) {
    try {
      const normalized = raw.startsWith("http") ? raw : `https://${raw}`;
      const u = new URL(normalized.replace(/[.,!?;:]+$/, ""));
      if (u.hostname && u.hostname.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) {
        found.add(toRegistrableDomain(u.hostname));
      }
    } catch {
      // ignore malformed URL
    }
  }

  // 2. Non-webmail email sender domains (e.g., hr@fakecompany.tech)
  const emailMatches = text.match(/[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi) || [];
  for (const email of emailMatches) {
    const domain = email.split("@")[1]?.toLowerCase();
    if (domain && !FREE_EMAIL_DOMAINS.has(domain)) {
      found.add(toRegistrableDomain(domain));
    }
  }

  // 3. Bare domain mentions (e.g. "domarilabs.tech" or "usps-redelivery-tracking-secure.com")
  const bareMatches =
    text.match(
      /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|tech|io|ai|app|dev|co|info|biz|xyz|online|site|store|shop|club|top|vip|link|click|work|pro|cloud|agency|finance|capital|money|bank|edu|gov|rw|ke|ug|tz|ng|za|uk|ca|de|fr|in|au)\b/gi
    ) || [];

  for (const raw of bareMatches) {
    const d = toRegistrableDomain(raw);
    if (!FREE_EMAIL_DOMAINS.has(d)) {
      found.add(d);
    }
  }

  return Array.from(found).slice(0, maxDomains);
}

function formatAgeHuman(created: Date, now: Date): { ageText: string; ageDays: number } {
  const diffMs = Math.max(0, now.getTime() - created.getTime());
  const ageDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let years = now.getUTCFullYear() - created.getUTCFullYear();
  let months = now.getUTCMonth() - created.getUTCMonth();
  let days = now.getUTCDate() - created.getUTCDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    days += prevMonthEnd.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  years = Math.max(0, years);
  months = Math.max(0, months);
  days = Math.max(0, days);

  const yLabel = `${years} ${years === 1 ? "Year" : "Years"}`;
  const mLabel = `${months} ${months === 1 ? "Month" : "Months"}`;
  const dLabel = `${days} ${days === 1 ? "Day" : "Days"}`;
  return {
    ageText: `${yLabel} ${mLabel} ${dLabel}`,
    ageDays,
  };
}

function extractRegistrar(rdap: Record<string, unknown>): string | null {
  const entities = Array.isArray(rdap.entities) ? rdap.entities : [];
  for (const ent of entities) {
    if (!ent || typeof ent !== "object") continue;
    const e = ent as { roles?: string[]; vcardArray?: unknown[] };
    if (Array.isArray(e.roles) && e.roles.includes("registrar") && Array.isArray(e.vcardArray)) {
      const props = Array.isArray(e.vcardArray[1]) ? e.vcardArray[1] : [];
      for (const prop of props) {
        if (Array.isArray(prop) && prop[0] === "fn" && typeof prop[3] === "string") {
          return prop[3].trim();
        }
      }
    }
  }
  return null;
}

export async function lookupDomainAge(domain: string): Promise<DomainAgeInfo> {
  const cleanDomain = toRegistrableDomain(domain);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(cleanDomain)}`, {
      headers: {
        Accept: "application/rdap+json, application/json",
        "User-Agent": "FraudShield/1.0 (+https://fraudshield.app)",
      },
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
    });

    if (res.status === 404) {
      let hasDns = false;
      try {
        await dns.resolve(cleanDomain);
        hasDns = true;
      } catch {
        hasDns = false;
      }

      return {
        domain: cleanDomain,
        createdAt: null,
        updatedAt: null,
        expiresAt: null,
        ageText: hasDns ? "Registry age unavailable" : "Not registered / No DNS",
        ageDays: null,
        registrar: null,
        riskSignal: hasDns ? "unknown" : "unregistered",
        summary: hasDns
          ? `${cleanDomain} resolves via DNS, but its registry RDAP record was not publicly listed.`
          : `${cleanDomain} does not appear registered in RDAP or active in DNS — possible spoofed or dead scam link.`,
      };
    }

    if (!res.ok) {
      throw new Error(`RDAP HTTP ${res.status}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const events = Array.isArray(data.events)
      ? (data.events as Array<{ eventAction?: string; eventDate?: string }>)
      : [];

    const findEvent = (actions: string[]): string | null => {
      for (const action of actions) {
        const match = events.find(
          (ev) => ev.eventAction?.toLowerCase() === action.toLowerCase() && ev.eventDate
        );
        if (match?.eventDate) return match.eventDate;
      }
      return null;
    };

    const createdAt = findEvent(["registration", "registered", "created"]);
    const updatedAt = findEvent(["last changed", "last update", "updated"]);
    const expiresAt = findEvent(["expiration", "soft expiration"]);
    const registrar = extractRegistrar(data);

    let ageText = "Unknown";
    let ageDays: number | null = null;
    let riskSignal: DomainAgeInfo["riskSignal"] = "unknown";
    let summary = `${cleanDomain} RDAP record retrieved.`;

    if (createdAt) {
      const createdDate = new Date(createdAt);
      if (!Number.isNaN(createdDate.getTime())) {
        const computed = formatAgeHuman(createdDate, new Date());
        ageText = computed.ageText;
        ageDays = computed.ageDays;

        if (ageDays < 90) {
          riskSignal = "very_new";
          summary = `${cleanDomain} was registered recently (${ageText} old, created ${createdAt.slice(0, 10)}). Newly created domains are frequently used in phishing and advance-fee scams — verify carefully.`;
        } else if (ageDays < 365) {
          riskSignal = "young";
          summary = `${cleanDomain} is under 1 year old (${ageText}, created ${createdAt.slice(0, 10)}). Confirm the business independently before paying or sharing data.`;
        } else {
          riskSignal = "established";
          summary = `${cleanDomain} is an established domain (${ageText} old, created ${createdAt.slice(0, 10)}).`;
        }
      }
    }

    return {
      domain: cleanDomain,
      createdAt,
      updatedAt,
      expiresAt,
      ageText,
      ageDays,
      registrar,
      riskSignal,
      summary,
    };
  } catch {
    return {
      domain: cleanDomain,
      createdAt: null,
      updatedAt: null,
      expiresAt: null,
      ageText: "Lookup unavailable",
      ageDays: null,
      registrar: null,
      riskSignal: "unknown",
      summary: `Could not retrieve public RDAP age data for ${cleanDomain} within timeout.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function inspectDomainsInText(text: string, maxDomains = 3): Promise<DomainAgeInfo[]> {
  const domains = extractDomainsFromText(text, maxDomains);
  if (domains.length === 0) return [];
  return Promise.all(domains.map((d) => lookupDomainAge(d)));
}
