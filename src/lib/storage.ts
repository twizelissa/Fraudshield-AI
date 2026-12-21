import crypto from "crypto";
import { prisma } from "@/lib/db";
import { getSupabaseAdminClient, isSupabaseStorageConfigured } from "@/lib/supabase/admin";
import { getGoogleDriveStatus } from "@/lib/google-drive";
import { DomainAgeInfo } from "@/types/fraudshield";
import { LiveSocialProbe, SocialChangeEntry, SocialPlatform } from "@/lib/social-check";

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

export interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  provider: string;
  role: string;
  createdAt: string;
}

export interface StoredScamReport {
  id: string;
  reportedMessage: string;
  category: string | null;
  country: string | null;
  userEmail: string | null;
  imageUrl: string | null;
  driveFileId: string | null;
  upvotes: number;
  status: string;
  createdAt: string;
}

export interface StoredScamCheckSummary {
  id: string;
  inputText: string;
  riskScore: number;
  riskLevel: string;
  scamCategory: string;
  hasImage: boolean;
  imageUrl: string | null;
  driveFileId: string | null;
  extractedText: string | null;
  confidenceLevel: string;
  createdAt: string;
}

export interface StoredScamCheckDetail extends StoredScamCheckSummary {
  selectedType: string | null;
  summary: string;
  warningSigns: string[];
  recommendedActions: string[];
  sources: string[];
  disclaimer: string;
  visualIndicators: string[];
  decisivenessFactor: string | null;
  userEmail: string | null;
  domainChecks: DomainAgeInfo[];
}

export interface StoredContactMessage {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: string;
  createdAt: string;
}

export function getStorageStatus() {
  const supabaseConfigured = isSupabaseStorageConfigured();
  return {
    mainDatabase: supabaseConfigured ? ("supabase" as const) : ("sqlite-fallback" as const),
    supabaseConfigured,
    googleDrive: getGoogleDriveStatus(),
  };
}

// ============================================================================
// USERS (Supabase primary -> Prisma SQLite fallback)
// ============================================================================

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const normalized = email.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("users")
      .select("*")
      .eq("email", normalized)
      .maybeSingle();
    if (!error && data) {
      return {
        id: data.id,
        email: data.email,
        fullName: data.full_name,
        passwordHash: data.password_hash ?? null,
        avatarUrl: data.avatar_url ?? null,
        provider: data.provider || "email",
        role: data.role || "user",
        createdAt: data.created_at,
      };
    }
    if (!error) return null;
    console.warn("Supabase findUserByEmail fallback:", error.message);
  }

  const row = await prisma.user.findUnique({ where: { email: normalized } });
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    passwordHash: row.passwordHash,
    avatarUrl: row.avatarUrl ?? null,
    provider: row.provider,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createUser(input: {
  email: string;
  fullName: string;
  passwordHash?: string | null;
  avatarUrl?: string | null;
  provider: string;
  role: string;
}): Promise<StoredUser> {
  const normalized = input.email.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const id = newId("usr");
    const { data, error } = await sb
      .from("users")
      .insert({
        id,
        email: normalized,
        full_name: input.fullName,
        password_hash: input.passwordHash ?? null,
        avatar_url: input.avatarUrl ?? null,
        provider: input.provider,
        role: input.role,
      })
      .select("*")
      .single();

    if (!error && data) {
      return {
        id: data.id,
        email: data.email,
        fullName: data.full_name,
        passwordHash: data.password_hash ?? null,
        avatarUrl: data.avatar_url ?? null,
        provider: data.provider,
        role: data.role,
        createdAt: data.created_at,
      };
    }
    if (error) {
      console.warn("Supabase createUser fallback:", error.message);
    }
  }

  const created = await prisma.user.create({
    data: {
      email: normalized,
      fullName: input.fullName,
      passwordHash: input.passwordHash ?? null,
      avatarUrl: input.avatarUrl ?? null,
      provider: input.provider,
      role: input.role,
    },
  });

  return {
    id: created.id,
    email: created.email,
    fullName: created.fullName,
    passwordHash: created.passwordHash,
    avatarUrl: created.avatarUrl ?? null,
    provider: created.provider,
    role: created.role,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function upsertOAuthUser(input: {
  email: string;
  fullName: string;
  provider: string;
  role: string;
  avatarUrl?: string | null;
}): Promise<StoredUser> {
  const normalized = input.email.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const existing = await findUserByEmail(normalized);
    if (existing) {
      const { data, error } = await sb
        .from("users")
        .update({ full_name: input.fullName, role: input.role, ...(input.avatarUrl ? { avatar_url: input.avatarUrl } : {}) })
        .eq("email", normalized)
        .select("*")
        .single();
      if (!error && data) {
        return {
          id: data.id,
          email: data.email,
          fullName: data.full_name,
          passwordHash: data.password_hash ?? null,
          avatarUrl: data.avatar_url ?? null,
          provider: data.provider,
          role: data.role,
          createdAt: data.created_at,
        };
      }
    } else {
      return createUser({
        email: normalized,
        fullName: input.fullName,
        passwordHash: null,
        avatarUrl: input.avatarUrl ?? null,
        provider: input.provider,
        role: input.role,
      });
    }
  }

  const dbUser = await prisma.user.upsert({
    where: { email: normalized },
    update: { fullName: input.fullName, role: input.role, ...(input.avatarUrl ? { avatarUrl: input.avatarUrl } : {}) },
    create: {
      email: normalized,
      fullName: input.fullName,
      avatarUrl: input.avatarUrl ?? null,
      provider: input.provider,
      role: input.role,
    },
  });

  return {
    id: dbUser.id,
    email: dbUser.email,
    fullName: dbUser.fullName,
    passwordHash: dbUser.passwordHash,
    avatarUrl: dbUser.avatarUrl ?? null,
    provider: dbUser.provider,
    role: dbUser.role,
    createdAt: dbUser.createdAt.toISOString(),
  };
}

// ============================================================================
// SCAM CHECKS (Supabase primary -> Prisma SQLite fallback)
// ============================================================================

export async function countScamChecks(): Promise<number> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { count, error } = await sb
      .from("scam_checks")
      .select("id", { count: "exact", head: true });
    if (!error && typeof count === "number") return count;
  }
  return prisma.scamCheck.count().catch(() => 0);
}

export async function countImageScamChecks(): Promise<number> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { count, error } = await sb
      .from("scam_checks")
      .select("id", { count: "exact", head: true })
      .eq("has_image", true);
    if (!error && typeof count === "number") return count;
  }
  return prisma.scamCheck.count({ where: { hasImage: true } }).catch(() => 0);
}

export async function listHighRiskScamChecks(
  take = 6
): Promise<Array<{ inputText: string; scamCategory: string; extractedText: string | null }>> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("scam_checks")
      .select("input_text, scam_category, extracted_text")
      .gte("risk_score", 70)
      .order("created_at", { ascending: false })
      .limit(take);
    if (!error && data) {
      return data.map((r) => ({
        inputText: r.input_text,
        scamCategory: r.scam_category,
        extractedText: r.extracted_text ?? null,
      }));
    }
  }

  return prisma.scamCheck
    .findMany({
      take,
      where: { riskScore: { gte: 70 } },
      orderBy: { createdAt: "desc" },
      select: { inputText: true, scamCategory: true, extractedText: true },
    })
    .catch(() => []);
}

export async function listRecentScamChecks(take = 40): Promise<StoredScamCheckSummary[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("scam_checks")
      .select(
        "id, input_text, risk_score, risk_level, scam_category, has_image, image_url, drive_file_id, extracted_text, confidence_level, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(take);
    if (!error && data) {
      return data.map((r) => ({
        id: r.id,
        inputText: r.input_text,
        riskScore: r.risk_score,
        riskLevel: r.risk_level,
        scamCategory: r.scam_category,
        hasImage: Boolean(r.has_image),
        imageUrl: r.image_url ?? null,
        driveFileId: r.drive_file_id ?? null,
        extractedText: r.extracted_text ?? null,
        confidenceLevel: r.confidence_level,
        createdAt: r.created_at,
      }));
    }
  }

  const rows = await prisma.scamCheck.findMany({
    orderBy: { createdAt: "desc" },
    take,
  });

  return rows.map((r) => ({
    id: r.id,
    inputText: r.inputText,
    riskScore: r.riskScore,
    riskLevel: r.riskLevel,
    scamCategory: r.scamCategory,
    hasImage: r.hasImage,
    imageUrl: r.imageUrl ?? null,
    driveFileId: r.driveFileId ?? null,
    extractedText: r.extractedText ?? null,
    confidenceLevel: r.confidenceLevel,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createScamCheck(input: {
  inputText: string;
  selectedType: string | null;
  riskScore: number;
  riskLevel: string;
  scamCategory: string;
  summary: string;
  warningSigns: string[];
  recommendedActions: string[];
  confidenceLevel: string;
  sources: string[];
  disclaimer: string;
  hasImage: boolean;
  imageUrl?: string | null;
  driveFileId?: string | null;
  extractedText?: string | null;
  visualIndicators?: string[];
  decisivenessFactor?: string | null;
  userEmail?: string | null;
  domainChecks?: DomainAgeInfo[];
}): Promise<string> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const id = newId("chk");
    const { data, error } = await sb
      .from("scam_checks")
      .insert({
        id,
        input_text: input.inputText,
        selected_type: input.selectedType,
        risk_score: input.riskScore,
        risk_level: input.riskLevel,
        scam_category: input.scamCategory,
        summary: input.summary,
        warning_signs: input.warningSigns,
        recommended_actions: input.recommendedActions,
        confidence_level: input.confidenceLevel,
        sources: input.sources,
        disclaimer: input.disclaimer,
        has_image: input.hasImage,
        image_url: input.imageUrl ?? null,
        drive_file_id: input.driveFileId ?? null,
        extracted_text: input.extractedText ?? null,
        visual_indicators: input.visualIndicators ?? [],
        decisiveness_factor: input.decisivenessFactor ?? null,
        user_email: input.userEmail ? input.userEmail.trim().toLowerCase() : null,
        domain_checks: input.domainChecks ?? [],
      })
      .select("id")
      .single();

    if (!error && data?.id) {
      return data.id;
    }
    if (error) {
      console.warn("Supabase createScamCheck fallback:", error.message);
    }
  }

  const record = await prisma.scamCheck.create({
    data: {
      inputText: input.inputText,
      selectedType: input.selectedType,
      riskScore: input.riskScore,
      riskLevel: input.riskLevel,
      scamCategory: input.scamCategory,
      summary: input.summary,
      warningSigns: JSON.stringify(input.warningSigns),
      recommendedActions: JSON.stringify(input.recommendedActions),
      confidenceLevel: input.confidenceLevel,
      sources: JSON.stringify(input.sources),
      disclaimer: input.disclaimer,
      hasImage: input.hasImage,
      imageUrl: input.imageUrl ?? null,
      driveFileId: input.driveFileId ?? null,
      extractedText: input.extractedText ?? null,
      visualIndicators: JSON.stringify(input.visualIndicators ?? []),
      decisivenessFactor: input.decisivenessFactor ?? null,
      userEmail: input.userEmail ? input.userEmail.trim().toLowerCase() : null,
      domainChecks: JSON.stringify(input.domainChecks ?? []),
    },
  });

  return record.id;
}

function parseDomainChecks(val: unknown): DomainAgeInfo[] {
  if (Array.isArray(val)) return val as DomainAgeInfo[];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as DomainAgeInfo[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v));
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map((v) => String(v)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function listUserScamChecks(
  userEmail: string,
  take = 40
): Promise<StoredScamCheckDetail[]> {
  const normalized = userEmail.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("scam_checks")
      .select("*")
      .eq("user_email", normalized)
      .order("created_at", { ascending: false })
      .limit(take);

    if (!error && data) {
      return data.map((r) => ({
        id: r.id,
        inputText: r.input_text,
        selectedType: r.selected_type ?? null,
        riskScore: r.risk_score,
        riskLevel: r.risk_level,
        scamCategory: r.scam_category,
        summary: r.summary,
        warningSigns: parseJsonStringArray(r.warning_signs),
        recommendedActions: parseJsonStringArray(r.recommended_actions),
        confidenceLevel: r.confidence_level,
        sources: parseJsonStringArray(r.sources),
        disclaimer: r.disclaimer,
        hasImage: Boolean(r.has_image),
        imageUrl: r.image_url ?? null,
        driveFileId: r.drive_file_id ?? null,
        extractedText: r.extracted_text ?? null,
        visualIndicators: parseJsonStringArray(r.visual_indicators),
        decisivenessFactor: r.decisiveness_factor ?? null,
        userEmail: r.user_email ?? null,
        domainChecks: parseDomainChecks(r.domain_checks),
        createdAt: r.created_at,
      }));
    }
  }

  const rows = await prisma.scamCheck
    .findMany({
      where: { userEmail: normalized },
      orderBy: { createdAt: "desc" },
      take,
    })
    .catch(() => []);

  return rows.map((r) => ({
    id: r.id,
    inputText: r.inputText,
    selectedType: r.selectedType ?? null,
    riskScore: r.riskScore,
    riskLevel: r.riskLevel,
    scamCategory: r.scamCategory,
    summary: r.summary,
    warningSigns: parseJsonStringArray(r.warningSigns),
    recommendedActions: parseJsonStringArray(r.recommendedActions),
    confidenceLevel: r.confidenceLevel,
    sources: parseJsonStringArray(r.sources),
    disclaimer: r.disclaimer,
    hasImage: r.hasImage,
    imageUrl: r.imageUrl ?? null,
    driveFileId: r.driveFileId ?? null,
    extractedText: r.extractedText ?? null,
    visualIndicators: parseJsonStringArray(r.visualIndicators),
    decisivenessFactor: r.decisivenessFactor ?? null,
    userEmail: r.userEmail ?? null,
    domainChecks: parseDomainChecks(r.domainChecks),
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function deleteUserScamCheck(id: string, userEmail: string): Promise<boolean> {
  const normalized = userEmail.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from("scam_checks")
      .delete()
      .eq("id", id)
      .eq("user_email", normalized);
    if (!error) return true;
  }

  try {
    await prisma.scamCheck.deleteMany({
      where: { id, userEmail: normalized },
    });
    return true;
  } catch {
    return false;
  }
}

export async function scamCheckExists(id: string): Promise<boolean> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("scam_checks")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (!error) return Boolean(data);
  }
  const row = await prisma.scamCheck.findUnique({ where: { id }, select: { id: true } });
  return Boolean(row);
}

// ============================================================================
// SCAM REPORTS (Supabase primary -> Prisma SQLite fallback)
// ============================================================================

export async function countScamReports(): Promise<number> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { count, error } = await sb
      .from("scam_reports")
      .select("id", { count: "exact", head: true });
    if (!error && typeof count === "number") return count;
  }
  return prisma.scamReport.count().catch(() => 0);
}

export async function listScamReports(options?: {
  category?: string;
  take?: number;
}): Promise<StoredScamReport[]> {
  const take = options?.take ?? 200;
  const category = options?.category?.trim() || "";

  const sb = getSupabaseAdminClient();
  if (sb) {
    let query = sb
      .from("scam_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(take);

    if (category) {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (!error && data) {
      return data.map((r) => ({
        id: r.id,
        reportedMessage: r.reported_message,
        category: r.category ?? null,
        country: r.country ?? null,
        userEmail: r.user_email ?? null,
        imageUrl: r.image_url ?? null,
        driveFileId: r.drive_file_id ?? null,
        upvotes: Number(r.upvotes ?? 0),
        status: r.status || "verified",
        createdAt: r.created_at,
      }));
    }
    if (error) {
      console.warn("Supabase listScamReports fallback:", error.message);
    }
  }

  const rows = await prisma.scamReport.findMany({
    where: category ? { category: { equals: category } } : undefined,
    orderBy: { createdAt: "desc" },
    take,
  });

  return rows.map((r) => ({
    id: r.id,
    reportedMessage: r.reportedMessage,
    category: r.category,
    country: r.country,
    userEmail: r.userEmail,
    imageUrl: r.imageUrl ?? null,
    driveFileId: r.driveFileId ?? null,
    upvotes: r.upvotes,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createScamReport(input: {
  reportedMessage: string;
  category: string | null;
  country: string | null;
  userEmail: string | null;
  imageUrl?: string | null;
  driveFileId?: string | null;
}): Promise<StoredScamReport> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const id = newId("rep");
    const { data, error } = await sb
      .from("scam_reports")
      .insert({
        id,
        reported_message: input.reportedMessage,
        category: input.category,
        country: input.country,
        user_email: input.userEmail,
        image_url: input.imageUrl ?? null,
        drive_file_id: input.driveFileId ?? null,
        upvotes: 0,
        status: "verified",
      })
      .select("*")
      .single();

    if (!error && data) {
      return {
        id: data.id,
        reportedMessage: data.reported_message,
        category: data.category ?? null,
        country: data.country ?? null,
        userEmail: data.user_email ?? null,
        imageUrl: data.image_url ?? null,
        driveFileId: data.drive_file_id ?? null,
        upvotes: Number(data.upvotes ?? 0),
        status: data.status || "verified",
        createdAt: data.created_at,
      };
    }
    if (error) {
      console.warn("Supabase createScamReport fallback:", error.message);
    }
  }

  const created = await prisma.scamReport.create({
    data: {
      reportedMessage: input.reportedMessage,
      category: input.category,
      country: input.country,
      userEmail: input.userEmail,
      imageUrl: input.imageUrl ?? null,
      driveFileId: input.driveFileId ?? null,
    },
  });

  return {
    id: created.id,
    reportedMessage: created.reportedMessage,
    category: created.category,
    country: created.country,
    userEmail: created.userEmail,
    imageUrl: created.imageUrl ?? null,
    driveFileId: created.driveFileId ?? null,
    upvotes: created.upvotes,
    status: created.status,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function deleteScamReport(id: string): Promise<void> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from("scam_reports").delete().eq("id", id);
    if (!error) return;
    console.warn("Supabase deleteScamReport fallback:", error.message);
  }
  await prisma.scamReport.delete({ where: { id } });
}

export async function adjustScamReportUpvotes(
  id: string,
  delta: 1 | -1
): Promise<{ id: string; upvotes: number } | null> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data: existing, error: fetchErr } = await sb
      .from("scam_reports")
      .select("id, upvotes")
      .eq("id", id)
      .maybeSingle();

    if (!fetchErr) {
      if (!existing) return null;
      const next = Math.max(0, Number(existing.upvotes ?? 0) + delta);
      const { data: updated, error: updateErr } = await sb
        .from("scam_reports")
        .update({ upvotes: next })
        .eq("id", id)
        .select("id, upvotes")
        .single();
      if (!updateErr && updated) {
        return { id: updated.id, upvotes: Number(updated.upvotes) };
      }
    }
  }

  const existing = await prisma.scamReport.findUnique({ where: { id } });
  if (!existing) return null;
  const nextUpvotes = Math.max(0, (existing.upvotes || 0) + delta);
  const updated = await prisma.scamReport.update({
    where: { id },
    data: { upvotes: nextUpvotes },
    select: { id: true, upvotes: true },
  });
  return updated;
}

// ============================================================================
// FEEDBACK & CONTACT MESSAGES (Supabase primary -> Prisma SQLite fallback)
// ============================================================================

export async function createFeedback(input: {
  scamCheckId: string;
  userRating: 0 | 1;
  userComment?: string | null;
}): Promise<void> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb.from("feedback").insert({
      id: newId("fbk"),
      scam_check_id: input.scamCheckId,
      user_rating: input.userRating,
      user_comment: input.userComment ?? null,
    });
    if (!error) return;
    console.warn("Supabase createFeedback fallback:", error.message);
  }

  await prisma.feedback.create({
    data: {
      scamCheckId: input.scamCheckId,
      userRating: input.userRating,
      userComment: input.userComment ?? null,
    },
  });
}

export async function createContactMessage(input: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): Promise<StoredContactMessage> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const id = newId("msg");
    const { data, error } = await sb
      .from("contact_messages")
      .insert({
        id,
        name: input.name,
        email: input.email,
        topic: input.topic,
        message: input.message,
        status: "new",
      })
      .select("*")
      .single();

    if (!error && data) {
      return {
        id: data.id,
        name: data.name,
        email: data.email,
        topic: data.topic,
        message: data.message,
        status: data.status || "new",
        createdAt: data.created_at,
      };
    }
    if (error) {
      console.warn("Supabase createContactMessage fallback:", error.message);
    }
  }

  const saved = await prisma.contactMessage.create({
    data: input,
  });

  return {
    id: saved.id,
    name: saved.name,
    email: saved.email,
    topic: saved.topic,
    message: saved.message,
    status: saved.status,
    createdAt: saved.createdAt.toISOString(),
  };
}

export async function listContactMessages(take = 100): Promise<StoredContactMessage[]> {
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(take);
    if (!error && data) {
      return data.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        topic: r.topic,
        message: r.message,
        status: r.status || "new",
        createdAt: r.created_at,
      }));
    }
  }

  const rows = await prisma.contactMessage.findMany({
    orderBy: { createdAt: "desc" },
    take,
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    topic: r.topic,
    message: r.message,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));
}


export interface AdminAccountStats {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  provider: string;
  role: string;
  createdAt: string;
  scanTries: number;
  highRiskTries: number;
  imageScans: number;
  reportsCount: number;
  lastScanAt: string | null;
}

export async function listAdminAccountsWithStats(): Promise<{
  accounts: AdminAccountStats[];
  totalScanTries: number;
  guestScanTries: number;
}> {
  const sb = getSupabaseAdminClient();
  let usersList: StoredUser[] = [];
  let checksList: Array<{
    userEmail: string | null;
    riskScore: number;
    hasImage: boolean;
    createdAt: string;
  }> = [];
  let reportsList: Array<{ userEmail: string | null }> = [];

  if (sb) {
    const [uRes, cRes, rRes] = await Promise.all([
      sb.from("users").select("*").order("created_at", { ascending: false }).limit(200),
      sb
        .from("scam_checks")
        .select("user_email, risk_score, has_image, created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
      sb.from("scam_reports").select("user_email").limit(1000),
    ]);

    if (!uRes.error && uRes.data) {
      usersList = uRes.data.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.full_name,
        passwordHash: null,
        avatarUrl: u.avatar_url ?? null,
        provider: u.provider || "email",
        role: u.role || "user",
        createdAt: u.created_at,
      }));
    }
    if (!cRes.error && cRes.data) {
      checksList = cRes.data.map((c) => ({
        userEmail: c.user_email ? String(c.user_email).toLowerCase() : null,
        riskScore: Number(c.risk_score) || 0,
        hasImage: Boolean(c.has_image),
        createdAt: c.created_at,
      }));
    }
    if (!rRes.error && rRes.data) {
      reportsList = rRes.data.map((r) => ({
        userEmail: r.user_email ? String(r.user_email).toLowerCase() : null,
      }));
    }
  } else {
    const [uRows, cRows, rRows] = await Promise.all([
      prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      prisma.scamCheck.findMany({
        orderBy: { createdAt: "desc" },
        take: 1000,
        select: { userEmail: true, riskScore: true, hasImage: true, createdAt: true },
      }),
      prisma.scamReport.findMany({
        take: 1000,
        select: { userEmail: true },
      }),
    ]);

    usersList = uRows.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      passwordHash: null,
      avatarUrl: u.avatarUrl ?? null,
      provider: u.provider,
      role: u.role,
      createdAt: u.createdAt.toISOString(),
    }));
    checksList = cRows.map((c) => ({
      userEmail: c.userEmail ? c.userEmail.toLowerCase() : null,
      riskScore: c.riskScore,
      hasImage: c.hasImage,
      createdAt: c.createdAt.toISOString(),
    }));
    reportsList = rRows.map((r) => ({
      userEmail: r.userEmail ? r.userEmail.toLowerCase() : null,
    }));
  }

  const checkAgg = new Map<
    string,
    { scanTries: number; highRiskTries: number; imageScans: number; lastScanAt: string | null }
  >();
  let guestScanTries = 0;

  for (const c of checksList) {
    if (!c.userEmail) {
      guestScanTries += 1;
      continue;
    }
    const prev = checkAgg.get(c.userEmail) || {
      scanTries: 0,
      highRiskTries: 0,
      imageScans: 0,
      lastScanAt: null,
    };
    prev.scanTries += 1;
    if (c.riskScore > 70) prev.highRiskTries += 1;
    if (c.hasImage) prev.imageScans += 1;
    if (!prev.lastScanAt || c.createdAt > prev.lastScanAt) {
      prev.lastScanAt = c.createdAt;
    }
    checkAgg.set(c.userEmail, prev);
  }

  const reportAgg = new Map<string, number>();
  for (const r of reportsList) {
    if (!r.userEmail) continue;
    reportAgg.set(r.userEmail, (reportAgg.get(r.userEmail) || 0) + 1);
  }

  const accounts: AdminAccountStats[] = usersList.map((u) => {
    const email = u.email.toLowerCase();
    const stats = checkAgg.get(email);
    return {
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      avatarUrl: u.avatarUrl,
      provider: u.provider,
      role: u.role,
      createdAt: u.createdAt,
      scanTries: stats?.scanTries ?? 0,
      highRiskTries: stats?.highRiskTries ?? 0,
      imageScans: stats?.imageScans ?? 0,
      reportsCount: reportAgg.get(email) ?? 0,
      lastScanAt: stats?.lastScanAt ?? null,
    };
  });

  // Sort by most active tries first, then newest joined
  accounts.sort((a, b) => b.scanTries - a.scanTries || b.createdAt.localeCompare(a.createdAt));

  return {
    accounts,
    totalScanTries: checksList.length,
    guestScanTries,
  };
}


// ============================================================================
// SOCIAL MEDIA ACCOUNT SNAPSHOTS & USERNAME CHANGE TRACKING
// ============================================================================

export interface SocialAccountRecord {
  id: string;
  platform: SocialPlatform;
  handle: string;
  stableId: string | null;
  displayName: string | null;
  accountStatus: string;
  verified: boolean;
  followersText: string | null;
  bio: string | null;
  avatarUrl: string | null;
  changeCount: number;
  changeHistory: SocialChangeEntry[];
  checkCount: number;
  firstSeenAt: string;
  lastCheckedAt: string;
}

function parseChangeHistory(val: unknown): SocialChangeEntry[] {
  if (Array.isArray(val)) return val as SocialChangeEntry[];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as SocialChangeEntry[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function upsertSocialAccountSnapshot(
  probe: LiveSocialProbe
): Promise<{ record: SocialAccountRecord; newlyDetectedChanges: SocialChangeEntry[] }> {
  const nowIso = new Date().toISOString();
  const handle = probe.handle.trim().toLowerCase();
  const sb = getSupabaseAdminClient();

  if (sb) {
    // 1. Find existing record by permanent stableId first (catches @handle renames!), else by (platform, handle)
    let existing: Record<string, unknown> | null = null;
    if (probe.stableId) {
      const { data } = await sb
        .from("social_account_snapshots")
        .select("*")
        .eq("platform", probe.platform)
        .eq("stable_id", probe.stableId)
        .maybeSingle();
      if (data) existing = data as Record<string, unknown>;
    }
    if (!existing) {
      const { data } = await sb
        .from("social_account_snapshots")
        .select("*")
        .eq("platform", probe.platform)
        .eq("handle", handle)
        .maybeSingle();
      if (data) existing = data as Record<string, unknown>;
    }

    if (existing) {
      const history = parseChangeHistory(existing.change_history);
      const newlyDetectedChanges: SocialChangeEntry[] = [];

      const prevHandle = String(existing.handle || "").toLowerCase();
      if (prevHandle && prevHandle !== handle) {
        newlyDetectedChanges.push({
          field: "handle",
          from: `@${prevHandle}`,
          to: `@${handle}`,
          detectedAt: nowIso,
        });
      }

      const prevName = existing.display_name ? String(existing.display_name) : null;
      if (prevName && probe.displayName && prevName !== probe.displayName) {
        newlyDetectedChanges.push({
          field: "display_name",
          from: prevName,
          to: probe.displayName,
          detectedAt: nowIso,
        });
      }

      const prevStatus = String(existing.account_status || "");
      if (
        prevStatus &&
        prevStatus !== probe.accountStatus &&
        probe.accountStatus !== "restricted" &&
        prevStatus !== "restricted"
      ) {
        newlyDetectedChanges.push({
          field: "status",
          from: prevStatus,
          to: probe.accountStatus,
          detectedAt: nowIso,
        });
      }

      const mergedHistory = [...newlyDetectedChanges, ...history].slice(0, 50);
      const nextChangeCount = Number(existing.change_count || 0) + newlyDetectedChanges.length;
      const nextCheckCount = Number(existing.check_count || 1) + 1;

      const { data: updated, error } = await sb
        .from("social_account_snapshots")
        .update({
          handle,
          stable_id: probe.stableId || (existing.stable_id as string | null) || null,
          display_name: probe.displayName || prevName,
          account_status: probe.accountStatus,
          verified: probe.verified || Boolean(existing.verified),
          followers_text: probe.followersText || (existing.followers_text as string | null) || null,
          bio: probe.bio || (existing.bio as string | null) || null,
          avatar_url: probe.avatarUrl || (existing.avatar_url as string | null) || null,
          change_count: nextChangeCount,
          change_history: mergedHistory,
          check_count: nextCheckCount,
          last_checked_at: nowIso,
        })
        .eq("id", String(existing.id))
        .select("*")
        .single();

      if (!error && updated) {
        return {
          newlyDetectedChanges,
          record: {
            id: updated.id,
            platform: updated.platform,
            handle: updated.handle,
            stableId: updated.stable_id ?? null,
            displayName: updated.display_name ?? null,
            accountStatus: updated.account_status,
            verified: Boolean(updated.verified),
            followersText: updated.followers_text ?? null,
            bio: updated.bio ?? null,
            avatarUrl: updated.avatar_url ?? null,
            changeCount: Number(updated.change_count || 0),
            changeHistory: parseChangeHistory(updated.change_history),
            checkCount: Number(updated.check_count || 1),
            firstSeenAt: updated.first_seen_at,
            lastCheckedAt: updated.last_checked_at,
          },
        };
      }
    } else {
      const id = newId("soc");
      const { data: inserted, error } = await sb
        .from("social_account_snapshots")
        .insert({
          id,
          platform: probe.platform,
          handle,
          stable_id: probe.stableId,
          display_name: probe.displayName,
          account_status: probe.accountStatus,
          verified: probe.verified,
          followers_text: probe.followersText,
          bio: probe.bio,
          avatar_url: probe.avatarUrl,
          change_count: 0,
          change_history: [],
          check_count: 1,
          first_seen_at: nowIso,
          last_checked_at: nowIso,
        })
        .select("*")
        .single();

      if (!error && inserted) {
        return {
          newlyDetectedChanges: [],
          record: {
            id: inserted.id,
            platform: inserted.platform,
            handle: inserted.handle,
            stableId: inserted.stable_id ?? null,
            displayName: inserted.display_name ?? null,
            accountStatus: inserted.account_status,
            verified: Boolean(inserted.verified),
            followersText: inserted.followers_text ?? null,
            bio: inserted.bio ?? null,
            avatarUrl: inserted.avatar_url ?? null,
            changeCount: 0,
            changeHistory: [],
            checkCount: 1,
            firstSeenAt: inserted.first_seen_at,
            lastCheckedAt: inserted.last_checked_at,
          },
        };
      }
    }
  }

  // Fallback when Supabase is not configured
  return {
    newlyDetectedChanges: [],
    record: {
      id: newId("soc"),
      platform: probe.platform,
      handle,
      stableId: probe.stableId,
      displayName: probe.displayName,
      accountStatus: probe.accountStatus,
      verified: probe.verified,
      followersText: probe.followersText,
      bio: probe.bio,
      avatarUrl: probe.avatarUrl,
      changeCount: 0,
      changeHistory: [],
      checkCount: 1,
      firstSeenAt: nowIso,
      lastCheckedAt: nowIso,
    },
  };
}

export async function addReportedSocialChange(input: {
  platform: SocialPlatform;
  handle: string;
  previousHandle: string;
  note?: string;
}): Promise<SocialAccountRecord | null> {
  const handle = input.handle.trim().replace(/^@/, "").toLowerCase();
  const prev = input.previousHandle.trim().replace(/^@/, "").toLowerCase();
  if (!handle || !prev || handle === prev) return null;

  const nowIso = new Date().toISOString();
  const entry: SocialChangeEntry = {
    field: "reported_former_handle",
    from: `@${prev}`,
    to: `@${handle}`,
    detectedAt: nowIso,
    note: input.note?.trim() || "Reported by community member",
  };

  const sb = getSupabaseAdminClient();
  if (!sb) return null;

  const { data: existing } = await sb
    .from("social_account_snapshots")
    .select("*")
    .eq("platform", input.platform)
    .eq("handle", handle)
    .maybeSingle();

  if (!existing) {
    const id = newId("soc");
    const { data: inserted } = await sb
      .from("social_account_snapshots")
      .insert({
        id,
        platform: input.platform,
        handle,
        account_status: "active",
        change_count: 1,
        change_history: [entry],
        check_count: 1,
        first_seen_at: nowIso,
        last_checked_at: nowIso,
      })
      .select("*")
      .single();
    if (!inserted) return null;
    return {
      id: inserted.id,
      platform: inserted.platform,
      handle: inserted.handle,
      stableId: inserted.stable_id ?? null,
      displayName: inserted.display_name ?? null,
      accountStatus: inserted.account_status,
      verified: Boolean(inserted.verified),
      followersText: inserted.followers_text ?? null,
      bio: inserted.bio ?? null,
      avatarUrl: inserted.avatar_url ?? null,
      changeCount: Number(inserted.change_count || 1),
      changeHistory: parseChangeHistory(inserted.change_history),
      checkCount: Number(inserted.check_count || 1),
      firstSeenAt: inserted.first_seen_at,
      lastCheckedAt: inserted.last_checked_at,
    };
  }

  const history = parseChangeHistory(existing.change_history);
  const alreadyLogged = history.some(
    (h) => h.from.toLowerCase() === entry.from.toLowerCase() && h.to.toLowerCase() === entry.to.toLowerCase()
  );
  const merged = alreadyLogged ? history : [entry, ...history].slice(0, 50);
  const nextCount = alreadyLogged
    ? Number(existing.change_count || 0)
    : Number(existing.change_count || 0) + 1;

  const { data: updated } = await sb
    .from("social_account_snapshots")
    .update({
      change_count: nextCount,
      change_history: merged,
      last_checked_at: nowIso,
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (!updated) return null;
  return {
    id: updated.id,
    platform: updated.platform,
    handle: updated.handle,
    stableId: updated.stable_id ?? null,
    displayName: updated.display_name ?? null,
    accountStatus: updated.account_status,
    verified: Boolean(updated.verified),
    followersText: updated.followers_text ?? null,
    bio: updated.bio ?? null,
    avatarUrl: updated.avatar_url ?? null,
    changeCount: Number(updated.change_count || 0),
    changeHistory: parseChangeHistory(updated.change_history),
    checkCount: Number(updated.check_count || 1),
    firstSeenAt: updated.first_seen_at,
    lastCheckedAt: updated.last_checked_at,
  };
}


// ============================================================================
// B2B / GOV SHIELD API KEYS & COMPLIANCE AUDIT LOGS
// ============================================================================

export interface StoredApiKey {
  id: string;
  userEmail: string;
  organization: string;
  name: string;
  keyPrefix: string;
  plan: string;
  monthlyQuota: number;
  callsUsed: number;
  isActive: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface StoredApiAuditLog {
  id: string;
  apiKeyId: string | null;
  userEmail: string | null;
  organization: string;
  channel: string;
  decision: string;
  riskScore: number;
  reasonCodes: string[];
  piiTypes: string[];
  redactedPreview: string;
  latencyMs: number;
  createdAt: string;
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey.trim()).digest("hex");
}

export async function createUserApiKey(input: {
  userEmail: string;
  organization: string;
  name: string;
  plan?: string;
}): Promise<{ record: StoredApiKey; rawKey: string }> {
  const normalized = input.userEmail.trim().toLowerCase();
  const plan = input.plan || "sandbox";
  const monthlyQuota = plan === "enterprise" ? 100000 : plan === "growth" ? 25000 : 1000;
  const rawKey = `fs_live_${crypto.randomBytes(20).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = hashApiKey(rawKey);
  const id = newId("key");
  const nowIso = new Date().toISOString();

  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("api_keys")
      .insert({
        id,
        user_email: normalized,
        organization: input.organization.trim() || "Independent Developer",
        name: input.name.trim() || "Production Key",
        key_prefix: keyPrefix,
        key_hash: keyHash,
        plan,
        monthly_quota: monthlyQuota,
        calls_used: 0,
        is_active: true,
        created_at: nowIso,
      })
      .select("*")
      .single();

    if (!error && data) {
      return {
        rawKey,
        record: {
          id: data.id,
          userEmail: data.user_email,
          organization: data.organization,
          name: data.name,
          keyPrefix: data.key_prefix,
          plan: data.plan,
          monthlyQuota: Number(data.monthly_quota),
          callsUsed: Number(data.calls_used),
          isActive: Boolean(data.is_active),
          lastUsedAt: data.last_used_at ?? null,
          createdAt: data.created_at,
        },
      };
    }
  }

  const row = await prisma.apiKey.create({
    data: {
      id,
      userEmail: normalized,
      organization: input.organization.trim() || "Independent Developer",
      name: input.name.trim() || "Production Key",
      keyPrefix,
      keyHash,
      plan,
      monthlyQuota,
      callsUsed: 0,
      isActive: true,
    },
  });

  return {
    rawKey,
    record: {
      id: row.id,
      userEmail: row.userEmail,
      organization: row.organization,
      name: row.name,
      keyPrefix: row.keyPrefix,
      plan: row.plan,
      monthlyQuota: row.monthlyQuota,
      callsUsed: row.callsUsed,
      isActive: row.isActive,
      lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    },
  };
}

export async function listUserApiKeys(userEmail: string): Promise<StoredApiKey[]> {
  const normalized = userEmail.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("api_keys")
      .select("*")
      .eq("user_email", normalized)
      .order("created_at", { ascending: false })
      .limit(30);
    if (!error && data) {
      return data.map((d) => ({
        id: d.id,
        userEmail: d.user_email,
        organization: d.organization,
        name: d.name,
        keyPrefix: d.key_prefix,
        plan: d.plan,
        monthlyQuota: Number(d.monthly_quota),
        callsUsed: Number(d.calls_used),
        isActive: Boolean(d.is_active),
        lastUsedAt: d.last_used_at ?? null,
        createdAt: d.created_at,
      }));
    }
  }

  const rows = await prisma.apiKey
    .findMany({ where: { userEmail: normalized }, orderBy: { createdAt: "desc" }, take: 30 })
    .catch(() => []);
  return rows.map((d) => ({
    id: d.id,
    userEmail: d.userEmail,
    organization: d.organization,
    name: d.name,
    keyPrefix: d.keyPrefix,
    plan: d.plan,
    monthlyQuota: d.monthlyQuota,
    callsUsed: d.callsUsed,
    isActive: d.isActive,
    lastUsedAt: d.lastUsedAt ? d.lastUsedAt.toISOString() : null,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function verifyAndConsumeApiKey(
  rawKey: string
): Promise<{ ok: true; key: StoredApiKey } | { ok: false; status: number; error: string }> {
  const keyHash = hashApiKey(rawKey);
  const nowIso = new Date().toISOString();
  const sb = getSupabaseAdminClient();

  if (sb) {
    const { data, error } = await sb
      .from("api_keys")
      .select("*")
      .eq("key_hash", keyHash)
      .maybeSingle();

    if (error || !data) {
      return { ok: false, status: 401, error: "Invalid API key." };
    }
    if (!data.is_active) {
      return { ok: false, status: 403, error: "This API key has been revoked." };
    }
    if (Number(data.calls_used) >= Number(data.monthly_quota)) {
      return { ok: false, status: 429, error: "Monthly API quota exceeded. Upgrade plan for higher volume." };
    }

    const nextUsed = Number(data.calls_used) + 1;
    await sb
      .from("api_keys")
      .update({ calls_used: nextUsed, last_used_at: nowIso })
      .eq("id", data.id);

    return {
      ok: true,
      key: {
        id: data.id,
        userEmail: data.user_email,
        organization: data.organization,
        name: data.name,
        keyPrefix: data.key_prefix,
        plan: data.plan,
        monthlyQuota: Number(data.monthly_quota),
        callsUsed: nextUsed,
        isActive: true,
        lastUsedAt: nowIso,
        createdAt: data.created_at,
      },
    };
  }

  const row = await prisma.apiKey.findUnique({ where: { keyHash } }).catch(() => null);
  if (!row) return { ok: false, status: 401, error: "Invalid API key." };
  if (!row.isActive) return { ok: false, status: 403, error: "This API key has been revoked." };
  if (row.callsUsed >= row.monthlyQuota) {
    return { ok: false, status: 429, error: "Monthly API quota exceeded." };
  }

  const updated = await prisma.apiKey.update({
    where: { id: row.id },
    data: { callsUsed: { increment: 1 }, lastUsedAt: new Date() },
  });

  return {
    ok: true,
    key: {
      id: updated.id,
      userEmail: updated.userEmail,
      organization: updated.organization,
      name: updated.name,
      keyPrefix: updated.keyPrefix,
      plan: updated.plan,
      monthlyQuota: updated.monthlyQuota,
      callsUsed: updated.callsUsed,
      isActive: updated.isActive,
      lastUsedAt: updated.lastUsedAt ? updated.lastUsedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    },
  };
}

export async function revokeUserApiKey(id: string, userEmail: string): Promise<boolean> {
  const normalized = userEmail.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { error } = await sb
      .from("api_keys")
      .update({ is_active: false })
      .eq("id", id)
      .eq("user_email", normalized);
    if (!error) return true;
  }

  try {
    await prisma.apiKey.updateMany({
      where: { id, userEmail: normalized },
      data: { isActive: false },
    });
    return true;
  } catch {
    return false;
  }
}

export async function createApiAuditLog(input: {
  apiKeyId?: string | null;
  userEmail?: string | null;
  organization: string;
  channel: string;
  decision: string;
  riskScore: number;
  reasonCodes: string[];
  piiTypes: string[];
  redactedPreview: string;
  latencyMs: number;
}): Promise<string> {
  const id = newId("aud");
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("api_audit_logs")
      .insert({
        id,
        api_key_id: input.apiKeyId ?? null,
        user_email: input.userEmail ? input.userEmail.trim().toLowerCase() : null,
        organization: input.organization,
        channel: input.channel,
        decision: input.decision,
        risk_score: input.riskScore,
        reason_codes: input.reasonCodes,
        pii_types: input.piiTypes,
        redacted_preview: input.redactedPreview.slice(0, 240),
        latency_ms: input.latencyMs,
      })
      .select("id")
      .single();
    if (!error && data?.id) return data.id;
  }

  const row = await prisma.apiAuditLog
    .create({
      data: {
        id,
        apiKeyId: input.apiKeyId ?? null,
        userEmail: input.userEmail ? input.userEmail.trim().toLowerCase() : null,
        organization: input.organization,
        channel: input.channel,
        decision: input.decision,
        riskScore: input.riskScore,
        reasonCodes: JSON.stringify(input.reasonCodes),
        piiTypes: JSON.stringify(input.piiTypes),
        redactedPreview: input.redactedPreview.slice(0, 240),
        latencyMs: input.latencyMs,
      },
    })
    .catch(() => null);
  return row?.id || id;
}

export async function listUserApiAuditLogs(
  userEmail: string,
  take = 30
): Promise<StoredApiAuditLog[]> {
  const normalized = userEmail.trim().toLowerCase();
  const sb = getSupabaseAdminClient();
  if (sb) {
    const { data, error } = await sb
      .from("api_audit_logs")
      .select("*")
      .eq("user_email", normalized)
      .order("created_at", { ascending: false })
      .limit(take);
    if (!error && data) {
      return data.map((r) => ({
        id: r.id,
        apiKeyId: r.api_key_id ?? null,
        userEmail: r.user_email ?? null,
        organization: r.organization,
        channel: r.channel,
        decision: r.decision,
        riskScore: Number(r.risk_score),
        reasonCodes: parseJsonStringArray(r.reason_codes),
        piiTypes: parseJsonStringArray(r.pii_types),
        redactedPreview: r.redacted_preview,
        latencyMs: Number(r.latency_ms),
        createdAt: r.created_at,
      }));
    }
  }

  const rows = await prisma.apiAuditLog
    .findMany({ where: { userEmail: normalized }, orderBy: { createdAt: "desc" }, take })
    .catch(() => []);
  return rows.map((r) => ({
    id: r.id,
    apiKeyId: r.apiKeyId ?? null,
    userEmail: r.userEmail ?? null,
    organization: r.organization,
    channel: r.channel,
    decision: r.decision,
    riskScore: r.riskScore,
    reasonCodes: parseJsonStringArray(r.reasonCodes),
    piiTypes: parseJsonStringArray(r.piiTypes),
    redactedPreview: r.redactedPreview,
    latencyMs: r.latencyMs,
    createdAt: r.createdAt.toISOString(),
  }));
}
