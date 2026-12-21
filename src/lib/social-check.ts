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

export type DiscoveredPlatformType =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "github"
  | "reddit"
  | "linktree"
  | "linkedin"
  | "x"
  | "facebook"
  | "telegram"
  | "website";

export interface DiscoveredPlatformProfile {
  platform: DiscoveredPlatformType;
  label: string;
  handle: string;
  url: string;
  status: "found" | "linked";
  displayName: string | null;
  statsText: string | null;
  joinedText: string | null;
  bio: string | null;
  avatarUrl: string | null;
  stableId: string | null;
  verified: boolean;
  source: "direct_probe" | "bio_or_linktree";
}

export interface CrossPlatformFootprint {
  associatedProfiles: DiscoveredPlatformProfile[];
  linkedWebsites: string[];
  oldestVerifiedDate: string | null;
  platformsFoundCount: number;
  consistentNameCount: number;
}

function formatProbeStats(p: LiveSocialProbe): string | null {
  const parts = [p.followersText, p.followingText, p.postsOrLikesText].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function platformDisplayLabel(p: DiscoveredPlatformType): string {
  const map: Record<DiscoveredPlatformType, string> = {
    instagram: "Instagram",
    tiktok: "TikTok",
    youtube: "YouTube",
    github: "GitHub",
    reddit: "Reddit",
    linktree: "Linktree",
    linkedin: "LinkedIn",
    x: "X / Twitter",
    facebook: "Facebook",
    telegram: "Telegram",
    website: "Website",
  };
  return map[p];
}

async function probeGitHub(handle: string): Promise<{
  profile: DiscoveredPlatformProfile | null;
  blogUrl: string | null;
}> {
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/users/${encodeURIComponent(handle)}`,
      "FraudShield/1.0",
      5500
    );
    if (!res.ok) return { profile: null, blogUrl: null };
    const u = (await res.json()) as {
      login?: string;
      name?: string | null;
      bio?: string | null;
      blog?: string | null;
      avatar_url?: string | null;
      html_url?: string;
      followers?: number;
      public_repos?: number;
      created_at?: string;
      id?: number;
    };
    if (!u.login) return { profile: null, blogUrl: null };

    const joined = u.created_at ? u.created_at.slice(0, 10) : null;
    const statsParts: string[] = [];
    if (typeof u.followers === "number") statsParts.push(`${u.followers.toLocaleString()} Followers`);
    if (typeof u.public_repos === "number") statsParts.push(`${u.public_repos} Repos`);

    const rawBlog = (u.blog || "").trim();
    const blogUrl = rawBlog
      ? /^https?:\/\//i.test(rawBlog)
        ? rawBlog
        : `https://${rawBlog}`
      : null;

    return {
      blogUrl,
      profile: {
        platform: "github",
        label: "GitHub",
        handle: u.login,
        url: u.html_url || `https://github.com/${u.login}`,
        status: "found",
        displayName: u.name || u.login,
        statsText: statsParts.join(" · ") || null,
        joinedText: joined,
        bio: u.bio || null,
        avatarUrl: u.avatar_url || null,
        stableId: u.id ? String(u.id) : null,
        verified: false,
        source: "direct_probe",
      },
    };
  } catch {
    return { profile: null, blogUrl: null };
  }
}

async function probeReddit(handle: string): Promise<DiscoveredPlatformProfile | null> {
  try {
    const res = await fetchWithTimeout(
      `https://www.reddit.com/user/${encodeURIComponent(handle)}/about.json`,
      "FraudShield/1.0",
      5000
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: {
        name?: string;
        created_utc?: number;
        total_karma?: number;
        icon_img?: string;
        id?: string;
        subreddit?: { title?: string; public_description?: string };
      };
    };
    const d = json.data;
    if (!d?.name) return null;

    const joined =
      typeof d.created_utc === "number" && d.created_utc > 0
        ? new Date(d.created_utc * 1000).toISOString().slice(0, 10)
        : null;

    return {
      platform: "reddit",
      label: "Reddit",
      handle: d.name,
      url: `https://www.reddit.com/user/${d.name}`,
      status: "found",
      displayName: d.subreddit?.title || d.name,
      statsText: typeof d.total_karma === "number" ? `${d.total_karma.toLocaleString()} Karma` : null,
      joinedText: joined,
      bio: d.subreddit?.public_description || null,
      avatarUrl: d.icon_img ? decodeHtmlEntities(d.icon_img) : null,
      stableId: d.id || null,
      verified: false,
      source: "direct_probe",
    };
  } catch {
    return null;
  }
}

const IGNORED_LINKTREE_PATHS = [
  "linktr.ee",
  "linktree",
  "instagram.com/linktr",
  "twitter.com/linktr",
  "x.com/linktr",
  "tiktok.com/@linktr",
  "facebook.com/linktr",
  "linkedin.com/company/linktree",
  "youtube.com/channel/uc8",
  "w3.org",
  "schema.org",
  "googleapis.com",
  "gstatic.com",
  "cloudflare.com",
  "cookiebot.com",
  "onetrust.com",
];

async function probeLinktree(
  handle: string,
  explicitUrl?: string | null
): Promise<{
  profile: DiscoveredPlatformProfile | null;
  discoveredLinks: DiscoveredPlatformProfile[];
  externalWebsites: string[];
}> {
  const targetUrl =
    explicitUrl && /linktr\.ee\//i.test(explicitUrl)
      ? explicitUrl
      : `https://linktr.ee/${encodeURIComponent(handle)}`;

  try {
    const res = await fetchWithTimeout(targetUrl, BROWSER_UA, 6000);
    if (!res.ok) return { profile: null, discoveredLinks: [], externalWebsites: [] };

    const html = await res.text();
    const ogTitle = extractMeta(html, "og:title");
    if (!ogTitle || /page not found|linktree\s*\|\s*the only link/i.test(ogTitle)) {
      return { profile: null, discoveredLinks: [], externalWebsites: [] };
    }

    const ogDesc = extractMeta(html, "og:description");
    const ogImage = extractMeta(html, "og:image");
    const displayName = ogTitle.replace(/\s*\|\s*Linktree.*$/i, "").trim() || handle;

    const profile: DiscoveredPlatformProfile = {
      platform: "linktree",
      label: "Linktree",
      handle,
      url: targetUrl,
      status: "found",
      displayName,
      statsText: "Official Link Hub",
      joinedText: null,
      bio: ogDesc?.slice(0, 180) || null,
      avatarUrl: ogImage,
      stableId: null,
      verified: false,
      source: "direct_probe",
    };

    // Extract social links explicitly listed on the user's Linktree
    const rawMatches =
      html.match(
        /https?:\/\/(?:www\.)?(?:linkedin\.com\/(?:in|company)\/[a-zA-Z0-9._-]+|x\.com\/[a-zA-Z0-9._-]+|twitter\.com\/[a-zA-Z0-9._-]+|github\.com\/[a-zA-Z0-9._-]+|instagram\.com\/[a-zA-Z0-9._-]+|tiktok\.com\/@[a-zA-Z0-9._-]+|youtube\.com\/@[a-zA-Z0-9._-]+|facebook\.com\/[a-zA-Z0-9._-]+|t\.me\/[a-zA-Z0-9._-]+)/gi
      ) || [];

    const seen = new Set<string>();
    const discoveredLinks: DiscoveredPlatformProfile[] = [];
    const externalWebsites: string[] = [];

    for (const raw of rawMatches) {
      const cleanUrl = raw.replace(/[\\"'<>),.;]+$/, "");
      const lower = cleanUrl.toLowerCase();
      if (IGNORED_LINKTREE_PATHS.some((bad) => lower.includes(bad))) continue;
      if (seen.has(lower)) continue;
      seen.add(lower);

      let pType: DiscoveredPlatformType | null = null;
      let extractedHandle = handle;

      try {
        const u = new URL(cleanUrl);
        const h = u.hostname.toLowerCase();
        const segs = u.pathname.split("/").filter(Boolean);
        if (h.includes("linkedin.com")) {
          pType = "linkedin";
          extractedHandle = segs[1] || segs[0] || handle;
        } else if (h.includes("twitter.com") || h.includes("x.com")) {
          pType = "x";
          extractedHandle = (segs[0] || handle).replace(/^@/, "");
        } else if (h.includes("github.com")) {
          pType = "github";
          extractedHandle = segs[0] || handle;
        } else if (h.includes("instagram.com")) {
          pType = "instagram";
          extractedHandle = segs[0] || handle;
        } else if (h.includes("tiktok.com")) {
          pType = "tiktok";
          extractedHandle = (segs[0] || handle).replace(/^@/, "");
        } else if (h.includes("youtube.com")) {
          pType = "youtube";
          extractedHandle = (segs[0] || handle).replace(/^@/, "");
        } else if (h.includes("facebook.com")) {
          pType = "facebook";
          extractedHandle = segs[0] || handle;
        } else if (h === "t.me") {
          pType = "telegram";
          extractedHandle = segs[0] || handle;
        }
      } catch {
        continue;
      }

      if (!pType) continue;
      if (["share", "intent", "sharer", "home", "explore", "login", "signup", "privacy", "terms"].includes(extractedHandle.toLowerCase())) {
        continue;
      }

      discoveredLinks.push({
        platform: pType,
        label: platformDisplayLabel(pType),
        handle: extractedHandle,
        url: cleanUrl,
        status: "linked",
        displayName,
        statsText: "Linked via Linktree",
        joinedText: null,
        bio: null,
        avatarUrl: null,
        stableId: null,
        verified: false,
        source: "bio_or_linktree",
      });
    }

    return { profile, discoveredLinks, externalWebsites };
  } catch {
    return { profile: null, discoveredLinks: [], externalWebsites: [] };
  }
}

export async function discoverAssociatedProfiles(
  handle: string,
  primaryProbe: LiveSocialProbe
): Promise<CrossPlatformFootprint> {
  const cleanHandle = handle.trim().replace(/^@/, "").toLowerCase();

  // Probe all remaining platforms in parallel
  const [igProbe, ttProbe, ytProbe, ghRes, rdProfile] = await Promise.all([
    primaryProbe.platform === "instagram"
      ? Promise.resolve(primaryProbe)
      : probeInstagram(cleanHandle, `https://www.instagram.com/${cleanHandle}/`),
    primaryProbe.platform === "tiktok"
      ? Promise.resolve(primaryProbe)
      : probeTikTok(cleanHandle, `https://www.tiktok.com/@${cleanHandle}`),
    primaryProbe.platform === "youtube"
      ? Promise.resolve(primaryProbe)
      : probeYouTube(cleanHandle, `https://www.youtube.com/@${cleanHandle}`),
    probeGitHub(cleanHandle),
    probeReddit(cleanHandle),
  ]);

  // Also check Linktree (using GitHub's blog link if it points to linktr.ee, or direct linktr.ee/<handle>)
  const linktreeRes = await probeLinktree(cleanHandle, ghRes.blogUrl);

  const byPlatform = new Map<string, DiscoveredPlatformProfile>();

  const addProbeIfActive = (p: LiveSocialProbe) => {
    if (p.accountStatus === "active" || p.accountStatus === "private") {
      byPlatform.set(p.platform, {
        platform: p.platform,
        label: platformDisplayLabel(p.platform),
        handle: p.handle,
        url: p.profileUrl,
        status: "found",
        displayName: p.displayName,
        statsText: formatProbeStats(p) || p.statusLabel,
        joinedText: p.joinedText,
        bio: p.bio,
        avatarUrl: p.avatarUrl,
        stableId: p.stableId,
        verified: p.verified,
        source: "direct_probe",
      });
    }
  };

  addProbeIfActive(igProbe);
  addProbeIfActive(ttProbe);
  addProbeIfActive(ytProbe);

  if (ghRes.profile) byPlatform.set("github", ghRes.profile);
  if (rdProfile) byPlatform.set("reddit", rdProfile);
  if (linktreeRes.profile) byPlatform.set("linktree", linktreeRes.profile);

  for (const linked of linktreeRes.discoveredLinks) {
    if (!byPlatform.has(linked.platform)) {
      byPlatform.set(linked.platform, linked);
    }
  }

  // Collect external websites mentioned in GitHub blog or bios
  const websiteSet = new Set<string>(linktreeRes.externalWebsites);
  if (ghRes.blogUrl && !/linktr\.ee|github\.com|instagram\.com|tiktok\.com|youtube\.com|linkedin\.com|twitter\.com|x\.com/i.test(ghRes.blogUrl)) {
    websiteSet.add(ghRes.blogUrl);
  }
  for (const p of byPlatform.values()) {
    const bioUrls = (p.bio || "").match(/https?:\/\/[^\s<>()\[\]"']+/gi) || [];
    for (const u of bioUrls) {
      if (!/instagram\.com|tiktok\.com|youtube\.com|youtu\.be|linktr\.ee/i.test(u)) {
        websiteSet.add(u.replace(/[.,!?;:]+$/, ""));
      }
    }
  }

  const associatedProfiles = Array.from(byPlatform.values());

  // Compute oldest verified creation date across platforms (e.g. GitHub / Reddit / YouTube)
  let oldestVerifiedDate: string | null = null;
  for (const p of associatedProfiles) {
    if (p.joinedText) {
      const dt = new Date(p.joinedText);
      if (!Number.isNaN(dt.getTime())) {
        const iso = dt.toISOString().slice(0, 10);
        if (!oldestVerifiedDate || iso < oldestVerifiedDate) {
          oldestVerifiedDate = iso;
        }
      }
    }
  }

  // Count how many discovered profiles share name tokens with primary or GitHub display name
  const nameTokens = new Set(
    [primaryProbe.displayName, ghRes.profile?.displayName]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
  let consistentNameCount = 0;
  for (const p of associatedProfiles) {
    if (!p.displayName) continue;
    const lower = p.displayName.toLowerCase();
    for (const tok of nameTokens) {
      if (lower.includes(tok)) {
        consistentNameCount += 1;
        break;
      }
    }
  }

  return {
    associatedProfiles,
    linkedWebsites: Array.from(websiteSet).slice(0, 5),
    oldestVerifiedDate,
    platformsFoundCount: associatedProfiles.length,
    consistentNameCount,
  };
}
