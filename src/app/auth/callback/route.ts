import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  SESSION_COOKIE,
  createSessionToken,
  getSessionCookieOptions,
  isAdminEmail,
} from "@/lib/auth";
import { upsertOAuthUser } from "@/lib/storage";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/check";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/check";

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email) {
      const email = data.user.email.toLowerCase();
      const name =
        (data.user.user_metadata?.full_name as string | undefined) ||
        email.split("@")[0];
      const avatarUrl =
        (data.user.user_metadata?.avatar_url as string | undefined) ||
        (data.user.user_metadata?.picture as string | undefined) ||
        null;
      const role = isAdminEmail(email) ? "admin" : "user";

      const dbUser = await upsertOAuthUser({
        email,
        fullName: name,
        provider: "google",
        role,
        avatarUrl,
      });

      const token = createSessionToken({
        id: dbUser.id,
        email: dbUser.email,
        name: dbUser.fullName,
        role: role as "user" | "admin",
        provider: "google",
        avatarUrl: dbUser.avatarUrl ?? avatarUrl,
      });

      const res = NextResponse.redirect(`${origin}${next}`);
      res.cookies.set(SESSION_COOKIE, token, getSessionCookieOptions());
      return res;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
