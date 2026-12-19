import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { ReportRequest } from "@/types/fraudshield";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Sign in to submit a scam report." },
        { status: 401 }
      );
    }

    const body: ReportRequest = await req.json();
    const { reportedMessage, category, country } = body;

    if (!reportedMessage || reportedMessage.trim().length < 10) {
      return NextResponse.json(
        { success: false, error: "Enter at least 10 characters describing or quoting the suspicious message." },
        { status: 400 }
      );
    }

    const created = await prisma.scamReport.create({
      data: {
        reportedMessage: reportedMessage.trim(),
        category: category?.trim() || "General suspicious message",
        country: country?.trim() || null,
        userEmail: user.email,
      },
    });

    return NextResponse.json(
      {
        success: true,
        id: created.id,
        message: "Report published to the FraudShield threat feed.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Report error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: `Could not save report: ${message}` },
      { status: 500 }
    );
  }
}
