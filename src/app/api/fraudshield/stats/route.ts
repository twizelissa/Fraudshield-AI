import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const [totalScans, totalReports, imageScans, reports, user] = await Promise.all([
      prisma.scamCheck.count(),
      prisma.scamReport.count(),
      prisma.scamCheck.count({ where: { hasImage: true } }),
      prisma.scamReport.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          reportedMessage: true,
          category: true,
          country: true,
          upvotes: true,
          createdAt: true,
        },
      }),
      getCurrentUser(req),
    ]);

    const distinctCategories = await prisma.scamReport.findMany({
      distinct: ["category"],
      select: { category: true },
    });

    let recentScans = undefined;
    if (user?.role === "admin") {
      recentScans = await prisma.scamCheck.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        select: {
          id: true,
          inputText: true,
          riskScore: true,
          riskLevel: true,
          scamCategory: true,
          hasImage: true,
          confidenceLevel: true,
          createdAt: true,
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        totalScans,
        totalReports,
        imageScans,
        categoriesCount: distinctCategories.filter((c) => c.category).length,
        recentReports: reports,
        recentScans,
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
