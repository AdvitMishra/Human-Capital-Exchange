import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  GitMerge,
  Layers,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';

interface LandingSectionsProps {
  onSelectAuthMode: (mode: 'signin' | 'signup') => void;
  onDemoSignIn: () => void;
}

type WorkflowStepId = 'brief' | 'aliases' | 'hidden' | 'approval';
type BriefPresetId = 'forecasting' | 'planogram' | 'returns';
type GapStrategyId = 'upskill' | 'transfer' | 'hire';
type ProofFilterId = 'all' | 'hidden' | 'evidence' | 'gaps' | 'governance';

interface WorkflowStepMeta {
  id: WorkflowStepId;
  index: string;
  label: string;
  title: string;
  summary: string;
}

const WORKFLOW_STEPS: WorkflowStepMeta[] = [
  {
    id: 'brief',
    index: '01.',
    label: 'Describe Project',
    title: 'Turn plain project goals into target skill levels',
    summary:
      'Leads paste a staffing brief in everyday words. The platform extracts required capabilities, normalizes aliases, and lets you tune target proficiency before ranking.',
  },
  {
    id: 'aliases',
    index: '02.',
    label: 'Merge Aliases',
    title: 'Unify variant skill names across every internal log',
    summary:
      'Project logs write React.js, ReactJS, or Postgres inconsistently. Canonical skill merging ensures qualified employees are never filtered out by formatting differences.',
  },
  {
    id: 'hidden',
    index: '03.',
    label: 'Hidden Talent',
    title: 'Surface builders whose skills exceed their job titles',
    summary:
      'Instead of filtering by HR title alone, deterministic ranking scores real project evidence (60%), recency (20%), and availability (20%) to uncover overlooked internal experts.',
  },
  {
    id: 'approval',
    index: '04.',
    label: 'Gap & Approval',
    title: 'Compare gap options and keep humans in final control',
    summary:
      'Inspect unfilled capabilities alongside upskilling, cross-team transfer, and external hiring paths. Every assignment requires explicit human Lead approval.',
  },
];

const BRIEF_PRESETS: Record<
  BriefPresetId,
  {
    label: string;
    title: string;
    excerpt: string;
    skills: Array<{ name: string; defaultLevel: 'Basic' | 'Intermediate' | 'Advanced'; matchCount: number }>;
  }
> = {
  forecasting: {
    label: 'Demand Forecasting',
    title: 'Nimbus Store Demand-Forecasting Dashboard',
    excerpt:
      'Unify POS sales, promotion calendars, and warehouse inventory across 420 stores with Prophet/ARIMA forecasting and a React + TypeScript exception console.',
    skills: [
      { name: 'React & TypeScript', defaultLevel: 'Intermediate', matchCount: 9 },
      { name: 'Time-Series Forecasting', defaultLevel: 'Advanced', matchCount: 5 },
      { name: 'Data Engineering & SQL', defaultLevel: 'Intermediate', matchCount: 11 },
    ],
  },
  planogram: {
    label: 'Planogram Rollout',
    title: 'Mobile Store Planogram Compliance App',
    excerpt:
      'Give regional store leads a fast mobile React web tool synced with PostgreSQL assortment tables to audit endcap displays and seasonal resets.',
    skills: [
      { name: 'React & TypeScript', defaultLevel: 'Intermediate', matchCount: 9 },
      { name: 'PostgreSQL / REST APIs', defaultLevel: 'Intermediate', matchCount: 8 },
      { name: 'Store Operations', defaultLevel: 'Basic', matchCount: 14 },
    ],
  },
  returns: {
    label: 'Returns Radar',
    title: 'Post-Promotion Returns Surge Early Warning',
    excerpt:
      'Detect regional return spikes within 48 hours of promotional markdowns using SQL views, Python forecasting, and an internal operations triage UI.',
    skills: [
      { name: 'Python & Forecasting', defaultLevel: 'Intermediate', matchCount: 7 },
      { name: 'SQL Analytics', defaultLevel: 'Intermediate', matchCount: 13 },
      { name: 'Merchandising Domain', defaultLevel: 'Basic', matchCount: 10 },
    ],
  },
};

const ALIAS_CLUSTERS = [
  {
    canonical: 'React',
    variants: ['React.js', 'ReactJS', 'React 19', 'React Hooks'],
    discoveredCount: 9,
    note: 'Includes 4 non-engineering builders in Store Ops & Customer Care.',
  },
  {
    canonical: 'PostgreSQL',
    variants: ['Postgres', 'PSQL', 'PostgreSQL REST'],
    discoveredCount: 8,
    note: 'Matches database ingestion & reporting work without manual synonym rules.',
  },
  {
    canonical: 'Time-Series Forecasting',
    variants: ['Prophet', 'SARIMA', 'ARIMA', 'Holt-Winters'],
    discoveredCount: 6,
    note: 'Links statistical modeling libraries directly to demand planning outcomes.',
  },
];

const GAP_STRATEGIES: Record<
  GapStrategyId,
  {
    label: string;
    costTime: string;
    recommendation: string;
    steps: string[];
  }
> = {
  upskill: {
    label: 'Train Internally',
    costTime: '2 to 4 weeks · Zero external recruiting fee',
    recommendation:
      'Pair Sam Chen (L4 Data Engineer) with Priya Nair for domain-specific markdown rules while closing the 1-level SQL dashboard gap.',
    steps: [
      'Assign existing internal colleague already at L2 or L3',
      'Schedule paired sprint using real store POS datasets',
      'Retain domain knowledge inside Nimbus Retail',
    ],
  },
  transfer: {
    label: 'Move Across Teams',
    costTime: 'Immediate allocation · 75%–100% capacity',
    recommendation:
      'Rotate Jordan Alvarez (Store Operations, 100% available) onto the React + TypeScript interface module with zero onboarding delay.',
    steps: [
      'Reallocate available capacity from completed Q3 initiatives',
      'Recognize cross-department project delivery officially',
      'Preserve engineering bandwidth for core pipeline work',
    ],
  },
  hire: {
    label: 'Hire Outside',
    costTime: '6 to 10 weeks · Highest cost & ramp time',
    recommendation:
      'Reserve external requisitions strictly for verified zero-coverage gaps after internal logs and self-corrections are reviewed.',
    steps: [
      'Confirm zero internal candidates meet minimum target thresholds',
      'Use documented evidence gap summary to scope role accurately',
      'Document rationale alongside Lead sign-off',
    ],
  },
};

interface ProofHighlight {
  id: string;
  category: Exclude<ProofFilterId, 'all'>;
  categoryLabel: string;
  name: string;
  jobTitle: string;
  department: string;
  matchScore: number;
  evidencePts: number;
  recencyPts: number;
  capacityPct: number;
  isHiddenTalent: boolean;
  quote: string;
  source: string;
  matchedAliases: string;
}

const PROOF_HIGHLIGHTS: ProofHighlight[] = [
  {
    id: 'jordan',
    category: 'hidden',
    categoryLabel: 'Hidden talent',
    name: 'Jordan Alvarez',
    jobTitle: 'Store Operations Coordinator',
    department: 'Store Operations',
    matchScore: 92,
    evidencePts: 54,
    recencyPts: 18,
    capacityPct: 100,
    isHiddenTalent: true,
    quote:
      'Built an interactive store replenishment portal using React.js and TypeScript so 48 store managers could flag low-stock SKUs. Automated daily POS CSV ingestion into PostgreSQL.',
    source: 'Q3 Regional Shrink & Replenishment Pilot · Confluence · 2mo ago',
    matchedAliases: 'React (from React.js), TypeScript, PostgreSQL',
  },
  {
    id: 'priya',
    category: 'evidence',
    categoryLabel: 'Verified forecasting',
    name: 'Priya Nair',
    jobTitle: 'Merchandising Analytics Specialist',
    department: 'Merchandising & Assortment',
    matchScore: 90,
    evidencePts: 56,
    recencyPts: 19,
    capacityPct: 80,
    isHiddenTalent: true,
    quote:
      'Led SKU-level demand forecasting for 180 home-goods lines using Prophet and SARIMA time-series forecasting in Python across omnichannel replenishment rules.',
    source: 'Holiday Promo Lift Study · Internal Data Wiki · 1mo ago',
    matchedAliases: 'Time-Series Forecasting (Prophet, SARIMA), Retail Replenishment',
  },
  {
    id: 'maya',
    category: 'gaps',
    categoryLabel: 'Cross-team mobility',
    name: 'Maya Brooks',
    jobTitle: 'Customer Experience Team Lead',
    department: 'Customer Experience',
    matchScore: 86,
    evidencePts: 50,
    recencyPts: 16,
    capacityPct: 100,
    isHiddenTalent: true,
    quote:
      'Created a ReactJS returns-monitoring dashboard backed by SQL views and Python Holt-Winters time-series forecasting across 300 retail locations.',
    source: 'Returns Spike Early Warning Tool · Jira · 3mo ago',
    matchedAliases: 'React (from ReactJS), Time-Series Forecasting (Holt-Winters)',
  },
  {
    id: 'sam',
    category: 'governance',
    categoryLabel: 'Transparent scoring',
    name: 'Sam Chen',
    jobTitle: 'Data Engineer II',
    department: 'Data & Analytics',
    matchScore: 84,
    evidencePts: 55,
    recencyPts: 19,
    capacityPct: 50,
    isHiddenTalent: false,
    quote:
      'Engineered nightly ETL pipelines in Apache Airflow, dbt, and PySpark consolidating 14M daily point-of-sale transactions into Snowflake and Postgres.',
    source: 'Unified POS Lakehouse Migration · GitHub · 1mo ago',
    matchedAliases: 'Data Engineering, PostgreSQL (from Postgres)',
  },
];

const PROOF_TABS: Array<{ id: ProofFilterId; label: string }> = [
  { id: 'all', label: 'All Highlights' },
  { id: 'hidden', label: 'Hidden Talent' },
  { id: 'evidence', label: 'Skill Evidence' },
  { id: 'gaps', label: 'Gap Resolution' },
  { id: 'governance', label: 'Human Governance' },
];

export function LandingSections({
  onSelectAuthMode,
  onDemoSignIn,
}: LandingSectionsProps) {
  const [activeStep, setActiveStep] = useState<WorkflowStepId>('brief');
  const [briefPreset, setBriefPreset] = useState<BriefPresetId>('forecasting');
  const [skillLevels, setSkillLevels] = useState<Record<string, 'Basic' | 'Intermediate' | 'Advanced'>>({});
  const [selectedAliasIdx, setSelectedAliasIdx] = useState(0);
  const [gapStrategy, setGapStrategy] = useState<GapStrategyId>('transfer');
  const [previewApproved, setPreviewApproved] = useState(false);

  const [proofFilter, setProofFilter] = useState<ProofFilterId>('all');
  const [comparisonMode, setComparisonMode] = useState<'after' | 'before'>('after');
  const [expandedProofId, setExpandedProofId] = useState<string>('jordan');

  const currentStep =
    WORKFLOW_STEPS.find((step) => step.id === activeStep) ?? WORKFLOW_STEPS[0];
  const currentPreset = BRIEF_PRESETS[briefPreset];
  const currentAlias = ALIAS_CLUSTERS[selectedAliasIdx];
  const currentGap = GAP_STRATEGIES[gapStrategy];

  const filteredProof =
    proofFilter === 'all'
      ? PROOF_HIGHLIGHTS
      : PROOF_HIGHLIGHTS.filter((item) => item.category === proofFilter);

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-16 px-4 pb-16 sm:px-6 sm:space-y-20">
      {/* SECTION 1: 4-Step Interactive Workflow Showcase */}
      <section
        id="workflow"
        aria-labelledby="workflow-heading"
        className="card-top-accent scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.08)] sm:p-10"
      >
        <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#4F46E5]">
              Interactive workflow
            </p>
            <h2
              id="workflow-heading"
              className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[#0F172A] sm:text-3xl text-balance"
            >
              From plain project brief to verified internal roster
            </h2>
            <p className="mt-2 text-base leading-7 text-[#475569]">
              Step through how Leads extract skills, normalize internal logs, uncover hidden contributors, and approve staffing decisions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onDemoSignIn}
              className="min-h-11 rounded-xl bg-[#4F46E5] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4338CA] focus-visible:outline-[#4F46E5] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              Run in Instant Demo
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Step Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Workflow steps"
          className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"
        >
          {WORKFLOW_STEPS.map((step) => {
            const isSelected = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveStep(step.id)}
                className={`flex min-h-12 items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-[#4F46E5] ${
                  isSelected
                    ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#312E81]'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                <span className="truncate text-sm font-semibold">
                  <span className="mr-1.5 font-bold text-[#4F46E5] tabular-nums">
                    {step.index}
                  </span>
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Step Panel */}
        <div className="mt-6 grid grid-cols-1 gap-8 pt-2 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <p className="text-sm font-bold text-[#4F46E5] tabular-nums">
              {currentStep.index} {currentStep.label}
            </p>
            <h3 className="text-xl font-bold tracking-[-0.02em] text-[#0F172A] sm:text-2xl text-balance">
              {currentStep.title}
            </h3>
            <p className="text-base leading-7 text-[#475569]">{currentStep.summary}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onSelectAuthMode('signup')}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 focus-visible:outline-[#4F46E5] whitespace-nowrap"
              >
                Create workspace account
                <ArrowUpRight className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/75 p-5 sm:p-6 lg:col-span-7">
            {activeStep === 'brief' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#475569]">
                    Switch sample brief
                  </span>
                  <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-200/70 p-1">
                    {(Object.keys(BRIEF_PRESETS) as BriefPresetId[]).map((presetKey) => (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => setBriefPreset(presetKey)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          briefPreset === presetKey
                            ? 'bg-white text-[#4F46E5] shadow-xs'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {BRIEF_PRESETS[presetKey].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#E2E8F0] pt-4">
                  <p className="text-base font-bold text-[#0F172A]">{currentPreset.title}</p>
                  <p className="mt-1.5 text-sm leading-6 text-[#475569]">
                    {currentPreset.excerpt}
                  </p>
                </div>

                <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                  {currentPreset.skills.map((skill) => {
                    const key = `${briefPreset}_${skill.name}`;
                    const currentLevel = skillLevels[key] ?? skill.defaultLevel;
                    return (
                      <div
                        key={skill.name}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">{skill.name}</p>
                          <p className="text-xs text-[#64748B] tabular-nums">
                            {skill.matchCount} internal employees with verified logs
                          </p>
                        </div>
                        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start sm:self-auto">
                          {(['Basic', 'Intermediate', 'Advanced'] as const).map((lvl) => (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() =>
                                setSkillLevels((prev) => ({ ...prev, [key]: lvl }))
                              }
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                                currentLevel === lvl
                                  ? 'bg-white text-[#4F46E5] shadow-xs'
                                  : 'text-[#475569] hover:text-[#0F172A]'
                              }`}
                            >
                              {lvl}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeStep === 'aliases' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
                    <GitMerge className="h-4 w-4" aria-hidden="true" />
                    Select skill family to inspect alias merge
                  </span>
                  <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-200/70 p-1">
                    {ALIAS_CLUSTERS.map((cluster, idx) => (
                      <button
                        key={cluster.canonical}
                        type="button"
                        onClick={() => setSelectedAliasIdx(idx)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          selectedAliasIdx === idx
                            ? 'bg-white text-[#4F46E5] shadow-xs'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {cluster.canonical}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 border-t border-[#E2E8F0] pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-lg font-bold text-[#0F172A]">
                      Canonical skill: {currentAlias.canonical}
                    </p>
                    <span className="text-xs font-semibold text-[#0F766E] tabular-nums">
                      {currentAlias.discoveredCount} employees unified
                    </span>
                  </div>
                  <p className="text-sm text-[#475569]">
                    Normalized variants:{' '}
                    <span className="font-semibold text-[#0F172A]">
                      {currentAlias.variants.join(' · ')}
                    </span>
                  </p>
                  <p className="border-t border-[#E2E8F0] pt-3 text-sm text-[#475569]">
                    {currentAlias.note}
                  </p>
                </div>
              </div>
            )}

            {activeStep === 'hidden' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#92400E]">
                      Hidden talent · Skill beyond job title
                    </p>
                    <h4 className="mt-1 text-lg font-bold text-[#0F172A]">
                      Jordan Alvarez
                    </h4>
                    <p className="text-sm text-[#475569]">
                      Store Operations Coordinator · Store Operations · 100% available
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-2xl font-bold text-[#4F46E5]">92%</p>
                    <p className="text-xs text-[#64748B]">Composite score</p>
                  </div>
                </div>

                <div className="border-t border-[#E2E8F0] pt-4">
                  <p className="text-xs font-semibold text-[#64748B]">
                    Verbatim Confluence evidence
                  </p>
                  <p className="mt-1.5 text-sm leading-6 text-[#0F172A]">
                    &ldquo;Built an interactive store replenishment portal using React.js and TypeScript so 48 store managers could flag low-stock SKUs. Automated daily POS CSV ingestion into PostgreSQL.&rdquo;
                  </p>
                </div>

                <dl className="grid grid-cols-3 gap-3 border-t border-[#E2E8F0] pt-4 text-xs tabular-nums">
                  <div>
                    <dt className="text-[#64748B]">Evidence &amp; level</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[#0F172A]">54 / 60</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Recency</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[#0F172A]">18 / 20</dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Availability</dt>
                    <dd className="mt-0.5 text-sm font-bold text-[#0F172A]">20 / 20</dd>
                  </div>
                </dl>
              </div>
            )}

            {activeStep === 'approval' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5]">
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    Compare resolution options
                  </span>
                  <div className="flex flex-wrap gap-1.5 rounded-lg bg-slate-200/70 p-1">
                    {(Object.keys(GAP_STRATEGIES) as GapStrategyId[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGapStrategy(key)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          gapStrategy === key
                            ? 'bg-white text-[#4F46E5] shadow-xs'
                            : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        {GAP_STRATEGIES[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                  <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                    {currentGap.costTime}
                  </p>
                  <p className="text-sm leading-6 text-[#0F172A]">{currentGap.recommendation}</p>
                  <ul className="space-y-1.5 text-xs text-[#475569]">
                    {currentGap.steps.map((stepText) => (
                      <li key={stepText} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                          aria-hidden="true"
                        />
                        <span>{stepText}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                  <span className="text-xs text-[#475569]">
                    {previewApproved
                      ? 'Roster assignment marked approved (preview).'
                      : 'Test interactive Lead approval:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewApproved((prev) => !prev)}
                    aria-pressed={previewApproved}
                    className={`min-h-10 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-[#4F46E5] inline-flex items-center gap-1.5 whitespace-nowrap ${
                      previewApproved
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-[#4F46E5] text-white hover:bg-[#4338CA]'
                    }`}
                  >
                    {previewApproved && <Check className="h-4 w-4" aria-hidden="true" />}
                    {previewApproved ? 'Approved by Lead' : 'Approve assignment'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: Interactive Evidence & Proof Explorer */}
      <section
        id="evidence-proof"
        aria-labelledby="evidence-proof-heading"
        className="card-top-accent scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.08)] sm:p-10"
      >
        <div className="grid grid-cols-1 gap-8 border-b border-[#E2E8F0] pb-8 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-between space-y-5 lg:col-span-7">
            <div>
              <p className="text-sm font-semibold text-[#4F46E5]">
                Verified skill evidence
              </p>
              <h2
                id="evidence-proof-heading"
                className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[#0F172A] sm:text-3xl text-balance"
              >
                Every match shows the exact project quote and math behind it
              </h2>
              <p className="mt-3 text-base leading-7 text-[#475569]">
                Compare traditional title-only HR search against quote-backed project evidence across Nimbus Retail&apos;s 60 employee records.
              </p>
            </div>

            {/* Interactive Before / After Comparison Toggle */}
            <div className="rounded-xl border border-[#E2E8F0] bg-slate-50/75 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#475569]">
                  Compare search approach
                </span>
                <div className="flex rounded-lg bg-slate-200/75 p-1">
                  <button
                    type="button"
                    onClick={() => setComparisonMode('before')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      comparisonMode === 'before'
                        ? 'bg-white text-[#9F1239] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Title-Only Search
                  </button>
                  <button
                    type="button"
                    onClick={() => setComparisonMode('after')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      comparisonMode === 'after'
                        ? 'bg-white text-[#0F766E] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Evidence Discovery
                  </button>
                </div>
              </div>

              {comparisonMode === 'before' ? (
                <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-4 text-sm">
                  <p className="font-bold text-[#9F1239]">
                    Result: Misses internal builders outside Engineering titles
                  </p>
                  <p className="text-[#475569]">
                    Searching strictly by &ldquo;Frontend Engineer&rdquo; or exact &ldquo;ReactJS&rdquo; string overlooks store operations and customer care colleagues who shipped production React + PostgreSQL tools—pushing teams toward expensive 8-week external requisitions.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-4 text-sm">
                  <p className="font-bold text-[#0F766E] tabular-nums">
                    Result: 4 hidden internal contributors surfaced in seconds
                  </p>
                  <p className="text-[#475569]">
                    Alias normalization merges React.js, ReactJS, Prophet, and Postgres, surfacing verifiable evidence quotes with transparent 60/20/20 deterministic scoring and zero demographic bias.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-full min-h-[240px] w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-gradient-to-br from-[#EEF2FF] via-white to-[#F5F3FF]">
              <img
                src="/src/assets/images/hidden_talent_workspace_1797099576113.jpg"
                alt="Retail operations coordinator analyzing store replenishment code and demand forecasts on a laptop"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-4 text-white">
                <p className="text-xs font-semibold text-indigo-200">
                  Real project evidence · Zero surveillance
                </p>
                <p className="mt-0.5 text-sm font-semibold">
                  Evaluated only from shared Confluence, Jira, and repo project notes.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Filterable Evidence Cards */}
        <div className="mt-8 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-lg font-bold text-[#0F172A]">
              Explore sample Nimbus Retail profiles
            </h3>
            <div
              role="tablist"
              aria-label="Filter proof highlights"
              className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
            >
              {PROOF_TABS.map((tab) => {
                const active = proofFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setProofFilter(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#4F46E5] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredProof.map((item) => {
              const isExpanded = expandedProofId === item.id;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#CBD5E1]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#475569]">
                          {item.categoryLabel}
                          {item.isHiddenTalent && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-bold text-[#92400E]">Beyond job title</span>
                            </>
                          )}
                        </p>
                        <h4 className="mt-1 text-lg font-bold text-[#0F172A]">{item.name}</h4>
                        <p className="text-sm text-[#475569]">
                          {item.jobTitle} · {item.department}
                        </p>
                      </div>
                      <span className="shrink-0 text-xl font-bold text-[#4F46E5] tabular-nums">
                        {item.matchScore}%
                      </span>
                    </div>

                    <p className="mt-4 border-t border-[#E2E8F0] pt-3 text-sm leading-6 text-[#0F172A]">
                      &ldquo;{item.quote}&rdquo;
                    </p>
                    <p className="mt-1.5 text-xs text-[#64748B]">{item.source}</p>

                    {isExpanded && (
                      <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3 text-xs">
                        <div className="flex flex-wrap gap-4 text-[#0F172A] tabular-nums">
                          <span>
                            Evidence: <strong>{item.evidencePts}/60</strong>
                          </span>
                          <span>
                            Recency: <strong>{item.recencyPts}/20</strong>
                          </span>
                          <span>
                            Capacity: <strong>{item.capacityPct}%</strong>
                          </span>
                        </div>
                        <p className="text-[#475569]">
                          Matched aliases: <span className="font-medium text-[#0F172A]">{item.matchedAliases}</span>
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProofId(isExpanded ? '' : item.id)
                      }
                      aria-expanded={isExpanded}
                      className="min-h-10 rounded-lg px-2 text-xs font-semibold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5] whitespace-nowrap"
                    >
                      {isExpanded ? 'Hide score math' : 'Inspect score math'}
                    </button>
                    <button
                      type="button"
                      onClick={onDemoSignIn}
                      className="min-h-10 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 focus-visible:outline-[#4F46E5] whitespace-nowrap"
                    >
                      Compare in live demo
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: Pre-Footer Call-to-Action */}
      <section
        id="get-started"
        aria-labelledby="cta-heading"
        className="card-top-accent scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.08)] sm:p-10"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F766E]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Privacy-first · No protected attributes · Human Lead sign-off</span>
            </div>
            <h2
              id="cta-heading"
              className="text-2xl font-bold tracking-[-0.025em] text-[#0F172A] sm:text-3xl text-balance"
            >
              Start staffing projects with talent you already have
            </h2>
            <p className="text-base leading-7 text-[#475569]">
              Sign in with email, Google, or GitHub to save your organization&apos;s workspace, or jump straight into the 60-employee Nimbus Retail Instant Demo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onDemoSignIn}
              className="min-h-11 rounded-xl bg-[#4F46E5] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4338CA] focus-visible:outline-[#4F46E5] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Try Instant Demo
            </button>
            <button
              type="button"
              onClick={() => onSelectAuthMode('signup')}
              className="min-h-11 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 focus-visible:outline-[#4F46E5] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#4F46E5]" aria-hidden="true" />
              Sign Up Free
            </button>
            <button
              type="button"
              onClick={() => onSelectAuthMode('signin')}
              className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5] whitespace-nowrap"
            >
              Sign In
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
