import { handleCardTilt, resetCardTilt, useRevealOnce } from '../lib/tilt3d';
import type { SkillGapRecommendation, StaffingMetrics } from '../types/exchange';

interface SkillGapCardProps {
  skillGaps: SkillGapRecommendation[];
  metrics: StaffingMetrics;
  hasRequiredSkills: boolean;
  onGoToMatch?: () => void;
}

export function SkillGapCard({
  skillGaps,
  metrics,
  hasRequiredSkills,
  onGoToMatch,
}: SkillGapCardProps) {
  const reveal = useRevealOnce<HTMLElement>();

  return (
    <section
      id="skill-gaps"
      ref={reveal.ref}
      aria-labelledby="skill-gap-heading"
      className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
        reveal.visible ? 'reveal-section-visible' : ''
      }`}
    >
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
        Workforce plan
      </p>
      <h2
        id="skill-gap-heading"
        className="heading-gradient-accent mt-3 w-fit text-2xl font-bold tracking-[-0.02em] sm:text-3xl"
      >
        Skill gap
      </h2>

      {!hasRequiredSkills ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <p className="text-base font-medium text-[#0F172A]">
            Extract or review required project skills first to generate a Move / Train / Hire plan.
          </p>
          {onGoToMatch && (
            <button
              type="button"
              onClick={onGoToMatch}
              className="mt-4 min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-6 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.24)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] active:translate-y-[4px] active:shadow-[0_2px_0_#3730A3] focus-visible:outline-[#4F46E5]"
            >
              Go to Project Match
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <div
              onMouseMove={(e) => handleCardTilt(e, 4, 6)}
              onMouseLeave={resetCardTilt}
              className="card-3d-tilt rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-5 shadow-[0_5px_0_#99F6E4,0_10px_20px_rgba(15,118,110,0.12)]"
            >
              <p className="text-base font-semibold text-[#0F766E]">Filled internally</p>
              <p className="mt-2 text-3xl font-bold text-[#0F766E] tabular-nums">
                {metrics.internalApprovedCount}
              </p>
              <p className="mt-1 text-base text-[#0F766E] tabular-nums">
                {metrics.internalFillRatePct}% filled by Lead approval
              </p>
            </div>

            <div
              onMouseMove={(e) => handleCardTilt(e, 4, 6)}
              onMouseLeave={resetCardTilt}
              className="card-3d-tilt rounded-xl border border-indigo-200 bg-[#EEF2FF] p-5 shadow-[0_5px_0_#C7D2FE,0_10px_20px_rgba(79,70,229,0.12)]"
            >
              <p className="text-base font-semibold text-[#4F46E5]">Awaiting approval</p>
              <p className="mt-2 text-3xl font-bold text-[#0F172A] tabular-nums">
                {metrics.awaitingApprovalCount}
              </p>
              <p className="mt-1 text-base text-[#475569]">
                Internal matches ready for review
              </p>
            </div>

            <div
              onMouseMove={(e) => handleCardTilt(e, 4, 6)}
              onMouseLeave={resetCardTilt}
              className="card-3d-tilt rounded-xl border border-[#E2E8F0] bg-slate-50 p-5 shadow-[0_5px_0_#CBD5E1,0_10px_20px_rgba(15,23,42,0.08)]"
            >
              <p className="text-base font-semibold text-[#0F172A]">External hires</p>
              <p className="mt-2 text-3xl font-bold text-[#0F172A] tabular-nums">
                {metrics.externalHiresNeeded}
              </p>
              <p className="mt-1 text-base text-[#475569]">
                {metrics.externalHiresNeeded === 0
                  ? 'No external search needed'
                  : 'No suitable internal match'}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#0F172A]">
            <span className="tabular-nums">
              {metrics.internalApprovedCount} of {metrics.totalRolesNeeded} roles filled internally
            </span>
            <span className="rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1 text-sm font-bold text-[#92400E] shadow-[0_2px_0_#FDE68A] tabular-nums">
              Hidden talent rate: {metrics.hiddenTalentRatePct}% ({metrics.hiddenTalentApprovedCount} of{' '}
              {metrics.internalApprovedCount} approved)
            </span>
          </div>

          <div
            className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200 shadow-inner"
            role="progressbar"
            aria-valuenow={metrics.internalApprovedCount}
            aria-valuemin={0}
            aria-valuemax={metrics.totalRolesNeeded}
            aria-label={`${metrics.internalApprovedCount} of ${metrics.totalRolesNeeded} roles filled internally`}
          >
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all duration-300 motion-reduce:transition-none"
              style={{ width: `${metrics.internalFillRatePct}%` }}
            />
          </div>

          <div className="mt-8 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {skillGaps.map((gap, index) => (
              <article
                key={`${gap.roleName || gap.canonicalName}-${index}`}
                className="grid gap-4 py-6 sm:grid-cols-[1fr_auto] sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-lg font-bold text-[#0F172A]">
                      {gap.roleName || gap.canonicalName}
                    </h3>
                    <span
                      className={`rounded-full px-3 py-1 text-sm font-bold shadow-[0_2px_0_rgba(15,23,42,0.08)] ${
                        gap.action === 'Train'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : gap.action === 'Hire'
                          ? 'bg-[#FFE4E6] text-[#9F1239]'
                          : 'bg-[#EEF2FF] text-[#4F46E5]'
                      }`}
                    >
                      {gap.action}
                    </span>
                  </div>
                  <p className="mt-2 text-base leading-7 text-[#475569]">{gap.summary}</p>
                </div>
                <div className="w-fit rounded-xl border border-[#E2E8F0] bg-slate-100 px-4 py-2 text-base font-bold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] tabular-nums">
                  Est. {gap.estimatedTime}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
