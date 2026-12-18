export enum AssessmentStatus {
  PENDING = 'PENDING',
  SUBMITTED = 'SUBMITTED',
  IN_REVIEW = 'IN_REVIEW',
  REVISION_REQUESTED = 'REVISION_REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface AssessmentCriteria {
  id: number;
  category_id?: number;
  category_number?: number;
  category_name?: string;
  sub_category_name?: string;
  criteria_code?: string;
  criteria_name: string;
  description?: string;
  max_score: number;
  current_score?: number;
  status?: 'Pending' | 'Completed';
  // Additive (Phase 3) — the frontend must pick its score picker and render its buttons from
  // these, never hardcode a tier list. See ScoreTiers.scoreTypeFor/allowedValuesFor.
  score_type?: 'LEVEL_0_5' | 'NUMERIC_MAX' | 'ACTIVITY_PICK';
  allowed_values?: number[];
}

/** Category 7's full breakdown — see AssessmentMapper.toCategory7's own doc for exactly when
 * is_final is true (frozen at approval) vs false (live preview, may still change). */
export interface Category7Result {
  score71: number;
  score72: number;
  total: number;
  activity_scores: Record<string, number>;
  level: 'NONE' | 'PLUS' | 'PLATINUM' | string;
  reasons: string[];
  upgrade_eligible: boolean;
  is_final: boolean;
  activity_min_required: number;
  activity_max_count: number;
}

export interface AssessmentDetail {
  id: number;
  assessment_id: number;
  criteria_id: number;
  self_score: number | null;
  assessor_score: number | null;
  applicant_comment?: string;
  auditor_comment?: string;
  criteria?: AssessmentCriteria;
  evidence_files?: any[];
}

export interface Assessment {
  id: number;
  org_id: number;
  assessor_user_id?: number;
  assessment_year: number;
  status: AssessmentStatus | string;
  total_score: number;
  certified_level?: string;
  notes?: string;
  submitted_at?: string;
  created_at: string;
  updated_at?: string;
  organization?: any;
  assessor?: any;
  details?: AssessmentDetail[];
  certificates?: any[];
  // Additive (Phase 3)
  category7?: Category7Result | null;
  certification_type_at_submission?: 'RENEWAL' | 'UPGRADE' | null;
  renewal_count_at_submission?: number | null;
}
