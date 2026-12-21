# FraudShield

**Real-time scam detection, domain & social identity verification, and a B2B/Government AI Safety Gateway.**

Live demo: **https://fraudshield-two.vercel.app/**

FraudShield protects both everyday users and financial institutions against mobile money scams, phishing links, fake job offers, impersonated social accounts, and AI prompt-injection attacks — with Privacy-by-Design PII redaction and explainable risk verdicts.

---

## Core Capabilities

### 1. AI Scam Scanner Workspace (`/check`)
- ChatGPT-style scan workspace with persistent scan history per account.
- Analyzes suspicious SMS messages, WhatsApp/Telegram texts, job offers, URLs, and **drag-and-drop / clipboard-pasted screenshots** (OCR + visual scam indicator detection via Gemini 2.5 Flash + adaptive threat memory).
- Automatically cross-checks embedded links using live ICANN RDAP domain-age inspection.

### 2. Website & Domain Age Checker (`/website`)
- Live **ICANN RDAP** domain registration age, registrar, creation/update/expiration timestamps.
- HTTPS reachability, DNS (`A`, `NS`, `MX`) records, live IP geolocation, CDN/proxy detection, and likely operating country signals.

### 3. Cross-Platform Social Account Checker (`/social`)
- Verifies **Instagram, TikTok, and YouTube** accounts along with associated cross-platform profiles (GitHub, Reddit, Linktree, X/Twitter, LinkedIn, websites).
- Tracks observed handle and display-name renames in Supabase to expose recycled scam accounts.

### 4. B2B & Government Shield API v1 (`/developers` & `POST /api/v1/shield`)
- **Sub-50ms deterministic XAI engine** returning `ALLOW`, `STEP_UP_VERIFY`, or `BLOCK` with explicit weighted reason codes.
- **Multilingual Mobile Money & APP Fraud rules** covering **English, Kinyarwanda, French, and Swahili** (`*182*`/`*150*` USSD PIN harvesting, MoMo prize lures, advance-fee & CEO wire scams).
- **AI Safety Guardrails** blocking adversarial prompt injection (`AI_PROMPT_INJECTION`) and unauthorized AI agent transfer/KYC bypass (`AI_TOOL_OR_TRANSFER_HIJACK`).
- **Privacy-by-Design PII Redaction** masking phone numbers, payment cards, Rwanda National IDs, crypto wallets, emails, and PINs/OTPs *before* logging.
- **SHA-256 Hashed API Keys & Compliance Audit Logs** with monthly quota metering, instant revocation, and 1-click JSON export for regulators.

### 5. Community Threat Feed & Admin Console (`/threats`, `/report`, `/admin`)
- Verified community scam ledger with upvoting and category filtering.
- Google OAuth & email/password authentication with Google profile avatars.
- Admin dashboard for moderation, storage telemetry, and per-account scan/try analytics.

---

## Quick Start: Shield API v1

Generate a free `fs_live_...` key at **`/developers`**, then call `POST /api/v1/shield`:

```bash
curl -X POST https://fraudshield-two.vercel.app/api/v1/shield \
  -H "Content-Type: application/json" \
  -H "x-api-key: fs_live_YOUR_API_KEY" \
  -d '{
    "text": "Muraho! Watsindiye 500,000 RWF. Ohereza MoMo PIN 4829 kuri *182*1*1*0788123456# vuba cyane.",
    "channel": "momo_sms",
    "check_domains": true
  }'
```

Example response:

```json
{
  "success": true,
  "data": {
    "decision": "BLOCK",
    "risk_score": 99,
    "primary_category": "Mobile Money / USSD Fraud",
    "detected_languages": ["Kinyarwanda"],
    "reason_codes": [
      "MOMO_PIN_OR_OTP_HARVEST",
      "MOMO_REVERSAL_OR_PRIZE_LURE",
      "ARTIFICIAL_URGENCY_PRESSURE"
    ],
    "pii_redaction": {
      "detected": true,
      "count": 2,
      "redacted_types": ["phone_number", "otp_or_pin"],
      "safe_preview": "Muraho! Watsindiye 500,000 RWF. Ohereza [REDACTED_PIN_OR_OTP] kuri *182*1*1*[REDACTED_PHONE]# vuba cyane."
    },
    "compliance": {
      "audit_id": "aud_36b9602eebc5f1b4",
      "explainable_xai": true,
      "pii_masked_before_storage": true
    }
  }
}
```

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **Primary Database:** Supabase PostgreSQL with Row-Level Security (RLS) across all tables (`users`, `scam_checks`, `scam_reports`, `feedback`, `contact_messages`, `social_account_snapshots`, `api_keys`, `api_audit_logs`)
- **Local Fallback ORM:** Prisma 7 (lazy SQLite fallback when Supabase env vars are absent)
- **Media Storage:** Google Drive API v3 (OAuth2 refresh token or Service Account)
- **AI & Threat Intel:** Google Gemini 2.5 Flash, deterministic multilingual XAI engine, live ICANN RDAP, DNS & IP geolocation

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in your Supabase, Gemini, and optional Google Drive credentials in .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment Variables

See [`.env.example`](.env.example) for the complete list:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key (Google OAuth & auth) |
| `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) | Server-side Supabase key for RLS-protected tables |
| `GEMINI_API_KEY` | Google Gemini API key for screenshot OCR & deep analysis |
| `ADMIN_EMAILS` | Comma-separated admin emails for `/admin` |
| `AUTH_SECRET` | Random 32+ character secret for session signing |
| `GOOGLE_DRIVE_FOLDER_ID` | Google Drive folder ID for uploaded evidence images |
| `GOOGLE_DRIVE_CLIENT_ID` / `GOOGLE_DRIVE_CLIENT_SECRET` / `GOOGLE_DRIVE_REFRESH_TOKEN` | Personal Google Drive OAuth2 credentials (or use Service Account variables) |

Apply the Supabase SQL schema in [`supabase/schema.sql`](supabase/schema.sql) before deploying.

---

## Deploying to Vercel

1. Connect `twizelissa/Fraudshield-AI` (branch `master`) in **Vercel → Project Settings → Git**.
2. Add the environment variables listed above in **Vercel → Project Settings → Environment Variables**.
3. In **Supabase → Authentication → URL Configuration**, add your production callback URL:
   - `https://fraudshield-two.vercel.app/auth/callback`
4. Deploy — `npm run build` runs `prisma generate && next build`.
