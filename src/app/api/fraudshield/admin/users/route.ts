import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listAdminAccountsWithStats } from "@/lib/storage";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Administrator access required." },
        { status: 403 }
      );
    }

    const data = await listAdminAccountsWithStats();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("Failed to fetch admin user stats:", error);
    return NextResponse.json(
      { success: false, error: "Could not load account activity." },
      { status: 500 }
    );
  }
}
