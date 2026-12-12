import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, GitCompare, ShieldCheck, Sparkles } from 'lucide-react';

interface FeaturePillar {
  id: 'hidden' | 'evidence' | 'gaps' | 'humans';
  index: string;
  title: string;
  tagline: string;
  description: string;
  metricValue: string;
  metricLabel: string;
  exampleSource: string;
  exampleOutcome: string;
  icon: typeof Sparkles;
}

const PILLARS: FeaturePillar[] = [
  {
    id: 'hidden',
    index: '01.',
    title: 'Find Hidden Talent',
    tagline: 'Spot skills that job titles miss.',
    description:
      'Many capable builders hold Store Operations, Merchandising, or Customer Care titles. Project-log extraction uncovers verified React, SQL, Python, and forecasting expertise across every department.',
    metricValue: '60/20/20',
    metricLabel: 'Evidence, recency, and availability weights',
    exampleSource: 'Store Operations Coordinator · Confluence log',
    exampleOutcome: 'Surfaces 92% match for Demand-Forecasting Frontend work.',
    icon: Sparkles,
  },
  {
    id: 'evidence',
    index: '02.',
    title: 'See the Evidence',
    tagline: 'Every skill shows where it came from.',
    description:
      'No black-box AI scores. Every extracted skill displays the verbatim quote, Confluence/Jira/GitHub source context, recency in months, and merged alias variants side by side.',
    metricValue: '100%',
    metricLabel: 'Quote-backed skill claims with recency',
    exampleSource: 'Holiday Promo Lift Study · 1mo ago',
    exampleOutcome: 'Prophet & SARIMA unified under Time-Series Forecasting.',
    icon: Eye,
  },
  {
    id: 'gaps',
    index: '03.',
    title: 'Close the Gap',
    tagline: 'Compare training, moving and hiring.',
    description:
      'When no internal colleague hits 100% of required proficiency levels, Leads compare internal upskilling, cross-department rotation, and scoped external hiring in one place.',
    metricValue: '2–4 wks',
    metricLabel: 'Typical internal upskill vs 8-week external hire',
    exampleSource: 'Nimbus Store Demand-Forecasting Dashboard',
    exampleOutcome: 'Identifies 1 targeted SQL training path instead of 2 new headcounts.',
    icon: GitCompare,
  },
  {
    id: 'humans',
    index: '04.',
    title: 'Humans Decide',
    tagline: 'A lead approves every assignment.',
    description:
      'The platform recommends and ranks deterministically—with zero demographic, age, gender, or surveillance data. Employees can self-correct their profiles, and Leads make every final decision.',
    metricValue: 'Zero',
    metricLabel: 'Automated assignments without Lead approval',
    exampleSource: 'Role-scoped Firestore & Lead review workflow',
    exampleOutcome: 'Full audit trail on every approved or declined match.',
    icon: ShieldCheck,
  },
];

interface FeaturesSectionProps {
  onDemoSignIn?: () => void;
  onSelectAuthMode?: (mode: 'signin' | 'signup') => void;
}

export default function FeaturesSection({
  onDemoSignIn,
  onSelectAuthMode,
}: FeaturesSectionProps) {
  const [selectedId, setSelectedId] = useState<FeaturePillar['id']>('hidden');
  const activePillar = PILLARS.find((p) => p.id === selectedId) ?? PILLARS[0];
  const ActiveIcon = activePillar.icon;

  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="relative scroll-mt-28 bg-[#1E1B4B] py-16 text-white sm:py-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_0%,rgba(124,58,237,0.34)_0%,rgba(79,70,229,0.2)_45%,transparent_80%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1100px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-indigo-200">
              Platform capabilities
            </p>
            <h2
              id="features-heading"
              className="mt-2 text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl text-balance"
            >
              Four ways Human Capital Exchange transforms internal mobility
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-indigo-100/90">
            Select any capability below to inspect how deterministic matching, verbatim evidence, and Lead governance work together.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Interactive 4-Card Selector Grid */}
          <div
            role="tablist"
            aria-label="Platform capabilities"
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7"
          >
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const isSelected = pillar.id === selectedId;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(pillar.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out focus-visible:outline-white ${
                    isSelected
                      ? '-translate-y-0.5 border-indigo-300/70 bg-white text-[#0F172A] shadow-[0_14px_30px_rgba(15,23,42,0.32)]'
                      : 'border-white/15 bg-white/[0.06] text-white hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/[0.11]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        isSelected ? 'text-[#4F46E5]' : 'text-indigo-200'
                      }`}
                    >
                      {pillar.index}
                    </span>
                    <Icon
                      className={`h-5 w-5 shrink-0 ${
                        isSelected ? 'text-[#4F46E5]' : 'text-indigo-200'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-6">
                    <h3
                      className={`text-xl font-bold tracking-[-0.02em] ${
                        isSelected ? 'text-[#0F172A]' : 'text-white'
                      }`}
                    >
                      {pillar.title}
                    </h3>
                    <p
                      className={`mt-1.5 text-sm leading-6 ${
                        isSelected ? 'text-[#475569]' : 'text-indigo-100/85'
                      }`}
                    >
                      {pillar.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Detail Panel */}
          <div
            role="tabpanel"
            aria-label={activePillar.title}
            className="flex flex-col justify-between rounded-2xl border border-white/20 bg-slate-950/55 p-6 backdrop-blur-xs sm:p-7 lg:col-span-5"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-4">
                <div className="flex items-center gap-2.5">
                  <ActiveIcon className="h-5 w-5 text-indigo-300" aria-hidden="true" />
                  <span className="text-base font-bold text-white">
                    {activePillar.index} {activePillar.title}
                  </span>
                </div>
                <span className="text-lg font-bold text-indigo-300 tabular-nums">
                  {activePillar.metricValue}
                </span>
              </div>

              <p className="text-sm leading-7 text-slate-100 sm:text-base">
                {activePillar.description}
              </p>

              <div className="space-y-2 border-t border-white/15 pt-4 text-xs text-indigo-100">
                <p className="font-semibold text-white">
                  {activePillar.metricLabel}
                </p>
                <div className="flex items-start gap-2 text-indigo-100/90">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                  <span>
                    {activePillar.exampleSource} — {activePillar.exampleOutcome}
                  </span>
                </div>
              </div>
            </div>

            {(onDemoSignIn || onSelectAuthMode) && (
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/15 pt-5">
                {onDemoSignIn && (
                  <button
                    type="button"
                    onClick={onDemoSignIn}
                    className="min-h-11 rounded-xl bg-white px-4 text-sm font-semibold text-[#1E1B4B] transition-colors hover:bg-indigo-50 focus-visible:outline-white inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    Try Instant Demo
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                )}
                {onSelectAuthMode && (
                  <button
                    type="button"
                    onClick={() => onSelectAuthMode('signup')}
                    className="min-h-11 rounded-xl border border-white/25 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-white whitespace-nowrap"
                  >
                    Sign Up
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
