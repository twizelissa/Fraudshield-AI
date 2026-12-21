import dns from "node:dns/promises";
import { NextRequest, NextResponse } from "next/server";
import { lookupDomainAge } from "@/lib/domain-age";
import { getCurrentUser } from "@/lib/auth";
import { createScamCheck } from "@/lib/storage";

export const maxDuration = 30;

function normalizeInputUrl(raw: string): { host: string; targetUrl: string } | null {
  const trimmed = raw.trim().replace(/^@/, "");
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(candidate);
    const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    if (!host || !host.includes(".") || /\s/.test(host)) return null;
    // Block localhost / private IP probes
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
      if (contentType.includes("text/html")) {
        const html = (await res.text()).slice(0, 16000);
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        if (titleMatch?.[1]) {
          pageTitle = titleMatch[1].replace(/\s+/g, " ").trim().slice(0, 140);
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

    const [domainInfo, httpInfo, dnsInfo] = await Promise.all([
      lookupDomainAge(host),
      probeWebsite(host),
      probeDns(host),
    ]);

    // Compute clear Website Risk Score (0-100) + human-readable findings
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
        ? `${domainInfo.domain} is an established domain (${domainInfo.ageText} old) serving over HTTPS with no obvious domain-age red flags.`
        : domainInfo.riskSignal === "very_new"
          ? `${domainInfo.domain} was created recently (${domainInfo.ageText} old on ${domainInfo.createdAt?.slice(0, 10)}). Verify who operates this website before trusting offers or payments.`
          : domainInfo.summary;

    // Persist website check to Supabase (counts toward admin scan tries & user history!)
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
          "Domain age is one verification signal. A new website is not automatically a scam, and an old domain can still be compromised.",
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
