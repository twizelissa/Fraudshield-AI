import { NextRequest, NextResponse } from "next/server";
import { discoverAssociatedProfiles, parseSocialInput, probeSocialAccount, SocialPlatform } from "@/lib/social-check";
import {
  addReportedSocialChange,
  createScamCheck,
  listScamReports,
  upsertSocialAccountSnapshot,
} from "@/lib/storage";
import { getCurrentUser } from "@/lib/auth";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      query?: string;
      platform?: SocialPlatform | "";
    };

    const parsed = parseSocialInput(body.query || "", body.platform);
    if (!parsed) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Enter a valid TikTok, Instagram, or YouTube profile URL or @username (e.g. @handle or https://youtube.com/@channel).",
        },
        { status: 400 }
      );
    }

    const currentUser = await getCurrentUser(req);
    const [probe, allReports] = await Promise.all([
      probeSocialAccount(parsed.platform, parsed.handle, parsed.profileUrl),
      listScamReports({ take: 200 }).catch(() => []),
    ]);

    const [{ record, newlyDetectedChanges }, footprint] = await Promise.all([
      upsertSocialAccountSnapshot(probe),
      discoverAssociatedProfiles(parsed.handle, probe),
    ]);

    const handleLower = record.handle.toLowerCase();
    const matchingReports = allReports
      .filter((r) => {
        const msg = r.reportedMessage.toLowerCase();
        return (
          msg.includes(`@${handleLower}`) ||
          msg.includes(`/${handleLower}`) ||
          (handleLower.length >= 5 && msg.includes(handleLower))
        );
      })
      .slice(0, 5);

    // Compute clear Account Risk Score & Signals
    let riskScore = 15;
    const signals: string[] = [];
    const recommendations: string[] = [];

    if (matchingReports.length > 0) {
      riskScore += Math.min(50, matchingReports.length * 25);
      signals.push(
        `Matched ${matchingReports.length} verified community scam report${matchingReports.length > 1 ? "s" : ""} referencing @${record.handle}.`
      );
      recommendations.push("Do not send money, crypto, or personal info to this account.");
    }

    if (record.changeCount >= 2) {
      riskScore += 35;
      signals.push(
        `Account has ${record.changeCount} tracked username/identity changes — frequent renames are a classic hijacked-account scam tactic.`
      );
      recommendations.push("Verify the person's identity via an official website or video call before trusting offers.");
    } else if (record.changeCount === 1) {
      riskScore += 18;
      signals.push("Account has 1 tracked username or display-name change in FraudShield history.");
    }

    if (probe.accountStatus === "not_found") {
      riskScore += 25;
      signals.push("Profile currently returns Not Found — it may have been banned, deleted, or recently renamed.");
    } else if (probe.verified) {
      riskScore = Math.max(5, riskScore - 10);
      signals.push("Account carries an official platform verification badge.");
    }

    if (/(official|support|helpdesk|crypto|invest|giveaway|grant|scholarship|fx|forex|vip|bot|pay|cashapp|momo)/i.test(handleLower)) {
      riskScore += 18;
      signals.push("Username contains high-risk impersonation or financial-lure keywords.");
    }

    if (footprint.platformsFoundCount >= 3) {
      riskScore = Math.max(5, riskScore - 8);
      const names = footprint.associatedProfiles.map((p) => p.label).join(", ");
      signals.push(
        `Cross-platform presence verified across ${footprint.platformsFoundCount} platforms (${names})${footprint.oldestVerifiedDate ? `, with verified history dating back to ${footprint.oldestVerifiedDate}` : ""}.`
      );
    } else if (footprint.platformsFoundCount <= 1 && probe.accountStatus !== "active") {
      riskScore += 10;
      signals.push("No corroborating profiles found under this username on other major social platforms.");
    }

    if (signals.length === 0) {
      signals.push(
        `No tracked handle changes or community scam reports found for @${record.handle} on ${parsed.platform}.`
      );
    }

    if (recommendations.length === 0) {
      if (parsed.platform === "instagram") {
        recommendations.push(
          "In the Instagram app, tap ⋯ → About this account → Former usernames to confirm Instagram's internal rename count."
        );
      } else if (parsed.platform === "tiktok") {
        recommendations.push(
          "Check older videos and comments to confirm the creator matches the current username and bio links."
        );
      } else {
        recommendations.push(
          "Check the YouTube channel's About tab for join date and verify official links before engaging with offers."
        );
      }
      recommendations.push("Never pay upfront fees or send cryptocurrency to a social media DM.");
    }

    riskScore = Math.max(5, Math.min(96, riskScore));
    const riskLevel: "Low Risk" | "Medium Risk" | "High Risk" =
      riskScore <= 30 ? "Low Risk" : riskScore <= 65 ? "Medium Risk" : "High Risk";

    const summary =
      matchingReports.length > 0
        ? `@${record.handle} on ${parsed.platform} matches ${matchingReports.length} community scam report(s) and should be treated as high risk.`
        : record.changeCount > 0
          ? `@${record.handle} (${parsed.platform}) has ${record.changeCount} tracked identity/username change(s) in FraudShield. Verify carefully before sending money.`
          : `@${record.handle} (${parsed.platform}) is ${probe.statusLabel}. Found ${footprint.platformsFoundCount} associated profile${footprint.platformsFoundCount === 1 ? "" : "s"} across social platforms${footprint.oldestVerifiedDate ? ` (oldest verified since ${footprint.oldestVerifiedDate})` : ""} with 0 tracked handle changes and 0 scam reports.`;

    // Log into scam_checks so it counts toward user history & Admin tries
    try {
      await createScamCheck({
        inputText: `Social check (${parsed.platform}): @${record.handle}`,
        selectedType: parsed.platform,
        riskScore,
        riskLevel,
        scamCategory: riskLevel === "High Risk" ? "Romance/social scam" : "General suspicious message",
        summary,
        warningSigns: signals,
        recommendedActions: recommendations,
        confidenceLevel: probe.stableId || matchingReports.length > 0 ? "High" : "Medium",
        sources: [parsed.profileUrl],
        disclaimer:
          "Social platforms hide some private rename logs behind in-app menus. Combine FraudShield checks with in-app About-this-account checks.",
        hasImage: false,
        userEmail: currentUser?.email ?? null,
      });
    } catch {
      // Non-blocking
    }

    return NextResponse.json({
      success: true,
      data: {
        probe,
        record,
        footprint,
        newlyDetectedChanges,
        matchingReports,
        riskScore,
        riskLevel,
        summary,
        signals,
        recommendations,
      },
    });
  } catch (error) {
    console.error("Social account check error:", error);
    return NextResponse.json(
      { success: false, error: "Could not check this social account. Try again." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Sign in to log a former username sighting." },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      platform?: SocialPlatform;
      handle?: string;
      previousHandle?: string;
      note?: string;
    };

    if (
      !body.platform ||
      !["tiktok", "instagram", "youtube"].includes(body.platform) ||
      !body.handle?.trim() ||
      !body.previousHandle?.trim()
    ) {
      return NextResponse.json(
        { success: false, error: "Provide the platform, current handle, and previous username." },
        { status: 400 }
      );
    }

    const updated = await addReportedSocialChange({
      platform: body.platform,
      handle: body.handle,
      previousHandle: body.previousHandle,
      note: body.note,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Previous handle must be different from the current handle." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("Log social handle change error:", error);
    return NextResponse.json(
      { success: false, error: "Could not record username change." },
      { status: 500 }
    );
  }
}
