export interface DomainAgeInfo {
  domain: string;
  createdAt: string | null;
  updatedAt: string | null;
  expiresAt: string | null;
  ageText: string;
  ageDays: number | null;
  registrar: string | null;
  riskSignal: "very_new" | "young" | "established" | "unregistered" | "unknown";
  summary: string;
}

export interface ScamAnalysis {
  risk_score: number;
  risk_level: "Low Risk" | "Medium Risk" | "High Risk";
  scam_category:
    | "Fake job"
    | "Fake scholarship"
    | "Fake grant"
    | "Phishing"
    | "Fake investment"
    | "Romance/social scam"
    | "Fake delivery/payment scam"
    | "General suspicious message"
    | "Unknown";
  confidence_level: "Low" | "Medium" | "High";
  summary: string;
  warning_signs: string[];
  recommended_actions: string[];
  sources: string[];
  disclaimer: string;
  extracted_text?: string;
  visual_indicators?: string[];
  has_image?: boolean;
  image_preview?: string;
  image_url?: string | null;
  drive_file_id?: string | null;
  domain_checks?: DomainAgeInfo[];
  learned_patterns_count?: number;
  decisiveness_factor?: string;
  matched_learned_patterns?: string[];
}

export type MessageType =
  | "job"
  | "scholarship"
  | "grant"
  | "email"
  | "sms"
  | "investment"
  | "unknown";

export interface ScamReportItem {
  id: string;
  reportedMessage: string;
  category: string | null;
  country: string | null;
  userEmail: string | null;
  imageUrl?: string | null;
  driveFileId?: string | null;
  upvotes: number;
  status?: string;
  createdAt: string;
}

export interface AnalyzeRequest {
  inputText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  selectedType?: MessageType;
}

export interface AnalyzeResponse {
  success: boolean;
  data?: ScamAnalysis & {
    id: string;
    matchingReports?: ScamReportItem[];
  };
  error?: string;
}

export interface ReportRequest {
  reportedMessage: string;
  category?: string;
  country?: string;
  userEmail?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface FeedbackRequest {
  scamCheckId: string;
  userRating: 0 | 1;
  userComment?: string;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: string;
  createdAt: string;
}
