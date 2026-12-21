import { NextRequest, NextResponse } from "next/server";
import { verifyGoogleToken } from "@/lib/google-auth";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  isAdminEmail,
} from "@/lib/auth";
import { upsertOAuthUser } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const { credential } = await req.json().catch(() => ({}));
  const gUser = await verifyGoogleToken(credential);
  if (!gUser || !isAdminEmail(gUser.email)) {
    return NextResponse.json(
      { success: false, error: "This account is not listed as a FraudShield administrator." },
      { status: 403 }
    );
  }
  const dbUser = await upsertOAuthUser({
    email: gUser.email,
    fullName: gUser.name || gUser.email.split("@")[0],
    provider: "google",
    role: "admin",
    avatarUrl: gUser.picture ?? null,
  });
  const sessionUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.fullName,
    role: "admin" as const,
    provider: "google" as const,
    avatarUrl: dbUser.avatarUrl ?? gUser.picture ?? null,
  };
  const token = createSessionToken(sessionUser);
  const res = NextResponse.json({ success: true, email: dbUser.email, user: sessionUser });
  res.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
  return res;
}
