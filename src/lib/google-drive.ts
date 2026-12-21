import crypto from "crypto";

export interface DriveUploadResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  thumbnailUrl: string;
  directUrl: string;
  provider: "google-drive";
}

function getDriveAuthMode(): "oauth" | "service-account" | null {
  const hasOAuth = Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN?.trim()
  );
  if (hasOAuth) return "oauth";

  const hasServiceAccount = Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_EMAIL?.trim() &&
      process.env.GOOGLE_DRIVE_PRIVATE_KEY?.trim()
  );
  if (hasServiceAccount) return "service-account";

  return null;
}

export function isGoogleDriveConfigured(): boolean {
  return getDriveAuthMode() !== null;
}

export function getGoogleDriveStatus() {
  const mode = getDriveAuthMode();
  return {
    configured: mode !== null,
    mode: mode ?? "unconfigured",
    folderConfigured: Boolean(process.env.GOOGLE_DRIVE_FOLDER_ID?.trim()),
  };
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getAccessToken(): Promise<string> {
  const mode = getDriveAuthMode();

  if (mode === "oauth") {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_DRIVE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET!.trim(),
        refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN!.trim(),
        grant_type: "refresh_token",
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || "Google Drive OAuth token exchange failed.");
    }
    return String(data.access_token);
  }

  if (mode === "service-account") {
    const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL!.trim();
    const privateKey = process.env.GOOGLE_DRIVE_PRIVATE_KEY!.replace(/\\n/g, "\n").trim();
    const now = Math.floor(Date.now() / 1000);

    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claimSet = base64Url(
      JSON.stringify({
        iss: clientEmail,
        scope: "https://www.googleapis.com/auth/drive.file",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      })
    );

    const unsigned = `${header}.${claimSet}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsigned);
    signer.end();
    const signature = base64Url(signer.sign(privateKey));
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.access_token) {
      throw new Error(data.error_description || data.error || "Google Drive Service Account auth failed.");
    }
    return String(data.access_token);
  }

  throw new Error("Google Drive credentials are not configured.");
}

function extensionForMime(mimeType: string): string {
  const m = mimeType.toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("gif")) return "gif";
  return "jpg";
}

/**
 * Uploads a base64-encoded screenshot/image directly to Google Drive API v3
 * into GOOGLE_DRIVE_FOLDER_ID (when set) and grants read-only link access.
 */
export async function uploadImageToGoogleDrive(options: {
  base64: string;
  mimeType: string;
  prefix?: string;
}): Promise<DriveUploadResult | null> {
  if (!isGoogleDriveConfigured()) {
    return null;
  }

  const accessToken = await getAccessToken();
  const cleanBase64 = options.base64.replace(/^data:[^;]+;base64,/, "").trim();
  const fileBuffer = Buffer.from(cleanBase64, "base64");
  const mimeType = options.mimeType || "image/png";
  const ext = extensionForMime(mimeType);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const suffix = crypto.randomBytes(3).toString("hex");
  const fileName = `${options.prefix || "fraudshield-image"}-${stamp}-${suffix}.${ext}`;

  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType,
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `fraudshield_${crypto.randomBytes(8).toString("hex")}`;
  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    "utf8"
  );
  const closing = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const multipartBody = Buffer.concat([preamble, fileBuffer, closing]);

  const uploadRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink&supportsAllDrives=true",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  const uploaded = await uploadRes.json();
  if (!uploadRes.ok || !uploaded.id) {
    throw new Error(uploaded.error?.message || "Google Drive file upload failed.");
  }

  const fileId = String(uploaded.id);

  // Grant read-only link visibility so stored screenshots can be opened/reviewed
  await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?supportsAllDrives=true`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role: "reader", type: "anyone" }),
    }
  ).catch(() => {
    // Non-blocking if org policy restricts public sharing; webViewLink still works for folder members
  });

  return {
    fileId,
    fileName,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
    thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    directUrl: `https://drive.google.com/uc?export=view&id=${fileId}`,
    provider: "google-drive",
  };
}
