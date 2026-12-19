import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  hashPassword,
  isAdminEmail,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (fullName.length < 2) {
      return NextResponse.json(
        { success: false, field: "fullName", error: "Enter your full name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, field: "email", error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, field: "password", error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { success: false, field: "email", error: "An account with this email already exists. Try logging in instead." },
        { status: 409 }
      );
    }

    const role = isAdminEmail(email) ? "admin" : "user";
    const created = await prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash: hashPassword(password),
        provider: "email",
        role,
      },
    });

    const sessionUser = {
      id: created.id,
      email: created.email,
      name: created.fullName,
      role: role as "user" | "admin",
      provider: "email" as const,
    };

    const token = createSessionToken(sessionUser);
    const res = NextResponse.json({ success: true, user: sessionUser }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
    return res;
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { success: false, error: "Could not create your account. Please try again." },
      { status: 500 }
    );
  }
}
