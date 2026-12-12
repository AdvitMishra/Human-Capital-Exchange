import { canonicalizeSkillName } from './skillAliases';
import type {
  EmployeeProfile,
  ExtractedSkill,
  MatchedSkillDetail,
  MissingSkillDetail,
  ProjectAssignment,
  RankedCandidate,
  RequiredSkill,
  SkillGapRecommendation,
  StaffingMetrics,
} from '../types/exchange';

/**
 * Keywords expected in job titles that overtly advertise a given canonical skill.
 * If an employee has strong evidence for the skill AND their job title lacks these
 * keywords, we flag the match as "Hidden talent".
 */
const TITLE_KEYWORDS_BY_SKILL: Record<string, string[]> = {
  React: ['frontend', 'front-end', 'front end', 'ui', 'web', 'software', 'full stack', 'full-stack', 'application developer'],
  'Frontend Development': ['frontend', 'front-end', 'front end', 'ui', 'ux', 'web', 'software', 'full stack', 'full-stack'],
  TypeScript: ['frontend', 'front-end', 'software', 'full stack', 'full-stack', 'web', 'developer', 'engineer'],
  JavaScript: ['frontend', 'front-end', 'software', 'full stack', 'full-stack', 'web', 'developer'],
  'Node.js': ['backend', 'back-end', 'software', 'full stack', 'full-stack', 'platform', 'developer', 'engineer'],
  'Data Engineering': ['data engineer', 'etl', 'data platform', 'data architect', 'analytics engineer', 'pipeline'],
  'Time-Series Forecasting': ['data scientist', 'forecast', 'machine learning', 'ml ', 'quant', 'economist', 'predictive'],
  'Retail Domain Knowledge': ['retail', 'merchandis', 'store', 'category', 'inventory', 'demand', 'supply chain', 'buyer', 'assortment', 'omnichannel'],
  Python: ['data scientist', 'data engineer', 'software', 'ml ', 'machine learning', 'python', 'quant', 'automation engineer'],
  SQL: ['data engineer', 'data analyst', 'bi ', 'business intelligence', 'database', 'analytics', 'dba'],
  PostgreSQL: ['data engineer', 'database', 'dba', 'backend', 'software', 'platform'],
  'Data Visualization': ['bi ', 'business intelligence', 'visualization', 'tableau', 'looker', 'analytics', 'reporting'],
  'Cloud Data Warehousing': ['data engineer', 'cloud', 'architect', 'snowflake', 'bigquery', 'analytics engineer'],
};

export function isSkillHiddenForJobTitle(canonicalSkill: string, jobTitle: string): boolean {
  const normalizedTitle = jobTitle.toLowerCase();
  const canonical = canonicalizeSkillName(canonicalSkill);
  const expectedKeywords = TITLE_KEYWORDS_BY_SKILL[canonical];

  if (expectedKeywords) {
    return !expectedKeywords.some((kw) => normalizedTitle.includes(kw));
  }

  // Fallback check: split canonical skill words and check if any substantive token appears in job title
  const tokens = canonical
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((t) => t.length >= 4);
  if (tokens.length === 0) return false;
  return !tokens.some((token) => normalizedTitle.includes(token));
}

function getRecencyMultiplier(monthsAgo: number): number {
  if (monthsAgo <= 3) return 1.0;
  if (monthsAgo <= 6) return 0.85;
  if (monthsAgo <= 12) return 0.65;
  if (monthsAgo <= 24) return 0.45;
  return 0.25;
}

function findMatchingEmployeeSkill(
  extractedSkills: ExtractedSkill[],
  required: RequiredSkill
): ExtractedSkill | undefined {
  const targetCanonical = canonicalizeSkillName(required.canonicalName || required.name).toLowerCase();
  const targetRaw = required.name.toLowerCase();

  return extractedSkills.find((es) => {
    const empCanonical = canonicalizeSkillName(es.canonicalName || es.skillName).toLowerCase();
    if (empCanonical === targetCanonical) return true;
    if (es.skillName.toLowerCase() === targetRaw) return true;
    return (es.aliasesFound || []).some((a) => canonicalizeSkillName(a).toLowerCase() === targetCanonical);
  });
}

export interface RankingOutput {
  ranked: RankedCandidate[];
  excludedUnavailableCount: number;
}

/**
 * Deterministic ranking engine (NO AI):
 * - Evidence & Level: 60%
 * - Recency: 20%
 * - Availability: 20%
 * - Excludes Unavailable employees (availabilityStatus === 'Unavailable' or availabilityPct <= 0)
 */
export function rankEmployeesDeterministic(
  employees: EmployeeProfile[],
  requiredSkills: RequiredSkill[]
): RankingOutput {
  if (requiredSkills.length === 0) {
    return { ranked: [], excludedUnavailableCount: 0 };
  }

  let excludedUnavailableCount = 0;
  const ranked: RankedCandidate[] = [];

  for (const employee of employees) {
    if (employee.availabilityStatus === 'Unavailable' || employee.availabilityPct <= 0) {
      excludedUnavailableCount += 1;
      continue;
    }

    const matchedSkills: MatchedSkillDetail[] = [];
    const missingSkills: MissingSkillDetail[] = [];
    const hiddenTalentSkills: string[] = [];

    let totalWeight = 0;
    let weightedEvidenceSum = 0;
    let matchedWeightSum = 0;
    let weightedRecencyMonthsSum = 0;

    for (const req of requiredSkills) {
      const weight = Math.max(1, Math.min(3, req.weight || 1));
      totalWeight += weight;

      const match = findMatchingEmployeeSkill(employee.extractedSkills || [], req);
      const canonical = canonicalizeSkillName(req.canonicalName || req.name);

      if (match && match.level >= 1) {
        const levelRatio = Math.min(match.level / Math.max(1, req.requiredLevel), 1.0);
        const hasStrongEvidence = (match.evidenceQuote || '').trim().length >= 15;
        const skillFactor = levelRatio * (hasStrongEvidence ? 1.0 : 0.82);

        weightedEvidenceSum += skillFactor * weight;
        matchedWeightSum += weight;
        const recencyMonths = typeof match.monthsAgo === 'number' ? match.monthsAgo : employee.lastProjectMonthsAgo;
        weightedRecencyMonthsSum += recencyMonths * weight;

        const isHidden = match.level >= 2 && isSkillHiddenForJobTitle(canonical, employee.jobTitle);
        if (isHidden) {
          hiddenTalentSkills.push(canonical);
        }

        matchedSkills.push({
          requiredSkill: req.name,
          canonicalName: canonical,
          requiredLevel: req.requiredLevel,
          employeeLevel: match.level,
          aliasesFound: match.aliasesFound || [match.skillName],
          evidenceQuote: match.evidenceQuote,
          sourceContext: match.sourceContext || employee.projectSource,
          monthsAgo: recencyMonths,
          isHiddenForTitle: isHidden,
        });

        if (match.level < req.requiredLevel) {
          missingSkills.push({
            canonicalName: canonical,
            requiredLevel: req.requiredLevel,
            employeeLevel: match.level,
            status: 'below_target',
          });
        }
      } else {
        missingSkills.push({
          canonicalName: canonical,
          requiredLevel: req.requiredLevel,
          employeeLevel: 0,
          status: 'missing',
        });
      }
    }

    // Only include candidates who match at least 1 required skill
    if (matchedSkills.length === 0) {
      continue;
    }

    const evidenceRatio = totalWeight > 0 ? weightedEvidenceSum / totalWeight : 0;
    const evidenceScore = Math.round(evidenceRatio * 60 * 10) / 10;

    const avgRecencyMonths =
      matchedWeightSum > 0 ? weightedRecencyMonthsSum / matchedWeightSum : employee.lastProjectMonthsAgo;
    const recencyMultiplier = getRecencyMultiplier(avgRecencyMonths);
    const recencyScore = Math.round(recencyMultiplier * 20 * 10) / 10;

    const availabilityRatio = Math.max(0, Math.min(1, employee.availabilityPct / 100));
    const availabilityScore = Math.round(availabilityRatio * 20 * 10) / 10;

    const totalScore = Math.round((evidenceScore + recencyScore + availabilityScore) * 10) / 10;
    const isHiddenTalent = hiddenTalentSkills.length > 0;

    const reasons: string[] = [
      `Matched ${matchedSkills.length} of ${requiredSkills.length} required skills (${evidenceScore.toFixed(1)}/60 evidence & level weight).`,
      `Average skill evidence recency is ${Math.round(avgRecencyMonths)} month${Math.round(avgRecencyMonths) === 1 ? '' : 's'} ago (${recencyScore.toFixed(1)}/20 recency weight).`,
      `${employee.availabilityStatus} at ${employee.availabilityPct}% capacity (${availabilityScore.toFixed(1)}/20 availability weight).`,
    ];

    const hiddenTalentReason = isHiddenTalent
      ? `Job title "${employee.jobTitle}" (${employee.department}) does not indicate ${hiddenTalentSkills.join(', ')}, but project history provides direct evidence.`
      : '';

    ranked.push({
      employee,
      totalScore,
      evidenceScore,
      recencyScore,
      availabilityScore,
      isHiddenTalent,
      hiddenTalentSkills,
      hiddenTalentReason,
      matchedSkills,
      missingSkills,
      reasons,
    });
  }

  ranked.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.matchedSkills.length !== a.matchedSkills.length) return b.matchedSkills.length - a.matchedSkills.length;
    return a.employee.fullName.localeCompare(b.employee.fullName);
  });

  return { ranked, excludedUnavailableCount };
}

/**
 * Deterministic Skill Gap Analyzer: recommends Move, Train, or Hire with estimated time.
 * Only roles approved by a Lead count as filled.
 */
export function analyzeSkillGaps(
  requiredSkills: RequiredSkill[],
  rankedCandidates: RankedCandidate[],
  assignments: ProjectAssignment[]
): SkillGapRecommendation[] {
  const approvedAssignments = assignments.filter((a) => a.decision === 'approved');
  const declinedIds = new Set(
    assignments.filter((a) => a.decision === 'declined').map((a) => a.employeeId)
  );
  const nonDeclinedPool = rankedCandidates.filter((c) => !declinedIds.has(c.employee.id));

  const usedApprovedIds = new Set<string>();
  const usedSuggestedIds = new Set<string>();

  return requiredSkills.map((req) => {
    const roleName = req.name || req.canonicalName;
    const canonical = canonicalizeSkillName(req.canonicalName || req.name);
    const canonicalLower = canonical.toLowerCase();

    // 1. Check if a Lead-approved internal candidate covers this role (1-to-1)
    const approvedAssignment = approvedAssignments.find((a) => {
      if (usedApprovedIds.has(a.employeeId)) return false;
      const cand = rankedCandidates.find((c) => c.employee.id === a.employeeId);
      if (cand) {
        return cand.matchedSkills.some((m) => m.canonicalName.toLowerCase() === canonicalLower);
      }
      return (a.matchedSkills || []).some(
        (ms) => canonicalizeSkillName(ms).toLowerCase() === canonicalLower
      );
    });

    if (approvedAssignment) {
      usedApprovedIds.add(approvedAssignment.employeeId);
      usedSuggestedIds.add(approvedAssignment.employeeId);
      const approvedCand = rankedCandidates.find((c) => c.employee.id === approvedAssignment.employeeId);
      const matchedDetail = approvedCand?.matchedSkills.find(
        (m) => m.canonicalName.toLowerCase() === canonicalLower
      );
      const currentLevel = matchedDetail?.employeeLevel ?? req.requiredLevel;
      const needsTraining = currentLevel < req.requiredLevel;

      return {
        roleName,
        canonicalName: canonical,
        requiredLevel: req.requiredLevel,
        action: needsTraining ? 'Train' : 'Move',
        estimatedTime: needsTraining
          ? req.requiredLevel - currentLevel >= 2
            ? '5-6 weeks'
            : '3-4 weeks'
          : '1-2 weeks',
        isFilledByApproval: true,
        summary: needsTraining
          ? `Approved: Train ${approvedAssignment.employeeName} from L${currentLevel} to L${req.requiredLevel} while onboarding onto the team.`
          : `Approved: Move ${approvedAssignment.employeeName} (${approvedCand?.employee.department || approvedAssignment.employeeTitle}) into this role.`,
        suggestedEmployeeName: approvedAssignment.employeeName,
        suggestedEmployeeId: approvedAssignment.employeeId,
        suggestedDepartment: approvedCand?.employee.department,
      };
    }

    // 2. Unapproved role: check if a non-declined available candidate meets target level -> Move
    const exactMatches = nonDeclinedPool.filter((c) =>
      c.matchedSkills.some(
        (m) => m.canonicalName.toLowerCase() === canonicalLower && m.employeeLevel >= req.requiredLevel
      )
    );
    const internalExact =
      exactMatches.find((c) => !usedSuggestedIds.has(c.employee.id)) ?? exactMatches[0];

    if (internalExact) {
      usedSuggestedIds.add(internalExact.employee.id);
      return {
        roleName,
        canonicalName: canonical,
        requiredLevel: req.requiredLevel,
        action: 'Move',
        estimatedTime: '1-2 weeks',
        isFilledByApproval: false,
        summary: `Move ${internalExact.employee.fullName} from ${internalExact.employee.department} (${internalExact.employee.availabilityPct}% available, meets L${req.requiredLevel}) — awaiting Lead approval.`,
        suggestedEmployeeName: internalExact.employee.fullName,
        suggestedEmployeeId: internalExact.employee.id,
        suggestedDepartment: internalExact.employee.department,
      };
    }

    // 3. Unapproved role: check if a non-declined internal candidate has partial level -> Train
    const trainableMatches = nonDeclinedPool.filter((c) =>
      c.matchedSkills.some(
        (m) =>
          m.canonicalName.toLowerCase() === canonicalLower &&
          m.employeeLevel >= Math.max(1, req.requiredLevel - 2)
      )
    );
    const trainable =
      trainableMatches.find((c) => !usedSuggestedIds.has(c.employee.id)) ?? trainableMatches[0];

    if (trainable) {
      usedSuggestedIds.add(trainable.employee.id);
      const match = trainable.matchedSkills.find(
        (m) => m.canonicalName.toLowerCase() === canonicalLower
      );
      const currentLevel = match?.employeeLevel ?? 1;
      const weeks = req.requiredLevel - currentLevel >= 2 ? '5-6 weeks' : '3-4 weeks';
      return {
        roleName,
        canonicalName: canonical,
        requiredLevel: req.requiredLevel,
        action: 'Train',
        estimatedTime: weeks,
        isFilledByApproval: false,
        summary: `Train ${trainable.employee.fullName} from L${currentLevel} to L${req.requiredLevel} via paired mentoring — awaiting Lead approval.`,
        suggestedEmployeeName: trainable.employee.fullName,
        suggestedEmployeeId: trainable.employee.id,
        suggestedDepartment: trainable.employee.department,
      };
    }

    // 4. Otherwise -> Hire externally
    return {
      roleName,
      canonicalName: canonical,
      requiredLevel: req.requiredLevel,
      action: 'Hire',
      estimatedTime: '8-12 weeks',
      isFilledByApproval: false,
      summary: `No available Nimbus Retail staff have sufficient ${canonical} depth (L${req.requiredLevel}); recruit externally.`,
    };
  });
}

export function computeStaffingMetrics(
  requiredSkills: RequiredSkill[],
  assignments: ProjectAssignment[],
  skillGaps: SkillGapRecommendation[]
): StaffingMetrics {
  const approved = assignments.filter((a) => a.decision === 'approved');
  const declined = assignments.filter((a) => a.decision === 'declined');
  const hiddenApproved = approved.filter((a) => a.isHiddenTalent);

  const totalRolesNeeded = requiredSkills.length;
  const internalApprovedCount = skillGaps.filter((g) => g.isFilledByApproval).length;
  const externalHiresNeeded = skillGaps.filter(
    (g) => !g.isFilledByApproval && g.action === 'Hire'
  ).length;
  const awaitingApprovalCount = skillGaps.filter(
    (g) => !g.isFilledByApproval && g.action !== 'Hire'
  ).length;

  const internalFillRatePct =
    totalRolesNeeded > 0 ? Math.round((internalApprovedCount / totalRolesNeeded) * 100) : 0;
  const hiddenTalentRatePct =
    approved.length > 0 ? Math.round((hiddenApproved.length / approved.length) * 100) : 0;

  return {
    totalRolesNeeded,
    internalApprovedCount,
    awaitingApprovalCount,
    externalHiresNeeded,
    internalFillRatePct,
    hiddenTalentApprovedCount: hiddenApproved.length,
    hiddenTalentRatePct,
    declinedCount: declined.length,
  };
}
