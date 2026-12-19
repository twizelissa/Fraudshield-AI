import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  isAdminEmail,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: "Enter both your email and password." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { success: false, error: "Incorrect email or password." },
        { status: 401 }
      );
    }

    const role = isAdminEmail(user.email) || user.role === "admin" ? "admin" : "user";
    const sessionUser = {
      id: user.id,
      email: user.email,
      name: user.fullName,
      role: role as "user" | "admin",
      provider: "email" as const,
    };

    const token = createSessionToken(sessionUser);
    const res = NextResponse.json({ success: true, user: sessionUser });
    res.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
