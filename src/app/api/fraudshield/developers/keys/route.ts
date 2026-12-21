import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  createUserApiKey,
  listUserApiAuditLogs,
  listUserApiKeys,
  revokeUserApiKey,
} from "@/lib/storage";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({
        success: true,
        authenticated: false,
        keys: [],
        auditLogs: [],
      });
    }

    const [keys, auditLogs] = await Promise.all([
      listUserApiKeys(user.email),
      listUserApiAuditLogs(user.email, 25),
    ]);

    return NextResponse.json({
      success: true,
      authenticated: true,
      keys,
      auditLogs,
    });
  } catch (error) {
    console.error("Failed to fetch developer keys:", error);
    return NextResponse.json(
      { success: false, error: "Could not load API keys." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Sign in to generate a FraudShield API key." },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      organization?: string;
      plan?: string;
    };

    const name = (body.name || "").trim();
    const organization = (body.organization || "").trim();
    if (name.length < 2 || organization.length < 2) {
      return NextResponse.json(
        { success: false, error: "Enter both a key name and organization name." },
        { status: 400 }
      );
    }

    const created = await createUserApiKey({
      userEmail: user.email,
      organization,
      name,
      plan: "sandbox",
    });

    return NextResponse.json(
      {
        success: true,
        key: created.record,
        rawKey: created.rawKey,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create API key:", error);
    return NextResponse.json(
      { success: false, error: "Could not generate API key." },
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
      return NextResponse.json({ success: false, error: "Missing key id." }, { status: 400 });
    }

    await revokeUserApiKey(id, user.email);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to revoke API key:", error);
    return NextResponse.json(
      { success: false, error: "Could not revoke API key." },
      { status: 500 }
    );
  }
}
