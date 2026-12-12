export type UserRole = 'Lead' | 'Employee';

export interface UserAccount {
  uid: string;
  displayName: string;
  role: UserRole;
  linkedEmployeeId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RequiredSkill {
  id: string;
  name: string;
  canonicalName: string;
  category: 'Engineering' | 'Data & ML' | 'Domain' | 'Product & Design';
  requiredLevel: number; // 1 to 5
  weight: number; // 1 to 3
  rationale: string;
}

export interface ExtractedSkill {
  skillName: string;
  canonicalName: string;
  aliasesFound: string[];
  level: number; // 1 to 5
  evidenceQuote: string;
  sourceContext: string;
  monthsAgo: number;
  verifiedBySelf?: boolean;
}

export type AvailabilityStatus = 'Available' | 'Partial' | 'Unavailable';

export interface EmployeeProfile {
  id: string;
  orgId: 'nimbus-retail';
  employeeCode: string;
  fullName: string;
  jobTitle: string;
  department: string;
  availabilityStatus: AvailabilityStatus;
  availabilityPct: number; // 0 to 100
  lastProjectMonthsAgo: number;
  projectSource: string;
  projectText: string;
  extractedSkills: ExtractedSkill[];
  skillsExtractedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectRequest {
  id: string;
  orgId: 'nimbus-retail';
  title: string;
  description: string;
  createdByUid: string;
  createdByName: string;
  requiredSkills: RequiredSkill[];
  status: 'draft' | 'active' | 'staffed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssignmentDecision = 'approved' | 'declined';

export interface ProjectAssignment {
  id: string; // matches employeeId
  projectId: string;
  employeeId: string;
  employeeName: string;
  employeeTitle: string;
  decision: AssignmentDecision;
  isHiddenTalent: boolean;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  note: string;
  decidedByUid: string;
  decidedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CorrectionType =
  | 'add_skill'
  | 'update_level'
  | 'fix_evidence'
  | 'update_availability';

export interface ProfileCorrection {
  id: string;
  orgId: 'nimbus-retail';
  employeeId: string;
  employeeName: string;
  submittedByUid: string;
  correctionType: CorrectionType;
  skillName: string;
  canonicalName: string;
  proposedLevel: number;
  evidenceText: string;
  reason: string;
  status: 'applied' | 'acknowledged';
  reviewedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchedSkillDetail {
  requiredSkill: string;
  canonicalName: string;
  requiredLevel: number;
  employeeLevel: number;
  aliasesFound: string[];
  evidenceQuote: string;
  sourceContext: string;
  monthsAgo: number;
  isHiddenForTitle: boolean;
}

export interface MissingSkillDetail {
  canonicalName: string;
  requiredLevel: number;
  employeeLevel: number; // 0 if absent
  status: 'missing' | 'below_target';
}

export interface RankedCandidate {
  employee: EmployeeProfile;
  totalScore: number; // 0 - 100
  evidenceScore: number; // 0 - 60
  recencyScore: number; // 0 - 20
  availabilityScore: number; // 0 - 20
  isHiddenTalent: boolean;
  hiddenTalentSkills: string[];
  hiddenTalentReason: string;
  matchedSkills: MatchedSkillDetail[];
  missingSkills: MissingSkillDetail[];
  reasons: string[];
}

export type GapAction = 'Move' | 'Train' | 'Hire';

export interface SkillGapRecommendation {
  roleName?: string;
  canonicalName: string;
  requiredLevel: number;
  action: GapAction;
  estimatedTime: string;
  summary: string;
  isFilledByApproval?: boolean;
  suggestedEmployeeName?: string;
  suggestedEmployeeId?: string;
  suggestedDepartment?: string;
}

export interface StaffingMetrics {
  totalRolesNeeded: number;
  internalApprovedCount: number;
  awaitingApprovalCount: number;
  externalHiresNeeded: number;
  internalFillRatePct: number;
  hiddenTalentApprovedCount: number;
  hiddenTalentRatePct: number;
  declinedCount: number;
}
