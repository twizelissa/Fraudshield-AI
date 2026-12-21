import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteUserScamCheck, listUserScamChecks } from "@/lib/storage";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: true, data: [], authenticated: false });
    }

    const checks = await listUserScamChecks(user.email, 40);
    return NextResponse.json({
      success: true,
      authenticated: true,
      data: checks,
    });
  } catch (error) {
    console.error("Failed to fetch user scan history:", error);
    return NextResponse.json(
      { success: false, error: "Could not load scan history." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, error: "Sign in required." }, { status: 401 });
    }

    const id = new URL(req.url).searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ success: false, error: "Missing check id." }, { status: 400 });
    }

    await deleteUserScamCheck(id, user.email);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete scan history item:", error);
    return NextResponse.json(
      { success: false, error: "Could not delete scan item." },
      { status: 500 }
    );
  }
}
