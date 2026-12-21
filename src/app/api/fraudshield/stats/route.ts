import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  countImageScamChecks,
  countScamChecks,
  countScamReports,
  getStorageStatus,
  listRecentScamChecks,
  listScamReports,
} from "@/lib/storage";

export async function GET(req: NextRequest) {
  try {
    const [totalScans, totalReports, imageScans, reports, user] = await Promise.all([
      countScamChecks(),
      countScamReports(),
      countImageScamChecks(),
      listScamReports({ take: 6 }),
      getCurrentUser(req),
    ]);

    const categoriesCount = new Set(reports.map((r) => r.category).filter(Boolean)).size;
    const recentScans = user?.role === "admin" ? await listRecentScamChecks(40) : undefined;

    return NextResponse.json({
      success: true,
      data: {
        totalScans,
        totalReports,
        imageScans,
        categoriesCount,
        recentReports: reports,
        recentScans,
        storage: getStorageStatus(),
      },
    });
  } catch (error) {
    console.error("Stats GET error:", error);
    return NextResponse.json(
      { success: false, error: "Could not load platform telemetry." },
      { status: 500 }
    );
  }
}
