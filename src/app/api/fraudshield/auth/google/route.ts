import { NextRequest, NextResponse } from "next/server";
import { verifyGoogleAdmin } from "@/lib/google-auth";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { credential } = await req.json().catch(() => ({}));
  const email = await verifyGoogleAdmin(credential);
  if (!email) {
    return NextResponse.json(
      { success: false, error: "This account is not listed as a FraudShield administrator." },
      { status: 403 }
    );
  }
  const sessionUser = {
    id: `admin:${email}`,
    email,
    name: email.split("@")[0],
    role: "admin" as const,
    provider: "google" as const,
  };
  const token = createSessionToken(sessionUser);
  const res = NextResponse.json({ success: true, email, user: sessionUser });
  res.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
  return res;
}
