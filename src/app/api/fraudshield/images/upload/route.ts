import { NextRequest, NextResponse } from "next/server";
import { getGoogleDriveStatus, uploadImageToGoogleDrive } from "@/lib/google-drive";

export async function GET() {
  return NextResponse.json({
    success: true,
    drive: getGoogleDriveStatus(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const base64 = String(body.imageBase64 || "").trim();
    const mimeType = String(body.imageMimeType || "image/png").trim();
    const prefix = String(body.prefix || "fraudshield-upload").trim();

    if (base64.length < 50) {
      return NextResponse.json(
        { success: false, error: "Provide a valid base64-encoded image." },
        { status: 400 }
      );
    }

    const uploaded = await uploadImageToGoogleDrive({ base64, mimeType, prefix });
    if (!uploaded) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Google Drive image storage is not configured yet. Add GOOGLE_DRIVE_CLIENT_EMAIL + GOOGLE_DRIVE_PRIVATE_KEY (or OAuth refresh token) and GOOGLE_DRIVE_FOLDER_ID in .env.local.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, data: uploaded }, { status: 201 });
  } catch (error) {
    console.error("Google Drive upload error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: `Google Drive upload failed: ${message}` },
      { status: 500 }
    );
  }
}
