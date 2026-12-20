import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createContactMessage, listContactMessages } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const topic = String(body.topic || "General inquiry").trim();
    const message = String(body.message || "").trim();

    if (name.length < 2) {
      return NextResponse.json(
        { success: false, field: "name", error: "Enter your name." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, field: "email", error: "Enter a valid email address." },
        { status: 400 }
      );
    }
    if (message.length < 10) {
      return NextResponse.json(
        { success: false, field: "message", error: "Write at least 10 characters so our team can help." },
        { status: 400 }
      );
    }

    const saved = await createContactMessage({ name, email, topic, message });

    return NextResponse.json(
      {
        success: true,
        id: saved.id,
        message: "Message received by the FraudShield team. We reply within one business day.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Contact POST error:", error);
    return NextResponse.json(
      { success: false, error: "Could not send your message. Try again shortly." },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (user?.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Administrator access required." },
      { status: 403 }
    );
  }

  const messages = await listContactMessages(100);
  return NextResponse.json({ success: true, data: messages });
}
