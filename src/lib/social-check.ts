export type SocialPlatform = "tiktok" | "instagram" | "youtube";

export interface SocialChangeEntry {
  field: "handle" | "display_name" | "status" | "reported_former_handle";
  from: string;
  to: string;
  detectedAt: string;
  note?: string;
}

export interface LiveSocialProbe {
  platform: SocialPlatform;
  handle: string;
  profileUrl: string;
  stableId: string | null;
  displayName: string | null;
  accountStatus: "active" | "not_found" | "restricted" | "private";
  statusLabel: string;
  verified: boolean;
  followersText: string | null;
  joinedText: string | null;
  bio: string | null;
  avatarUrl: string | null;
  platformDataNote: string;
}

const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

export function parseSocialInput(
  rawInput: string,
  preferredPlatform?: SocialPlatform | ""
): { platform: SocialPlatform; handle: string; profileUrl: string } | null {
  const cleaned = rawInput.trim();
  if (!cleaned) return null;

  let platform: SocialPlatform | null =
    preferredPlatform === "tiktok" ||
    preferredPlatform === "instagram" ||
    preferredPlatform === "youtube"
      ? preferredPlatform
      : null;

  let handle = cleaned;

  if (/^https?:\/\//i.test(cleaned) || /(tiktok\.com|instagram\.com|youtube\.com|youtu\.be)/i.test(cleaned)) {
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const u = new URL(withProto);
      const host = u.hostname.toLowerCase();
      const parts = u.pathname.split("/").filter(Boolean);

      if (host.includes("tiktok.com")) {
        platform = "tiktok";
        handle = (parts[0] || "").replace(/^@/, "");
      } else if (host.includes("instagram.com")) {
        platform = "instagram";
        handle = (parts[0] || "").replace(/^@/, "");
      } else if (host.includes("youtube.com")) {
        platform = "youtube";
        if (parts[0]?.startsWith("@")) {
          handle = parts[0].slice(1);
        } else if (parts[0] === "channel" || parts[0] === "c" || parts[0] === "user") {
          handle = parts[1] || "";
        } else {
          handle = parts[0] || "";
        }
      }
    } catch {
      return null;
    }
  } else {
    handle = cleaned.replace(/^@/, "").split(/[/?#\s]/)[0] || "";
  }

  handle = handle.trim().replace(/^@/, "").toLowerCase();
  if (!handle || handle.length < 2 || handle.length > 64 || !/^[a-z0-9._-]+$/i.test(handle)) {
    return null;
  }

  const resolvedPlatform: SocialPlatform = platform || "tiktok";
  const profileUrl =
    resolvedPlatform === "tiktok"
      ? `https://www.tiktok.com/@${handle}`
      : resolvedPlatform === "instagram"
        ? `https://www.instagram.com/${handle}/`
        : handle.startsWith("uc") && handle.length >= 20
          ? `https://www.youtube.com/channel/${handle}`
          : `https://www.youtube.com/@${handle}`;

  return { platform: resolvedPlatform, handle, profileUrl };
}

async function fetchWithTimeout(url: string, timeoutMs = 7000, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "en-US,en;q=0.9",
        ...headers,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function probeYouTube(handle: string, profileUrl: string): Promise<LiveSocialProbe> {
  try {
    const res = await fetchWithTimeout(profileUrl);
    if (res.status === 404) {
      return {
        platform: "youtube",
        handle,
        profileUrl,
        stableId: null,
        displayName: null,
        accountStatus: "not_found",
        statusLabel: "Not found / Deleted or renamed",
        verified: false,
        followersText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "YouTube returned 404. This channel may have been deleted, suspended, or recently renamed to a different @handle.",
      };
    }

    const html = await res.text();
    const channelId =
      html.match(/"externalId":"(UC[a-zA-Z0-9_-]{18,})"/)?.[1] ||
      html.match(/"channelId":"(UC[a-zA-Z0-9_-]{18,})"/)?.[1] ||
      null;
    const rawTitle = html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] || null;
    const displayName = rawTitle ? decodeHtmlEntities(rawTitle) : null;
    const rawDesc = html.match(/<meta property="og:description" content="([^"]+)"/i)?.[1] || null;
    const bio = rawDesc ? decodeHtmlEntities(rawDesc).slice(0, 260) : null;
    const avatarUrl = html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1] || null;
    const subMatch =
      html.match(/"content":"([0-9.,]+[KMB]? subscribers)"/i)?.[1] ||
      html.match(/"simpleText":"([0-9.,]+[KMB]? subscribers)"/i)?.[1] ||
      null;
    const joinedMatch = html.match(/Joined ([A-Z][a-z]{2} \d{1,2}, \d{4})/)?.[1] || null;
    const verified =
      /"tooltip":"Verified"/i.test(html) || /"BADGE_STYLE_TYPE_VERIFIED"/i.test(html);

    if (!channelId && !displayName) {
      return {
        platform: "youtube",
        handle,
        profileUrl,
        stableId: null,
        displayName: null,
        accountStatus: "restricted",
        statusLabel: "Limited public metadata",
        verified: false,
        followersText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "YouTube did not return full channel metadata for this request. Confirm the channel About tab directly.",
      };
    }

    return {
      platform: "youtube",
      handle,
      profileUrl,
      stableId: channelId,
      displayName,
      accountStatus: "active",
      statusLabel: verified ? "Active · Verified Channel" : "Active Channel",
      verified,
      followersText: subMatch,
      joinedText: joinedMatch,
      bio,
      avatarUrl,
      platformDataNote: channelId
        ? `Permanent YouTube Channel ID (${channelId}) captured — FraudShield detects future @handle or channel name changes automatically.`
        : "Public YouTube profile metadata verified.",
    };
  } catch {
    return {
      platform: "youtube",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "restricted",
      statusLabel: "Could not reach YouTube",
      verified: false,
      followersText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote: "Live probe timed out. Check the channel About page directly for join date and Channel ID.",
    };
  }
}

async function probeTikTok(handle: string, profileUrl: string): Promise<LiveSocialProbe> {
  try {
    const res = await fetchWithTimeout(profileUrl);
    if (res.status === 404) {
      return {
        platform: "tiktok",
        handle,
        profileUrl,
        stableId: null,
        displayName: null,
        accountStatus: "not_found",
        statusLabel: "Not found / Banned or renamed",
        verified: false,
        followersText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "TikTok returned 404. The account may have been banned, deleted, or renamed to a new username.",
      };
    }

    const html = await res.text();
    const rehyd = html.match(
      /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
    )?.[1];

    if (rehyd) {
      try {
        const parsed = JSON.parse(rehyd);
        const detail = parsed?.__DEFAULT_SCOPE__?.["webapp.user-detail"];
        const statusCode = detail?.statusCode;
        const user = detail?.userInfo?.user;
        const stats = detail?.userInfo?.stats;

        if (statusCode === 10202 || statusCode === 10221) {
          return {
            platform: "tiktok",
            handle,
            profileUrl,
            stableId: null,
            displayName: null,
            accountStatus: "not_found",
            statusLabel: "Account not found or suspended",
            verified: false,
            followersText: null,
            joinedText: null,
            bio: null,
            avatarUrl: null,
            platformDataNote: "TikTok reports this username does not exist or has been suspended.",
          };
        }

        if (user?.id) {
          const isPrivate = Boolean(user.privateAccount);
          const createdDate =
            typeof user.createTime === "number" && user.createTime > 0
              ? new Date(user.createTime * 1000).toISOString().slice(0, 10)
              : null;
          const followers =
            typeof stats?.followerCount === "number"
              ? `${stats.followerCount.toLocaleString()} followers`
              : null;

          return {
            platform: "tiktok",
            handle: (user.uniqueId || handle).toLowerCase(),
            profileUrl,
            stableId: String(user.id),
            displayName: user.nickname || null,
            accountStatus: isPrivate ? "private" : "active",
            statusLabel: isPrivate
              ? "Private Account"
              : user.verified
                ? "Active · Verified"
                : "Active Account",
            verified: Boolean(user.verified),
            followersText: followers,
            joinedText: createdDate,
            bio: user.signature || null,
            avatarUrl: user.avatarMedium || user.avatarThumb || null,
            platformDataNote: `Permanent TikTok UID (${user.id}) captured — FraudShield tracks username and display-name changes across scans.`,
          };
        }
      } catch {
        // fall through to meta/status handling
      }
    }

    const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] || null;
    const ogDesc = html.match(/<meta property="og:description" content="([^"]+)"/i)?.[1] || null;
    const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1] || null;

    if (ogTitle && !/tiktok - make your day/i.test(ogTitle)) {
      return {
        platform: "tiktok",
        handle,
        profileUrl,
        stableId: null,
        displayName: decodeHtmlEntities(ogTitle.replace(/\s*\(@[^)]+\).*$/, "")),
        accountStatus: "active",
        statusLabel: "Active (Limited metadata)",
        verified: false,
        followersText: null,
        joinedText: null,
        bio: ogDesc ? decodeHtmlEntities(ogDesc).slice(0, 240) : null,
        avatarUrl: ogImage,
        platformDataNote:
          "TikTok hides private username-change logs from public servers. FraudShield tracks every observed handle/name change in our database and flags scam reports.",
      };
    }

    return {
      platform: "tiktok",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "restricted",
      statusLabel: "Protected by TikTok bot-shield",
      verified: false,
      followersText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote:
        "TikTok restricts automated profile scraping on this account. FraudShield still checks community scam reports and tracks every observed username change logged here.",
    };
  } catch {
    return {
      platform: "tiktok",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "restricted",
      statusLabel: "Could not reach TikTok",
      verified: false,
      followersText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote:
        "Live TikTok probe timed out. Community scam matches and FraudShield change history are still shown below.",
    };
  }
}

async function probeInstagram(handle: string, profileUrl: string): Promise<LiveSocialProbe> {
  try {
    const res = await fetchWithTimeout(profileUrl);
    if (res.status === 404) {
      return {
        platform: "instagram",
        handle,
        profileUrl,
        stableId: null,
        displayName: null,
        accountStatus: "not_found",
        statusLabel: "Not found / Disabled or renamed",
        verified: false,
        followersText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "Instagram returned 404. This handle may have been deleted, banned, or recently renamed by the owner.",
      };
    }

    const html = await res.text();
    const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] || null;
    const ogDesc = html.match(/<meta property="og:description" content="([^"]+)"/i)?.[1] || null;
    const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1] || null;

    if (ogTitle && !/^instagram$/i.test(ogTitle.trim())) {
      const cleanedTitle = decodeHtmlEntities(ogTitle.replace(/\s*•\s*Instagram.*$/i, ""));
      const followersMatch = ogDesc?.match(/([0-9.,]+[KMB]? Followers)/i)?.[1] || null;
      return {
        platform: "instagram",
        handle,
        profileUrl,
        stableId: null,
        displayName: cleanedTitle,
        accountStatus: "active",
        statusLabel: "Active Profile",
        verified: false,
        followersText: followersMatch,
        joinedText: null,
        bio: ogDesc ? decodeHtmlEntities(ogDesc).slice(0, 260) : null,
        avatarUrl: ogImage,
        platformDataNote:
          "Instagram keeps its exact 'Former usernames' counter inside the Instagram app (Profile → ⋯ → About this account). FraudShield tracks all observed changes and scam reports here.",
      };
    }

    return {
      platform: "instagram",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "restricted",
      statusLabel: "Login-gated by Instagram",
      verified: false,
      followersText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote:
        "Instagram requires app sign-in to expose full profile metadata and 'Former usernames' count (open Profile → ⋯ → About this account). FraudShield tracks community scam reports and observed handle changes below.",
    };
  } catch {
    return {
      platform: "instagram",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "restricted",
      statusLabel: "Could not reach Instagram",
      verified: false,
      followersText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote:
        "Live Instagram probe timed out. Open Profile → ⋯ → About this account in Instagram to inspect native Former usernames.",
    };
  }
}

export async function probeSocialAccount(
  platform: SocialPlatform,
  handle: string,
  profileUrl: string
): Promise<LiveSocialProbe> {
  if (platform === "youtube") return probeYouTube(handle, profileUrl);
  if (platform === "tiktok") return probeTikTok(handle, profileUrl);
  return probeInstagram(handle, profileUrl);
}
