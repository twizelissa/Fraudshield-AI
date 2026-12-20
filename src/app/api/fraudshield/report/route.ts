import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createScamReport } from "@/lib/storage";
import { uploadImageToGoogleDrive } from "@/lib/google-drive";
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
    const { reportedMessage, category, country, imageBase64, imageMimeType } = body;

    if (!reportedMessage || reportedMessage.trim().length < 10) {
      return NextResponse.json(
        { success: false, error: "Enter at least 10 characters describing or quoting the suspicious message." },
        { status: 400 }
      );
    }

    let imageUrl: string | null = null;
    let driveFileId: string | null = null;

    if (imageBase64 && imageBase64.trim().length > 50) {
      const uploaded = await uploadImageToGoogleDrive({
        base64: imageBase64,
        mimeType: imageMimeType || "image/png",
        prefix: "fraudshield-report",
      }).catch((err) => {
        console.warn("Google Drive report upload skipped/failed:", err instanceof Error ? err.message : err);
        return null;
      });
      if (uploaded) {
        imageUrl = uploaded.webViewLink;
        driveFileId = uploaded.fileId;
      }
    }

    const created = await createScamReport({
      reportedMessage: reportedMessage.trim(),
      category: category?.trim() || "General suspicious message",
      country: country?.trim() || null,
      userEmail: user.email,
      imageUrl,
      driveFileId,
    });

    return NextResponse.json(
      {
        success: true,
        id: created.id,
        imageUrl: created.imageUrl,
        driveFileId: created.driveFileId,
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
