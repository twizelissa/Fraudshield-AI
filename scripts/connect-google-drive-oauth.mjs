#!/usr/bin/env node
/**
 * One-click helper to obtain a GOOGLE_DRIVE_REFRESH_TOKEN for your personal
 * 5 TB Google Drive account so FraudShield uploads screenshots into the "scam" folder.
 *
 * Prerequisites in .env.local:
 *   GOOGLE_DRIVE_CLIENT_ID="..."
 *   GOOGLE_DRIVE_CLIENT_SECRET="..."
 * Redirect URI in Google Cloud Console:
 *   http://localhost:8086/callback
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { exec } from "node:child_process";

const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error(".env.local not found.");
  process.exit(1);
}

const envRaw = fs.readFileSync(envPath, "utf8");
const getVar = (name) => {
  const m = envRaw.match(new RegExp(`^${name}="?(.*?)"?$`, "m"));
  return m ? m[1].trim() : "";
};

const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID || getVar("GOOGLE_DRIVE_CLIENT_ID");
const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET || getVar("GOOGLE_DRIVE_CLIENT_SECRET");
const redirectUri = "http://localhost:8086/callback";

if (!clientId || !clientSecret) {
  console.error(
    "Set GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET in .env.local first."
  );
  process.exit(1);
}

const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
authUrl.searchParams.set("client_id", clientId);
authUrl.searchParams.set("redirect_uri", redirectUri);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", "https://www.googleapis.com/auth/drive.file");
authUrl.searchParams.set("access_type", "offline");
authUrl.searchParams.set("prompt", "consent");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", redirectUri);
  if (url.pathname !== "/callback") {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const code = url.searchParams.get("code");
  const err = url.searchParams.get("error");
  if (err || !code) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end(`Google OAuth error: ${err || "missing code"}`);
    server.close();
    process.exit(1);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.refresh_token) {
      throw new Error(tokenData.error_description || tokenData.error || "No refresh_token returned");
    }

    let updated = fs.readFileSync(envPath, "utf8");
    const line = `GOOGLE_DRIVE_REFRESH_TOKEN="${tokenData.refresh_token}"`;
    if (/^GOOGLE_DRIVE_REFRESH_TOKEN=.*$/m.test(updated)) {
      updated = updated.replace(/^GOOGLE_DRIVE_REFRESH_TOKEN=.*$/m, line);
    } else {
      updated = `${updated.trimEnd()}\n${line}\n`;
    }
    fs.writeFileSync(envPath, updated, "utf8");

    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(
      "<h2>Google Drive Connected!</h2><p>Your refresh token was saved to .env.local. You can close this tab.</p>"
    );
    console.log("Saved GOOGLE_DRIVE_REFRESH_TOKEN into .env.local successfully.");
    server.close();
    process.exit(0);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Failed to exchange code: ${e instanceof Error ? e.message : String(e)}`);
    console.error(e);
    server.close();
    process.exit(1);
  }
});

server.listen(8086, "127.0.0.1", () => {
  console.log("Open this URL to authorize FraudShield to upload into your 5 TB Drive:");
  console.log(authUrl.toString());
  exec(`if command -v brave >/dev/null 2>&1; then brave "${authUrl.toString()}"; elif command -v brave-browser >/dev/null 2>&1; then brave-browser "${authUrl.toString()}"; else xdg-open "${authUrl.toString()}"; fi`, () => {});
});
