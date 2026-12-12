import {
  NIMBUS_RETAIL_EMPLOYEES,
  SAMPLE_PROJECT_BRIEF,
  type SeedEmployeeRecord,
} from '../data/nimbusEmployees';
import { canonicalizeSkillName, mergeSkillAliases } from './skillAliases';
import type {
  EmployeeProfile,
  ExtractedSkill,
  ProfileCorrection,
  ProjectAssignment,
  ProjectRequest,
  RequiredSkill,
  UserAccount,
} from '../types/exchange';

export const DEMO_SESSION_STORAGE_KEY = 'hce_demo_session_v1';

interface SkillPatternSpec {
  canonical: string;
  category: RequiredSkill['category'];
  matchers: RegExp[];
}

const DEMO_SKILL_SPECS: SkillPatternSpec[] = [
  {
    canonical: 'Data Engineering',
    category: 'Data & ML',
    matchers: [
      /\bdata\s+engineer(?:ing)?\b/i,
      /\b(?:apache\s+)?airflow\b/i,
      /\bdbt\b/i,
      /\bpyspark\b/i,
      /\b(?:apache\s+)?spark\b/i,
      /\bkafka\b/i,
      /\betl\b/i,
      /\bdata\s+pipelines?\b/i,
      /\bingestion\b/i,
    ],
  },
  {
    canonical: 'Time-Series Forecasting',
    category: 'Data & ML',
    matchers: [
      /\btime[\s-]?series(?:\s+(?:forecasting|analysis|modeling|decomposition|models?|scripts?))?\b/i,
      /\bdemand\s+forecasting\b/i,
      /\b(?:sales|cash\s+flow)\s+forecast(?:ing)?\b/i,
      /\bprophet\b/i,
      /\bsarima\b/i,
      /\barima\b/i,
      /\bholt[\s-]?winters\b/i,
      /\bexponential\s+smoothing\b/i,
    ],
  },
  {
    canonical: 'React',
    category: 'Engineering',
    matchers: [/\breact(?:\.?js|js|\s*19)?\b/i],
  },
  {
    canonical: 'TypeScript',
    category: 'Engineering',
    matchers: [/\btypescript\b/i],
  },
  {
    canonical: 'Frontend Development',
    category: 'Engineering',
    matchers: [
      /\bfront[\s-]?end(?:\s+(?:dev|developer|development|engineer(?:ing)?))?\b/i,
      /\btailwind\s+css\b/i,
      /\baccessibility\b/i,
      /\bplaywright\b/i,
    ],
  },
  {
    canonical: 'Retail Domain Knowledge',
    category: 'Domain',
    matchers: [
      /\bretail(?:\s+domain\s+knowledge|\s+locations?|\s+stores?|\s+categories|\s+ops|\s+shopper)?\b/i,
      /\bstore\s+replenishment\b/i,
      /\breplenishment\b/i,
      /\bmerchandising\b/i,
      /\bassortment\b/i,
      /\bpromotional\s+(?:lift|cadence|calendars?|cannibalization)\b/i,
      /\bpromo(?:tion)?\s+(?:calendars?|lift)\b/i,
      /\bmarkdown(?:\s+timing|\s+optimization)?\b/i,
      /\binventory\s+(?:planning|optimization|control|aging|shrink|turn|streams?|counts?|audits?)\b/i,
      /\bbopis\b/i,
      /\bomnichannel\b/i,
      /\bdemand\s+planning\b/i,
    ],
  },
  {
    canonical: 'Python',
    category: 'Data & ML',
    matchers: [/\bpython\b/i, /\bpandas\b/i, /\blightgbm\b/i, /\bfastapi\b/i],
  },
  {
    canonical: 'SQL',
    category: 'Data & ML',
    matchers: [/\bsql\b/i],
  },
  {
    canonical: 'PostgreSQL',
    category: 'Engineering',
    matchers: [/\bpostgres(?:ql)?\b/i],
  },
  {
    canonical: 'Data Visualization',
    category: 'Product & Design',
    matchers: [
      /\bdata\s+visualization\b/i,
      /\brecharts\b/i,
      /\bd3\.?js\b/i,
      /\btableau\b/i,
      /\bpower\s*bi\b/i,
      /\blooker\b/i,
      /\binteractive\s+(?:forecast\s+)?charts\b/i,
    ],
  },
  {
    canonical: 'Node.js',
    category: 'Engineering',
    matchers: [/\bnode\.?js\b/i, /\bnodejs\b/i],
  },
  {
    canonical: 'Cloud Data Warehousing',
    category: 'Data & ML',
    matchers: [
      /\bsnowflake\b/i,
      /\bbigquery\b/i,
      /\bredshift\b/i,
      /\blakehouse\b/i,
      /\bdata\s+warehous(?:e|ing)\b/i,
    ],
  },
];

function pickSentenceWithMatch(text: string, matchIndex: number): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    return text.trim().slice(0, 320);
  }

  let cursor = 0;
  for (const sentence of sentences) {
    const start = text.indexOf(sentence, cursor);
    const end = start + sentence.length;
    if (matchIndex >= start && matchIndex <= end) {
      return sentence.slice(0, 320);
    }
    cursor = end;
  }

  return sentences[0].slice(0, 320);
}

function inferProficiencyFromText(text: string): number {
  if (/\b(expert|deep|principal|architected|productionized|specializes|multi-terabyte|14m|420)\b/i.test(text)) {
    return 4;
  }
  if (/\b(basic|lightweight|prototyped|familiar|intermediate)\b/i.test(text)) {
    return 2;
  }
  return 3;
}

export function extractEmployeeSkillsFromText(emp: SeedEmployeeRecord): ExtractedSkill[] {
  const text = emp.projectText || '';
  const rawSkills: ExtractedSkill[] = [];

  for (const spec of DEMO_SKILL_SPECS) {
    const aliases: string[] = [];
    let firstIndex = -1;

    for (const rx of spec.matchers) {
      const m = rx.exec(text);
      if (m) {
        aliases.push(m[0].trim());
        if (firstIndex === -1 || m.index < firstIndex) {
          firstIndex = m.index;
        }
      }
    }

    if (aliases.length > 0 && firstIndex >= 0) {
      const sentence = pickSentenceWithMatch(text, firstIndex);
      const level = inferProficiencyFromText(`${sentence} ${emp.jobTitle}`);
      rawSkills.push({
        skillName: aliases[0],
        canonicalName: spec.canonical,
        aliasesFound: Array.from(new Set(aliases)),
        level,
        evidenceQuote: sentence,
        sourceContext: emp.projectSource,
        monthsAgo: emp.lastProjectMonthsAgo,
      });
    }
  }

  return mergeSkillAliases(rawSkills);
}

export function buildDemoEmployees(): EmployeeProfile[] {
  const nowIso = new Date().toISOString();
  return NIMBUS_RETAIL_EMPLOYEES.map((emp) => ({
    id: emp.id,
    orgId: 'nimbus-retail',
    employeeCode: emp.employeeCode,
    fullName: emp.fullName,
    jobTitle: emp.jobTitle,
    department: emp.department,
    availabilityStatus: emp.availabilityStatus,
    availabilityPct: emp.availabilityPct,
    lastProjectMonthsAgo: emp.lastProjectMonthsAgo,
    projectSource: emp.projectSource,
    projectText: emp.projectText,
    extractedSkills: extractEmployeeSkillsFromText(emp),
    skillsExtractedAt: nowIso,
  }));
}

export function extractDemoProjectSkills(
  title: string,
  description: string
): { suggestedTitle: string; requiredSkills: RequiredSkill[] } {
  const combined = `${title}\n${description}`.trim();
  const matched: RequiredSkill[] = [];

  for (const spec of DEMO_SKILL_SPECS) {
    for (const rx of spec.matchers) {
      const m = rx.exec(combined);
      if (m) {
        const sentence = pickSentenceWithMatch(combined, m.index);
        const isCritical =
          /\b(deep|critical|proficient|expert|reliable|need|unify|lead|architected)\b/i.test(sentence);
        const requiredLevel = /\b(deep|expert|senior|advanced|lead)\b/i.test(sentence) ? 4 : 3;

        matched.push({
          id: `req_${matched.length + 1}_${spec.canonical.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          name: spec.canonical,
          canonicalName: canonicalizeSkillName(spec.canonical),
          category: spec.category,
          requiredLevel,
          weight: isCritical ? 3 : 2,
          rationale: `Mentioned in project brief ("${sentence.slice(0, 120)}${sentence.length > 120 ? '…' : ''}").`,
        });
        break;
      }
    }
  }

  // Fallback if the visitor typed a freeform project without explicit technical keywords
  if (matched.length === 0) {
    const fallbackSpecs = [
      { canonical: 'React', category: 'Engineering' as const, level: 3, weight: 2 },
      { canonical: 'SQL', category: 'Data & ML' as const, level: 3, weight: 2 },
      { canonical: 'Python', category: 'Data & ML' as const, level: 3, weight: 2 },
      { canonical: 'Retail Domain Knowledge', category: 'Domain' as const, level: 3, weight: 2 },
    ];
    fallbackSpecs.forEach((f, idx) => {
      matched.push({
        id: `req_${idx + 1}_${f.canonical.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        name: f.canonical,
        canonicalName: f.canonical,
        category: f.category,
        requiredLevel: f.level,
        weight: f.weight,
        rationale: 'Suggested core Nimbus Retail project capability.',
      });
    });
  }

  const cleanTitle = title.trim();
  const firstLine = description.trim().split(/[.!?\n]/)[0]?.trim() || '';
  const suggestedTitle =
    cleanTitle ||
    (firstLine.length > 8 && firstLine.length <= 70 ? firstLine : 'Nimbus Internal Staffing Project');

  return {
    suggestedTitle,
    requiredSkills: matched.slice(0, 8),
  };
}

export interface DemoSessionData {
  userAccount: UserAccount;
  employees: EmployeeProfile[];
  projects: ProjectRequest[];
  assignmentsByProject: Record<string, ProjectAssignment[]>;
  corrections: ProfileCorrection[];
  activeProjectId: string;
}

export function getSupabaseWorkspaceStorageKey(uid: string): string {
  return `hce_supabase_workspace_v1_${uid}`;
}

export function createInitialDemoSession(overrides?: {
  uid?: string;
  displayName?: string;
}): DemoSessionData {
  const uid = overrides?.uid || 'demo_lead_user';
  const displayName = overrides?.displayName || 'Demo Account';
  const employees = buildDemoEmployees();
  const initialExtracted = extractDemoProjectSkills(
    SAMPLE_PROJECT_BRIEF.title,
    SAMPLE_PROJECT_BRIEF.description
  );

  const sampleProject: ProjectRequest = {
    id: 'proj_demo_demand_forecast',
    orgId: 'nimbus-retail',
    title: SAMPLE_PROJECT_BRIEF.title,
    description: SAMPLE_PROJECT_BRIEF.description,
    createdByUid: uid,
    createdByName: displayName,
    requiredSkills: initialExtracted.requiredSkills.slice(0, 4),
    status: 'active',
  };

  return {
    userAccount: {
      uid,
      displayName,
      role: 'Lead',
      linkedEmployeeId: 'emp_001',
    },
    employees,
    projects: [sampleProject],
    assignmentsByProject: {
      [sampleProject.id]: [],
    },
    corrections: [],
    activeProjectId: sampleProject.id,
  };
}

export function loadDemoSessionFromStorage(
  storageKey: string = DEMO_SESSION_STORAGE_KEY
): DemoSessionData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DemoSessionData;
    if (!parsed?.userAccount?.uid || !Array.isArray(parsed.employees)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDemoSessionToStorage(
  session: DemoSessionData,
  storageKey: string = DEMO_SESSION_STORAGE_KEY
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function clearDemoSessionFromStorage(
  storageKey: string = DEMO_SESSION_STORAGE_KEY
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore
  }
}
