import { NextRequest, NextResponse } from "next/server";
import { evaluateShieldPayload } from "@/lib/shield-engine";
import {
  createApiAuditLog,
  listScamReports,
  verifyAndConsumeApiKey,
} from "@/lib/storage";
import { getCurrentUser } from "@/lib/auth";

export const maxDuration = 30;

export async function GET() {
  return NextResponse.json({
    service: "FraudShield Trust & AI Safety Gateway",
    version: "1.0.0",
    endpoint: "POST /api/v1/shield",
    auth: "Header: Authorization: Bearer <fs_live_key> or x-api-key: <fs_live_key>",
    capabilities: [
      "Real-time Mobile Money & Authorized Push Payment (APP) Scam Defense (EN / RW / FR / SW)",
      "AI Safety Prompt Injection & Agent Hijack Guardrail",
      "Privacy-by-Design PII Redaction (Phones, Cards, National IDs, Wallets, PIN/OTP)",
      "Live ICANN RDAP Domain Age Verification",
      "Explainable AI (XAI) Reason Codes & Immutable Compliance Audit IDs",
    ],
  });
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const bearerKey = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const apiKeyHeader = (req.headers.get("x-api-key") || bearerKey).trim();

    const body = (await req.json().catch(() => ({}))) as {
      text?: string;
      channel?: string;
      check_domains?: boolean;
      sandbox?: boolean;
    };

    const text = (body.text || "").trim();
    if (text.length < 4 || text.length > 10000) {
      return NextResponse.json(
        {
          success: false,
          error: "Provide `text` between 4 and 10,000 characters.",
        },
        { status: 400 }
      );
    }

    let apiKeyId: string | null = null;
    let userEmail: string | null = null;
    let organization = "Interactive Sandbox";
    let quotaRemaining: number | null = null;

    if (apiKeyHeader) {
      const verified = await verifyAndConsumeApiKey(apiKeyHeader);
      if (!verified.ok) {
        return NextResponse.json(
          { success: false, error: verified.error },
          { status: verified.status }
        );
      }
      apiKeyId = verified.key.id;
      userEmail = verified.key.userEmail;
      organization = verified.key.organization;
      quotaRemaining = Math.max(0, verified.key.monthlyQuota - verified.key.callsUsed);
    } else if (body.sandbox === true) {
      const sessionUser = await getCurrentUser(req);
      if (sessionUser) {
        userEmail = sessionUser.email;
        organization = `${sessionUser.name} (Sandbox)`;
      }
    } else {
      return NextResponse.json(
        {
          success: false,
          error:
            "Missing API key. Pass `x-api-key: fs_live_...` or `Authorization: Bearer fs_live_...` (generate a free key at /developers).",
        },
        { status: 401 }
      );
    }

    const communityReports = await listScamReports({ take: 120 }).catch(() => []);
    const evaluation = await evaluateShieldPayload({
      text,
      channel: body.channel || "api",
      checkDomains: body.check_domains !== false,
      communityReports,
    });

    const auditId = await createApiAuditLog({
      apiKeyId,
      userEmail,
      organization,
      channel: body.channel || (apiKeyId ? "b2b_api" : "sandbox"),
      decision: evaluation.decision,
      riskScore: evaluation.risk_score,
      reasonCodes: evaluation.reason_codes,
      piiTypes: evaluation.pii_redaction.redacted_types,
      redactedPreview: evaluation.pii_redaction.safe_preview,
      latencyMs: evaluation.latency_ms,
    });

    return NextResponse.json({
      success: true,
      data: {
        ...evaluation,
        compliance: {
          audit_id: auditId,
          explainable_xai: true,
          pii_masked_before_storage: true,
          frameworks: [
            "EU AI Act Art. 50 / XAI",
            "Rwanda Data Protection Law No. 058/2021",
            "APP & Mobile Money Fraud Controls",
          ],
        },
        billing: apiKeyId
          ? {
              organization,
              quota_remaining: quotaRemaining,
            }
          : {
              mode: "sandbox",
            },
      },
    });
  } catch (error) {
    console.error("Shield API v1 error:", error);
    return NextResponse.json(
      { success: false, error: "Shield API evaluation failed." },
      { status: 500 }
    );
  }
}
