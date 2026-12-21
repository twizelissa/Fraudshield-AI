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
  followingText: string | null;
  postsOrLikesText: string | null;
  joinedText: string | null;
  bio: string | null;
  avatarUrl: string | null;
  platformDataNote: string;
}

const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
const OG_PREVIEW_UA =
  "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return "";
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return "";
      }
    })
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function extractMeta(html: string, key: string): string | null {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1]);
  }
  return null;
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

async function fetchWithTimeout(
  url: string,
  userAgent = BROWSER_UA,
  timeoutMs = 7500
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": userAgent,
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function probeYouTube(handle: string, profileUrl: string): Promise<LiveSocialProbe> {
  try {
    const res = await fetchWithTimeout(profileUrl, BROWSER_UA);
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
        followingText: null,
        postsOrLikesText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "YouTube returned 404. This channel may have been deleted, suspended, or renamed to another @handle.",
      };
    }

    const html = await res.text();
    const channelId =
      html.match(/"externalId":"(UC[a-zA-Z0-9_-]{18,})"/)?.[1] ||
      html.match(/"channelId":"(UC[a-zA-Z0-9_-]{18,})"/)?.[1] ||
      null;
    const displayName = extractMeta(html, "og:title");
    const bio = extractMeta(html, "og:description")?.slice(0, 260) || null;
    const avatarUrl = extractMeta(html, "og:image");
    const subMatch =
      html.match(/"content":"([0-9.,]+[KMB]? subscribers)"/i)?.[1] ||
      html.match(/"simpleText":"([0-9.,]+[KMB]? subscribers)"/i)?.[1] ||
      null;
    const videosMatch =
      html.match(/"content":"([0-9.,]+[KMB]? videos)"/i)?.[1] || null;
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
        followingText: null,
        postsOrLikesText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "YouTube did not return full metadata for this channel. Check the channel About page directly.",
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
      followingText: null,
      postsOrLikesText: videosMatch,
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
      followingText: null,
      postsOrLikesText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote: "Live probe timed out. Check the channel About page directly.",
    };
  }
}

async function probeTikTok(handle: string, profileUrl: string): Promise<LiveSocialProbe> {
  try {
    const res = await fetchWithTimeout(profileUrl, OG_PREVIEW_UA);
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
        followingText: null,
        postsOrLikesText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "TikTok returned 404. The account may have been banned, deleted, or renamed to a new username.",
      };
    }

    const html = await res.text();
    const ogTitle = extractMeta(html, "og:title");
    const ogDesc = extractMeta(html, "og:description");
    const ogImage = extractMeta(html, "og:image");

    const followersMatch = ogDesc?.match(/([0-9.,]+[KMBkmb]?\s*Followers)/i)?.[1] || null;
    const followingMatch = ogDesc?.match(/([0-9.,]+[KMBkmb]?\s*Following)/i)?.[1] || null;
    const likesMatch = ogDesc?.match(/([0-9.,]+[KMBkmb]?\s*Likes)/i)?.[1] || null;

    const cleanName = ogTitle
      ? ogTitle
          .replace(/\s*on TikTok$/i, "")
          .replace(/\s*\(@[^)]+\).*$/i, "")
          .trim()
      : null;

    const looksValid =
      Boolean(cleanName && !/^tiktok\s*-\s*make your day$/i.test(cleanName)) &&
      Boolean(followersMatch || likesMatch || ogImage);

    if (looksValid) {
      return {
        platform: "tiktok",
        handle,
        profileUrl,
        stableId: null,
        displayName: cleanName,
        accountStatus: "active",
        statusLabel: "Active Account",
        verified: false,
        followersText: followersMatch,
        followingText: followingMatch,
        postsOrLikesText: likesMatch,
        joinedText: null,
        bio: ogDesc?.slice(0, 240) || null,
        avatarUrl: ogImage,
        platformDataNote:
          "Live TikTok profile stats loaded. FraudShield tracks display-name and username changes across checks and cross-checks community scam reports.",
      };
    }

    return {
      platform: "tiktok",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "not_found",
      statusLabel: "Not found or private",
      verified: false,
      followersText: null,
      followingText: null,
      postsOrLikesText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote:
        "TikTok did not return public profile details for this username. It may not exist, be banned, or be set to private.",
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
      followingText: null,
      postsOrLikesText: null,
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
    const res = await fetchWithTimeout(profileUrl, OG_PREVIEW_UA);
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
        followingText: null,
        postsOrLikesText: null,
        joinedText: null,
        bio: null,
        avatarUrl: null,
        platformDataNote:
          "Instagram returned 404. This handle may have been deleted, suspended, or renamed.",
      };
    }

    const html = await res.text();
    const ogTitle = extractMeta(html, "og:title");
    const ogDesc = extractMeta(html, "og:description");
    const ogImage = extractMeta(html, "og:image");

    const isGenericPage =
      !ogTitle ||
      /^instagram$/i.test(ogTitle.trim()) ||
      /page not found/i.test(ogTitle) ||
      /login\s*•\s*instagram/i.test(ogTitle);

    if (!isGenericPage && ogTitle) {
      const displayName = ogTitle
        .replace(/\s*\(@[^)]+\).*$/i, "")
        .replace(/\s*•\s*Instagram.*$/i, "")
        .trim();

      const followersMatch = ogDesc?.match(/([0-9.,]+[KMBkmb]?\s*Followers)/i)?.[1] || null;
      const followingMatch = ogDesc?.match(/([0-9.,]+[KMBkmb]?\s*Following)/i)?.[1] || null;
      const postsMatch = ogDesc?.match(/([0-9.,]+[KMBkmb]?\s*Posts)/i)?.[1] || null;

      return {
        platform: "instagram",
        handle,
        profileUrl,
        stableId: null,
        displayName: displayName || `@${handle}`,
        accountStatus: "active",
        statusLabel: "Active Profile",
        verified: false,
        followersText: followersMatch,
        followingText: followingMatch,
        postsOrLikesText: postsMatch,
        joinedText: null,
        bio: ogDesc?.slice(0, 260) || null,
        avatarUrl: ogImage,
        platformDataNote:
          "Live Instagram profile stats loaded. For Instagram's native 'Former usernames' counter, open the account in Instagram → ⋯ → About this account; FraudShield tracks observed changes and scam reports here.",
      };
    }

    return {
      platform: "instagram",
      handle,
      profileUrl,
      stableId: null,
      displayName: null,
      accountStatus: "not_found",
      statusLabel: "Not found or login-restricted",
      verified: false,
      followersText: null,
      followingText: null,
      postsOrLikesText: null,
      joinedText: null,
      bio: null,
      avatarUrl: null,
      platformDataNote:
        "Instagram did not expose public profile metadata for this handle. Confirm the spelling or inspect Profile → ⋯ → About this account in the Instagram app.",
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
      followingText: null,
      postsOrLikesText: null,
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
