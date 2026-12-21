import dns from "node:dns/promises";
import { NextRequest, NextResponse } from "next/server";
import { lookupDomainAge } from "@/lib/domain-age";
import { getCurrentUser } from "@/lib/auth";
import { createScamCheck } from "@/lib/storage";

export const maxDuration = 30;

const CCTLD_COUNTRY: Record<string, string> = {
  rw: "Rwanda",
  ke: "Kenya",
  ug: "Uganda",
  tz: "Tanzania",
  bi: "Burundi",
  cd: "DR Congo",
  ng: "Nigeria",
  gh: "Ghana",
  za: "South Africa",
  et: "Ethiopia",
  eg: "Egypt",
  ma: "Morocco",
  uk: "United Kingdom",
  fr: "France",
  de: "Germany",
  nl: "Netherlands",
  be: "Belgium",
  ch: "Switzerland",
  ca: "Canada",
  au: "Australia",
  in: "India",
  jp: "Japan",
  br: "Brazil",
  cn: "China",
  ae: "United Arab Emirates",
  sg: "Singapore",
};

const CONTENT_COUNTRY_PATTERNS: Array<{ country: string; regex: RegExp; reason: string }> = [
  { country: "Rwanda", regex: /\b(rwanda|kigali|kinyarwanda)\b|\+250[\s.-]?7\d{2}/i, reason: "Rwanda / Kigali / +250 cues on page" },
  { country: "Kenya", regex: /\b(kenya|nairobi|mombasa)\b|\+254[\s.-]?7\d{2}/i, reason: "Kenya / Nairobi / +254 cues on page" },
  { country: "Uganda", regex: /\b(uganda|kampala)\b|\+256[\s.-]?7\d{2}/i, reason: "Uganda / Kampala / +256 cues on page" },
  { country: "Tanzania", regex: /\b(tanzania|dar es salaam)\b|\+255[\s.-]?[67]\d{2}/i, reason: "Tanzania / +255 cues on page" },
  { country: "Nigeria", regex: /\b(nigeria|lagos|abuja)\b|\+234[\s.-]?[789]\d{2}/i, reason: "Nigeria / Lagos / +234 cues on page" },
  { country: "South Africa", regex: /\b(south africa|johannesburg|cape town)\b|\+27[\s.-]?\d{2}/i, reason: "South Africa / +27 cues on page" },
  { country: "Ghana", regex: /\b(ghana|accra)\b|\+233[\s.-]?\d{2}/i, reason: "Ghana / Accra / +233 cues on page" },
  { country: "United Kingdom", regex: /\b(london,\s*uk|united kingdom)\b|\+44[\s.-]?\d{3}/i, reason: "United Kingdom / +44 cues on page" },
];

const CDN_PROVIDERS = [
  "cloudflare",
  "vercel",
  "fastly",
  "akamai",
  "cloudfront",
  "netlify",
  "incapsula",
  "imperva",
  "sucuri",
  "bunny",
  "ddos-guard",
];

function normalizeInputUrl(raw: string): { host: string; targetUrl: string } | null {
  const trimmed = raw.trim().replace(/^@/, "");
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    if (!host || !host.includes(".") || /\s/.test(host)) return null;
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.)/.test(host)
    ) {
      return null;
    }
    return { host, targetUrl: u.toString() };
  } catch {
    return null;
  }
}

async function probeWebsite(host: string) {
  const tryFetch = async (url: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        cache: "no-store",
        headers: {
          "User-Agent": "FraudShield-WebsiteCheck/1.0",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
        signal: controller.signal,
      });
      const contentType = res.headers.get("content-type") || "";
      let pageTitle: string | null = null;
      let htmlSample = "";
      if (contentType.includes("text/html")) {
        htmlSample = (await res.text()).slice(0, 60000);
        const titleMatch = htmlSample.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch?.[1]) {
          pageTitle = titleMatch[1]
            .replace(/&amp;/g, "&")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 140);
        }
      }
      const finalHost = new URL(res.url).hostname.toLowerCase().replace(/^www\./, "");
      return {
        reachable: true,
        usesHttps: res.url.startsWith("https://"),
        statusCode: res.status,
        finalUrl: res.url,
        redirectedToDifferentDomain:
          finalHost !== host && !finalHost.endsWith(`.${host}`) && !host.endsWith(`.${finalHost}`),
        pageTitle,
        htmlSample,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await tryFetch(`https://${host}`);
  } catch {
    try {
      return await tryFetch(`http://${host}`);
    } catch {
      return {
        reachable: false,
        usesHttps: false,
        statusCode: null as number | null,
        finalUrl: null as string | null,
        redirectedToDifferentDomain: false,
        pageTitle: null as string | null,
        htmlSample: "",
      };
    }
  }
}

async function probeDns(host: string) {
  const [aRes, mxRes, nsRes] = await Promise.allSettled([
    dns.resolve4(host),
    dns.resolveMx(host),
    dns.resolveNs(host),
  ]);

  return {
    ipAddresses: aRes.status === "fulfilled" ? aRes.value.slice(0, 4) : [],
    mxRecords:
      mxRes.status === "fulfilled"
        ? mxRes.value
            .sort((a, b) => a.priority - b.priority)
            .map((m) => m.exchange)
            .slice(0, 3)
        : [],
    nameservers: nsRes.status === "fulfilled" ? nsRes.value.slice(0, 4) : [],
  };
}

async function probeIpGeolocation(
  ip: string | undefined,
  host: string,
  nameservers: string[],
  htmlSample: string
) {
  let serverCountry: string | null = null;
  let serverCountryCode: string | null = null;
  let serverCity: string | null = null;
  let serverRegion: string | null = null;
  let hostingOrg: string | null = null;
  let isp: string | null = null;
  let asn: number | null = null;

  if (ip) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
        cache: "no-store",
        headers: { "User-Agent": "FraudShield/1.0" },
        signal: controller.signal,
      });
      if (res.ok) {
        const j = (await res.json()) as {
          success?: boolean;
          country?: string;
          country_code?: string;
          city?: string;
          region?: string;
          connection?: { org?: string; isp?: string; asn?: number };
        };
        if (j.success !== false) {
          serverCountry = j.country || null;
          serverCountryCode = j.country_code || null;
          serverCity = j.city || null;
          serverRegion = j.region || null;
          hostingOrg = j.connection?.org || null;
          isp = j.connection?.isp || null;
          asn = typeof j.connection?.asn === "number" ? j.connection.asn : null;
        }
      }
    } catch {
      // Non-blocking geolocation lookup
    } finally {
      clearTimeout(timer);
    }
  }

  const combinedInfra = `${hostingOrg || ""} ${isp || ""} ${nameservers.join(" ")}`.toLowerCase();
  const isCdnProxy = CDN_PROVIDERS.some((p) => combinedInfra.includes(p));

  // Infer likely operating country from ccTLD first, then live HTML signals, then non-CDN server country
  let likelyCountry: string | null = null;
  let likelyCountrySource: string | null = null;

  const tld = host.split(".").pop()?.toLowerCase() || "";
  if (CCTLD_COUNTRY[tld]) {
    likelyCountry = CCTLD_COUNTRY[tld];
    likelyCountrySource = `Country-code domain (.${tld})`;
  } else if (htmlSample) {
    for (const pat of CONTENT_COUNTRY_PATTERNS) {
      if (pat.regex.test(htmlSample)) {
        likelyCountry = pat.country;
        likelyCountrySource = pat.reason;
        break;
      }
    }
  }

  if (!likelyCountry && serverCountry && !isCdnProxy) {
    likelyCountry = serverCountry;
    likelyCountrySource = "Direct server IP geolocation";
  }

  const note = isCdnProxy
    ? `IP ${ip || ""} belongs to ${hostingOrg || isp || "a CDN/cloud edge"} (${serverCountry || "global anycast"}), which proxies traffic and hides the origin server's physical country.`
    : serverCountry
      ? `Server IP ${ip || ""} resolves directly to ${serverCity ? `${serverCity}, ` : ""}${serverCountry} (${hostingOrg || isp || "hosting provider"}).`
      : "Server geolocation could not be resolved from IP records.";

  return {
    serverIp: ip || null,
    serverCountry,
    serverCountryCode,
    serverCity,
    serverRegion,
    hostingOrg,
    isp,
    asn,
    isCdnProxy,
    likelyCountry,
    likelyCountrySource,
    note,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { url?: string };
    const parsed = normalizeInputUrl(body.url || "");

    if (!parsed) {
      return NextResponse.json(
        {
          success: false,
          error: "Enter a valid public website URL or domain (for example: domarilabs.tech).",
        },
        { status: 400 }
      );
    }

    const currentUser = await getCurrentUser(req);
    const { host } = parsed;

    const [domainInfo, httpProbe, dnsInfo] = await Promise.all([
      lookupDomainAge(host),
      probeWebsite(host),
      probeDns(host),
    ]);

    const locationInfo = await probeIpGeolocation(
      dnsInfo.ipAddresses[0],
      host,
      dnsInfo.nameservers,
      httpProbe.htmlSample
    );

    const httpInfo = {
      reachable: httpProbe.reachable,
      usesHttps: httpProbe.usesHttps,
      statusCode: httpProbe.statusCode,
      finalUrl: httpProbe.finalUrl,
      redirectedToDifferentDomain: httpProbe.redirectedToDifferentDomain,
      pageTitle: httpProbe.pageTitle,
    };

    let riskScore = 15;
    const signals: string[] = [];
    const recommendations: string[] = [];

    if (domainInfo.riskSignal === "unregistered") {
      riskScore += 55;
      signals.push(`${domainInfo.domain} is not registered in RDAP or active in DNS.`);
      recommendations.push("Do not enter passwords or send money to an unregistered or non-existent domain.");
    } else if (domainInfo.riskSignal === "very_new") {
      riskScore += 32;
      signals.push(
        `Domain is newly registered (${domainInfo.ageText} old, created ${domainInfo.createdAt?.slice(0, 10)}).`
      );
      recommendations.push(
        "New domains under 90 days old are commonly used in phishing and fake stores — verify the company independently before paying."
      );
    } else if (domainInfo.riskSignal === "young") {
      riskScore += 15;
      signals.push(
        `Domain is under 1 year old (${domainInfo.ageText}, created ${domainInfo.createdAt?.slice(0, 10)}).`
      );
      recommendations.push("Confirm official contact details and independent reviews before sharing personal data.");
    } else if (domainInfo.riskSignal === "established") {
      riskScore = Math.max(8, riskScore - 5);
      signals.push(
        `Established domain registered ${domainInfo.ageText} ago (${domainInfo.createdAt?.slice(0, 10)}).`
      );
    }

    if (locationInfo.likelyCountry) {
      signals.push(
        `Likely operating country: ${locationInfo.likelyCountry} (${locationInfo.likelyCountrySource}).`
      );
    }
    if (locationInfo.serverCountry) {
      signals.push(
        `Server IP hosted in ${locationInfo.serverCity ? `${locationInfo.serverCity}, ` : ""}${locationInfo.serverCountry} via ${locationInfo.hostingOrg || locationInfo.isp || "hosting provider"}${locationInfo.isCdnProxy ? " (CDN proxy)" : ""}.`
      );
    }

    if (!httpInfo.reachable) {
      riskScore += 18;
      signals.push("Website did not respond over HTTPS or HTTP.");
    } else if (!httpInfo.usesHttps) {
      riskScore += 22;
      signals.push("Website does not enforce HTTPS encryption.");
      recommendations.push("Never submit login credentials or payment cards on an unencrypted HTTP website.");
    }

    if (httpInfo.redirectedToDifferentDomain) {
      riskScore += 20;
      signals.push(`Redirects away from ${host} to ${httpInfo.finalUrl}.`);
      recommendations.push("Check the final address bar carefully before trusting redirected pages.");
    }

    if (/(login|verify|secure|update|account|redelivery|support|claim|bonus|wallet).*-/i.test(host)) {
      riskScore += 22;
      signals.push("Domain name uses hyphenated urgency or account-verification keywords common in phishing.");
    }

    if (recommendations.length === 0) {
      recommendations.push(
        "Even on established HTTPS domains, verify payment requests or job offers through the organization's official channels."
      );
    }

    riskScore = Math.max(5, Math.min(95, riskScore));
    const riskLevel: "Low Risk" | "Medium Risk" | "High Risk" =
      riskScore <= 30 ? "Low Risk" : riskScore <= 65 ? "Medium Risk" : "High Risk";

    const summary =
      domainInfo.riskSignal === "established" && httpInfo.usesHttps && !httpInfo.redirectedToDifferentDomain
        ? `${domainInfo.domain} is an established domain (${domainInfo.ageText} old) serving over HTTPS${locationInfo.likelyCountry ? ` with operating cues in ${locationInfo.likelyCountry}` : ""}.`
        : domainInfo.riskSignal === "very_new"
          ? `${domainInfo.domain} was created recently (${domainInfo.ageText} old on ${domainInfo.createdAt?.slice(0, 10)}). Verify who operates this website before trusting offers or payments.`
          : domainInfo.summary;

    let checkId = `web_${Date.now().toString(36)}`;
    try {
      checkId = await createScamCheck({
        inputText: `Website check: ${domainInfo.domain}`,
        selectedType: "website",
        riskScore,
        riskLevel,
        scamCategory: riskLevel === "High Risk" ? "Phishing" : "General suspicious message",
        summary,
        warningSigns: signals,
        recommendedActions: recommendations,
        confidenceLevel: domainInfo.createdAt ? "High" : "Medium",
        sources: [`https://rdap.org/domain/${domainInfo.domain}`],
        disclaimer:
          "Domain age and IP geolocation are verification signals. CDN providers like Cloudflare or Vercel mask origin server IPs.",
        hasImage: false,
        userEmail: currentUser?.email ?? null,
        domainChecks: [domainInfo],
      });
    } catch (dbErr) {
      console.warn("Non-blocking website check log error:", dbErr);
    }

    return NextResponse.json({
      success: true,
      data: {
        id: checkId,
        domainInfo,
        httpInfo,
        dnsInfo,
        locationInfo,
        riskScore,
        riskLevel,
        summary,
        signals,
        recommendations,
      },
    });
  } catch (error) {
    console.error("Website check error:", error);
    return NextResponse.json(
      { success: false, error: "Could not complete website check. Try again." },
      { status: 500 }
    );
  }
}
