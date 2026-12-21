import { NextRequest, NextResponse } from "next/server";
import { USER_COOKIE, verifyGoogleToken } from "@/lib/google-auth";
import {
  SESSION_COOKIE,
  createSessionToken,
  getCurrentUser,
  getSessionCookieOptions,
  isAdminEmail,
  isSupabaseConfigured,
} from "@/lib/auth";
import { upsertOAuthUser } from "@/lib/storage";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
  const dbUser = await upsertOAuthUser({
    email: gUser.email,
    fullName: gUser.name || gUser.email.split("@")[0],
    provider: "google",
    role,
    avatarUrl: gUser.picture ?? null,
  });

  const sessionUser = {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.fullName,
    role: role as "user" | "admin",
    provider: "google" as const,
    avatarUrl: dbUser.avatarUrl ?? gUser.picture ?? null,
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
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore if no Supabase session exists
    }
  }
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE);
  res.cookies.delete(USER_COOKIE);
  return res;
}
