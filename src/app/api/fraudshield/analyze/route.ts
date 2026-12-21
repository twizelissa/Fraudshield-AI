import { NextRequest, NextResponse } from "next/server";
import { analyzeScam } from "@/lib/gemini";
import {
  countScamChecks,
  countScamReports,
  createScamCheck,
  listHighRiskScamChecks,
  listScamReports,
  StoredScamReport,
} from "@/lib/storage";
import { uploadImageToGoogleDrive } from "@/lib/google-drive";
import { getCurrentUser } from "@/lib/auth";
import { extractDomainsFromText, inspectDomainsInText } from "@/lib/domain-age";
import { AnalyzeRequest, MessageType } from "@/types/fraudshield";

export const maxDuration = 90;

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    const body: AnalyzeRequest = await req.json();
    const { inputText, imageBase64, imageMimeType, selectedType } = body;

    const hasImage = Boolean(imageBase64 && imageBase64.trim().length > 50);
    const textContent = (inputText || "").trim();

    const inputDomains = extractDomainsFromText(textContent, 3);
    if (!hasImage && inputDomains.length === 0 && (!textContent || textContent.length < 10)) {
      return NextResponse.json(
        { success: false, error: "Upload a screenshot, enter a website domain/URL, or paste at least 10 characters." },
        { status: 400 }
      );
    }

    if (textContent.length > 10000) {
      return NextResponse.json(
        { success: false, error: "Text exceeds maximum limit of 10,000 characters." },
        { status: 400 }
      );
    }

    // 1. Dynamic threat memory from Supabase (main storage)
    let learnedThreatCount = 0;
    const learnedThreatExamples: Array<{ snippet: string; category?: string | null }> = [];

    try {
      const [totalReports, totalChecks, sampleReports, sampleChecks] = await Promise.all([
        countScamReports(),
        countScamChecks(),
        listScamReports({ take: 6 }).catch(() => []),
        listHighRiskScamChecks(6),
      ]);

      learnedThreatCount = totalReports + totalChecks;

      for (const r of sampleReports) {
        if (r.reportedMessage) {
          learnedThreatExamples.push({ snippet: r.reportedMessage, category: r.category });
        }
      }
      for (const c of sampleChecks) {
        const snippet = c.extractedText || c.inputText;
        if (snippet) {
          learnedThreatExamples.push({ snippet, category: c.scamCategory });
        }
      }
    } catch (memError) {
      console.error("Non-blocking threat memory retrieval note:", memError);
    }

    // 1b. Look up live RDAP domain registration age for any websites in the input text
    const initialDomainChecks =
      inputDomains.length > 0 ? await inspectDomainsInText(textContent, 3) : [];

    // 2. Run Gemini scam analysis + Google Drive image upload in parallel
    const [analysis, driveUpload] = await Promise.all([
      analyzeScam({
        text: textContent,
        image: hasImage
          ? {
              base64: imageBase64!,
              mimeType: imageMimeType || "image/png",
            }
          : undefined,
        messageType: (selectedType as MessageType) ?? "unknown",
        learnedThreatCount,
        learnedThreatExamples,
        domainChecks: initialDomainChecks,
      }),
      hasImage
        ? uploadImageToGoogleDrive({
            base64: imageBase64!,
            mimeType: imageMimeType || "image/png",
            prefix: "fraudshield-scan",
          }).catch((err) => {
            console.warn("Google Drive upload skipped/failed:", err instanceof Error ? err.message : err);
            return null;
          })
        : Promise.resolve(null),
    ]);

    // 2b. If screenshot OCR revealed additional domains not already checked, look up their age too
    let allDomainChecks = [...initialDomainChecks];
    if (analysis.extracted_text) {
      const checkedSet = new Set(allDomainChecks.map((d) => d.domain));
      const ocrDomains = extractDomainsFromText(analysis.extracted_text, 3).filter(
        (d) => !checkedSet.has(d)
      );
      if (ocrDomains.length > 0) {
        const extraChecks = await inspectDomainsInText(ocrDomains.join(" "), 3);
        allDomainChecks = [...allDomainChecks, ...extraChecks].slice(0, 4);
      }
    }

    // 3. Match against community reports stored in Supabase
    let matchingReports: StoredScamReport[] = [];
    try {
      const allReports = await listScamReports({ take: 200 });
      const STOP_WORDS = new Set([
        "this", "that", "with", "from", "your", "have", "will", "here", "they", "been",
        "please", "would", "about", "there", "their", "what", "when", "where", "which",
        "should", "could", "more", "some", "other", "than", "then", "them", "were",
        "went", "once", "only", "also",
      ]);

      const cleanText = (t: string) => t.toLowerCase().replace(/[^\w\s]/g, " ");
      const combinedInput = `${textContent} ${analysis.extracted_text || ""}`.trim();
      const inputWords = new Set(
        cleanText(combinedInput)
          .split(/\s+/)
          .filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
      );

      for (const report of allReports) {
        const reportMsg = report.reportedMessage;
        if (
          (combinedInput.length >= 20 && reportMsg.toLowerCase().includes(combinedInput.toLowerCase())) ||
          (reportMsg.length >= 20 && combinedInput.toLowerCase().includes(reportMsg.toLowerCase()))
        ) {
          matchingReports.push(report);
          continue;
        }

        const reportWords = cleanText(reportMsg)
          .split(/\s+/)
          .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

        let overlapCount = 0;
        for (const rw of reportWords) {
          if (inputWords.has(rw)) overlapCount++;
        }
        if (overlapCount >= 3) matchingReports.push(report);
      }

      matchingReports = matchingReports.slice(0, 4);
    } catch (searchError) {
      console.error("Non-blocking community report match error:", searchError);
    }

    // 4. Persist scan record in Supabase (with Google Drive image link if uploaded)
    let recordId = "temp-" + Math.random().toString(36).substring(2, 15);
    try {
      recordId = await createScamCheck({
        inputText: textContent || analysis.extracted_text || "Image scan submission",
        selectedType: selectedType ?? null,
        riskScore: analysis.risk_score,
        riskLevel: analysis.risk_level,
        scamCategory: analysis.scam_category,
        summary: analysis.summary,
        warningSigns: analysis.warning_signs,
        recommendedActions: analysis.recommended_actions,
        confidenceLevel: analysis.confidence_level,
        sources: analysis.sources,
        disclaimer: analysis.disclaimer,
        hasImage,
        imageUrl: driveUpload?.webViewLink ?? null,
        driveFileId: driveUpload?.fileId ?? null,
        extractedText: analysis.extracted_text || null,
        visualIndicators: analysis.visual_indicators || [],
        decisivenessFactor: analysis.decisiveness_factor || null,
        userEmail: currentUser?.email ?? null,
        domainChecks: allDomainChecks,
      });
    } catch (dbError) {
      console.error("Non-blocking DB logging note:", dbError);
    }

    return NextResponse.json({
      success: true,
      data: {
        id: recordId,
        ...analysis,
        has_image: hasImage,
        image_url: driveUpload?.webViewLink ?? null,
        drive_file_id: driveUpload?.fileId ?? null,
        domain_checks: allDomainChecks,
        matchingReports,
      },
    });
  } catch (error) {
    console.error("Analyze error:", error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: `Analysis failed: ${message}` },
      { status: 500 }
    );
  }
}
