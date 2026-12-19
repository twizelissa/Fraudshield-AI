import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { USER_COOKIE, verifyGoogleToken } from "@/lib/google-auth";
import {
  SESSION_COOKIE,
  createSessionToken,
  getCurrentUser,
  getSessionCookieOptions,
  isAdminEmail,
  isSupabaseConfigured,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  return NextResponse.json({
    user,
    providers: {
      googleOneTap: Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID),
      supabase: isSupabaseConfigured(),
    },
  });
}

export async function POST(req: NextRequest) {
  const { credential } = await req.json().catch(() => ({}));
  const gUser = await verifyGoogleToken(credential);
  if (!gUser) {
    return NextResponse.json({ success: false, error: "Google sign-in failed." }, { status: 401 });
  }

  const role = isAdminEmail(gUser.email) ? "admin" : "user";
  const dbUser = await prisma.user.upsert({
    where: { email: gUser.email },
    update: {
      fullName: gUser.name || gUser.email.split("@")[0],
      role,
    },
    create: {
      email: gUser.email,
      fullName: gUser.name || gUser.email.split("@")[0],
      provider: "google",
      role,
    },
  });

  const sessionUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.fullName,
    role: role as "user" | "admin",
    provider: "google" as const,
  };

  const token = createSessionToken(sessionUser);
  const res = NextResponse.json({ success: true, user: sessionUser });
  res.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
  res.cookies.set(USER_COOKIE, credential, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.max(60, gUser.exp - Math.floor(Date.now() / 1000)),
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE);
  res.cookies.delete(USER_COOKIE);
  return res;
}
