import crypto from "crypto";
import { NextRequest } from "next/server";
import { USER_COOKIE, verifyGoogleToken } from "@/lib/google-auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const SESSION_COOKIE = "fs_session";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  provider: "email" | "google" | "supabase";
  avatarUrl?: string | null;
}

interface SessionPayload extends SessionUser {
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.GEMINI_API_KEY ||
    "domari-fraudshield-local-session-secret-v1"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function isAdminEmail(email: string): boolean {
  const allowed = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return Boolean(
    url &&
      key &&
      !url.includes("your-project.supabase.co") &&
      !key.includes("your-anon-key")
  );
}

export function createSessionToken(user: SessionUser, ttlSeconds = 60 * 60 * 24 * 7): string {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.email) return null;
    return {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      role: isAdminEmail(payload.email) ? "admin" : payload.role,
      provider: payload.provider,
      avatarUrl: payload.avatarUrl ?? null,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(req: NextRequest): Promise<SessionUser | null> {
  const sessionToken = req.cookies.get(SESSION_COOKIE)?.value;
  const sessionUser = verifySessionToken(sessionToken);
  if (sessionUser) return sessionUser;

  const googleToken = req.cookies.get(USER_COOKIE)?.value;
  if (googleToken) {
    const gUser = await verifyGoogleToken(googleToken);
    if (gUser) {
      return {
        id: `google:${gUser.email}`,
        email: gUser.email,
        name: gUser.name || gUser.email.split("@")[0],
        role: isAdminEmail(gUser.email) ? "admin" : "user",
        provider: "google",
        avatarUrl: gUser.picture ?? null,
      };
    }
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data } = await supabase.auth.getUser();
      if (data.user?.email) {
        return {
          id: data.user.id,
          email: data.user.email.toLowerCase(),
          name:
            (data.user.user_metadata?.full_name as string | undefined) ||
            data.user.email.split("@")[0],
          role: isAdminEmail(data.user.email) ? "admin" : "user",
          provider: "supabase",
          avatarUrl: (data.user.user_metadata?.avatar_url as string | undefined) || (data.user.user_metadata?.picture as string | undefined) || null,
        };
      }
    } catch {
      // Ignore Supabase errors when unconfigured
    }
  }

  return null;
}

export function getSessionCookieOptions(maxAge = 60 * 60 * 24 * 7) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}
