import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyGoogleAdmin } from "@/lib/google-auth";
import { getCurrentUser } from "@/lib/auth";

const redactEmail = (email: string | null) => {
  if (!email) return null;
  const parts = email.split("@");
  if (parts.length !== 2) return "Redacted";
  const [username, domain] = parts;
  if (username.length <= 2) {
    return `${username}***@${domain}`;
  }
  return `${username.slice(0, 2)}***@${domain}`;
};

async function isAuthorizedAdmin(req: NextRequest): Promise<boolean> {
  const sessionUser = await getCurrentUser(req);
  if (sessionUser?.role === "admin") return true;

  const { searchParams } = new URL(req.url);
  const clientKey = searchParams.get("admin_key") || req.headers.get("x-admin-key") || "";
  if (clientKey.length > 100 && (await verifyGoogleAdmin(clientKey)) !== null) {
    return true;
  }
  return false;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const category = (searchParams.get("category") || "").trim();
  const limitParam = searchParams.get("limit") || "100";
  const limit = Math.min(200, Math.max(1, parseInt(limitParam, 10) || 100));

  const isAuthorized = await isAuthorizedAdmin(req);

  try {
    const reports = await prisma.scamReport.findMany({
      where: category ? { category: { equals: category } } : undefined,
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    const filtered = q
      ? reports.filter((r) => {
          const haystack = [
            r.reportedMessage,
            r.category || "",
            r.country || "",
            isAuthorized ? r.userEmail || "" : "",
          ]
            .join(" ")
            .toLowerCase();
          return haystack.includes(q);
        })
      : reports;

    const sliced = filtered.slice(0, limit).map((report) => {
      if (isAuthorized) return report;
      return {
        ...report,
        userEmail: report.userEmail ? redactEmail(report.userEmail) : null,
      };
    });

    return NextResponse.json({
      success: true,
      count: sliced.length,
      data: sliced,
    });
  } catch (error) {
    console.error("Complaints GET error:", error);
    return NextResponse.json(
      { success: false, error: "Could not load threat reports." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authorized = await isAuthorizedAdmin(req);
    if (!authorized) {
      return NextResponse.json(
        { success: false, error: "Administrator access required." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Report ID is required." },
        { status: 400 }
      );
    }

    await prisma.scamReport.delete({ where: { id } });
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Complaints DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "Could not remove report." },
      { status: 500 }
    );
  }
}
