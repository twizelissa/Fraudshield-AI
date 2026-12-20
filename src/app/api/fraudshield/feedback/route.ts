import { NextRequest, NextResponse } from "next/server";
import { createFeedback, scamCheckExists } from "@/lib/storage";
import { FeedbackRequest } from "@/types/fraudshield";

export async function POST(req: NextRequest) {
  try {
    const body: FeedbackRequest = await req.json();
    const { scamCheckId, userRating, userComment } = body;

    if (!scamCheckId || (userRating !== 0 && userRating !== 1)) {
      return NextResponse.json(
        { success: false, error: "Invalid feedback data." },
        { status: 400 }
      );
    }

    const exists = await scamCheckExists(scamCheckId);
    if (!exists) {
      return NextResponse.json(
        { success: false, error: "Scan record could not be found." },
        { status: 404 }
      );
    }

    await createFeedback({
      scamCheckId,
      userRating,
      userComment: userComment?.trim() || null,
    });

    return NextResponse.json({
      success: true,
      message: "Feedback recorded. Thank you.",
    });
  } catch (error) {
    console.error("Feedback error:", error);
    return NextResponse.json(
      { success: false, error: "Could not save feedback. Try again." },
      { status: 500 }
    );
  }
}
