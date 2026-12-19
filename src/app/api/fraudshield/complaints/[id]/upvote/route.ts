import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const direction = body.direction === "down" ? -1 : 1;

    const existing = await prisma.scamReport.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Report not found." },
        { status: 404 }
      );
    }

    const nextUpvotes = Math.max(0, (existing.upvotes || 0) + direction);
    const updated = await prisma.scamReport.update({
      where: { id },
      data: { upvotes: nextUpvotes },
      select: { id: true, upvotes: true },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("Upvote error:", error);
    return NextResponse.json(
      { success: false, error: "Could not record upvote." },
      { status: 500 }
    );
  }
}
