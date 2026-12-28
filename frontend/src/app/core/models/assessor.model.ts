import { Assessment, AssessmentDetail } from './assessment.model';

export interface ScopeEmissionSummary {
  scope: number;
  label: string;
  totalEmission: number;
  logCount: number;
}

export interface OrgCarbonSummary {
  orgId: number;
  orgName: string;
  scopes: ScopeEmissionSummary[];
  totalEmission: number;
}

export interface AssessorDashboardStats {
  pending: number;
  inReview: number;
  revisionRequested: number;
  completed: number;
  nearDeadline: number;
  avgScorePercent: number;
}

export interface AssessorAssignmentItem {
  id: number;
  orgId: number;
  orgName: string;
  assessmentYear: number;
  status: string;
  totalScore: number;
  certifiedLevel?: string | null;
  scoredCount?: number;
  totalCount?: number;
  isUrgent?: boolean;
  submittedAt: string | null;
  updatedAt?: string | null;
  carbonSummary: OrgCarbonSummary;
  hasCertificate?: boolean;
}

export interface AssessorAssignmentsCounts {
  all: number;
  waiting: number;
  inReview: number;
  revisionRequested: number;
  urgent: number;
}

export interface AssessorAssignmentsPagedResponse {
  items: AssessorAssignmentItem[];
  total: number;
  page: number;
  pageSize: number;
  counts: AssessorAssignmentsCounts;
  availableYears: number[];
}

export interface AssessorHistoryKpi {
  total: number;
  approved: number;
  rejected: number;
  revisionRequested: number;
  avgScore: number | null;
}

export interface AssessorHistoryPagedResponse {
  items: AssessorAssignmentItem[];
  total: number;
  page: number;
  pageSize: number;
  kpi: AssessorHistoryKpi;
  availableYears: number[];
}

export interface AssessorDashboardResponse {
  stats: AssessorDashboardStats;
  assignments: AssessorAssignmentItem[];
}

export interface EvidenceReviewItem {
  assessment_detail_id: number;
  criteria_code?: string;
  criteria_name?: string;
  max_score: number;
  evidence_files: EvidenceFileView[];
  comment: string;
  result: 'PASS' | 'FAIL' | null;
}

export interface EvidenceFileView {
  id: number;
  file_name?: string;
  file_url?: string;
  file_type?: string;
  category?: string;
}

export interface ScoreReviewItem {
  assessment_detail_id: number;
  criteria_code?: string;
  criteria_name?: string;
  category_number?: number;
  assessor_score: number | null;
  max_score: number;
  auditor_comment: string;
}

export interface SaveEvidenceReviewPayload {
  details: {
    assessment_detail_id: number;
    result: 'PASS' | 'FAIL' | null;
    auditor_comment?: string;
    assessor_score?: number | null;
  }[];
}

export interface ApproveAssessmentPayload {
  notes?: string;
  total_score?: number;
  certified_level?: string;
  details?: {
    assessment_detail_id: number;
    assessor_score: number | null;
    auditor_comment?: string;
  }[];
}

export interface RequestRevisionPayload {
  notes: string;
  details?: {
    assessment_detail_id: number;
    auditor_comment?: string;
  }[];
}

export type AssessorAssessment = Assessment & {
  details?: (AssessmentDetail & { evidence_files?: EvidenceFileView[] })[];
};
