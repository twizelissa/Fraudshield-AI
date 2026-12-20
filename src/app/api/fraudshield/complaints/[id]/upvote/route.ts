import { NextRequest, NextResponse } from "next/server";
import { adjustScamReportUpvotes } from "@/lib/storage";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const delta = body.direction === "down" ? -1 : 1;

    const updated = await adjustScamReportUpvotes(id, delta);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Report not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("Upvote error:", error);
    return NextResponse.json(
      { success: false, error: "Could not record upvote." },
      { status: 500 }
    );
  }
}
