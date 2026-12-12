import { useEffect, useMemo } from 'react';
import { Check, CheckCircle2, Columns3, Plus, X } from 'lucide-react';
import { canonicalizeSkillName } from '../lib/skillAliases';
import type {
  AssignmentDecision,
  MatchedSkillDetail,
  ProjectAssignment,
  RankedCandidate,
  RequiredSkill,
  UserRole,
} from '../types/exchange';

interface CandidateComparisonModalProps {
  open: boolean;
  onClose: () => void;
  candidates: RankedCandidate[];
  allRankedCandidates: RankedCandidate[];
  requiredSkills: RequiredSkill[];
  assignmentsByEmployeeId: Map<string, ProjectAssignment>;
  role: UserRole;
  activeProjectId: string | null;
  decidingEmployeeId: string | null;
  onDecideAssignment: (
    candidate: RankedCandidate,
    decision: AssignmentDecision,
    note: string
  ) => Promise<void>;
  onRemoveCandidate: (employeeId: string) => void;
  onAddCandidate: (employeeId: string) => void;
}

function levelLabel(level: number): string {
  if (level <= 1) return 'Awareness';
  if (level === 2) return 'Basic';
  if (level === 3) return 'Intermediate';
  if (level === 4) return 'Advanced';
  return 'Expert';
}

function findMatchedDetail(
  candidate: RankedCandidate,
  req: RequiredSkill
): MatchedSkillDetail | undefined {
  const reqCanon = canonicalizeSkillName(req.canonicalName || req.name).toLowerCase();
  const reqRaw = req.name.toLowerCase();
  return candidate.matchedSkills.find(
    (m) =>
      m.canonicalName.toLowerCase() === reqCanon ||
      m.requiredSkill.toLowerCase() === reqRaw
  );
}

export function CandidateComparisonModal({
  open,
  onClose,
  candidates,
  allRankedCandidates,
  requiredSkills,
  assignmentsByEmployeeId,
  role,
  activeProjectId,
  decidingEmployeeId,
  onDecideAssignment,
  onRemoveCandidate,
  onAddCandidate,
}: CandidateComparisonModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const selectedIds = useMemo(
    () => new Set(candidates.map((c) => c.employee.id)),
    [candidates]
  );

  const availableToAdd = useMemo(
    () => allRankedCandidates.filter((c) => !selectedIds.has(c.employee.id)).slice(0, 15),
    [allRankedCandidates, selectedIds]
  );

  if (!open) return null;

  const colCount = Math.max(1, candidates.length);
  const gridColsClass =
    colCount === 1
      ? 'lg:grid-cols-1'
      : colCount === 2
        ? 'lg:grid-cols-2'
        : 'lg:grid-cols-3';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-[#0F172A] shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
        {/* Modal Header */}
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-slate-50/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#4F46E5]">
              <Columns3 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Side-by-side candidate evaluation</span>
            </div>
            <h2
              id="compare-modal-title"
              className="mt-1 truncate text-xl font-bold tracking-[-0.02em] text-[#0F172A] sm:text-2xl"
            >
              Comparing {candidates.length} ranked{' '}
              {candidates.length === 1 ? 'candidate' : 'candidates'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {candidates.length < 3 && availableToAdd.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="add-compare-candidate" className="sr-only">
                  Add candidate to comparison
                </label>
                <div className="relative flex items-center">
                  <Plus
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[#4F46E5]"
                    aria-hidden="true"
                  />
                  <select
                    id="add-compare-candidate"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        onAddCandidate(e.target.value);
                      }
                    }}
                    className="min-h-11 rounded-xl border border-[#CBD5E1] bg-white pl-9 pr-4 text-sm font-semibold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                  >
                    <option value="">Add candidate...</option>
                    {availableToAdd.map((entry) => (
                      <option key={entry.employee.id} value={entry.employee.id}>
                        {entry.employee.fullName} ({Math.round(entry.totalScore)}% match)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison modal"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-100 focus-visible:outline-[#4F46E5] whitespace-nowrap shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Close
            </button>
          </div>
        </div>

        {/* Scrollable Comparison Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {candidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-base text-[#475569]">
              Select up to 3 candidates from the ranked list to compare their skills and project evidence side by side.
            </div>
          ) : (
            <div className="space-y-8">
              {/* Candidate Summary Columns */}
              <section aria-label="Candidate overview and scores">
                <div className={`grid grid-cols-1 gap-4 ${gridColsClass}`}>
                  {candidates.map((candidate, index) => {
                    const assignment = assignmentsByEmployeeId.get(candidate.employee.id);
                    const isApproved = assignment?.decision === 'approved';
                    const isDeclined = assignment?.decision === 'declined';
                    const isBusy = decidingEmployeeId === candidate.employee.id;
                    const canDecide = role === 'Lead' && Boolean(activeProjectId) && !isBusy;

                    return (
                      <div
                        key={candidate.employee.id}
                        className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-slate-50/50 p-5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#475569] tabular-nums">
                                Candidate {index + 1}
                                {candidate.isHiddenTalent && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="font-bold text-[#92400E]">Hidden talent</span>
                                  </>
                                )}
                              </p>
                              <h3 className="mt-1 truncate text-lg font-bold text-[#0F172A]">
                                {candidate.employee.fullName}
                              </h3>
                              <p className="mt-0.5 text-sm text-[#475569]">
                                {candidate.employee.jobTitle} · {candidate.employee.department}
                              </p>
                            </div>

                            {candidates.length > 1 && (
                              <button
                                type="button"
                                onClick={() => onRemoveCandidate(candidate.employee.id)}
                                aria-label={`Remove ${candidate.employee.fullName} from comparison`}
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#64748B] transition-colors hover:border-[#E2E8F0] hover:bg-white hover:text-[#0F172A] focus-visible:outline-[#4F46E5]"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>

                          {/* Overall & Breakdown Metrics */}
                          <div className="mt-4 border-t border-[#E2E8F0] pt-4">
                            <div className="flex items-baseline justify-between">
                              <span className="text-sm font-semibold text-[#475569]">
                                Composite match
                              </span>
                              <span className="text-2xl font-bold text-[#4F46E5] tabular-nums">
                                {Math.round(candidate.totalScore)}%
                              </span>
                            </div>

                            <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E2E8F0] pt-3 text-xs tabular-nums">
                              <div>
                                <dt className="text-[#64748B]">Evidence</dt>
                                <dd className="mt-0.5 font-bold text-[#0F172A]">
                                  {Math.round(candidate.evidenceScore)}/60
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Recency</dt>
                                <dd className="mt-0.5 font-bold text-[#0F172A]">
                                  {Math.round(candidate.recencyScore)}/20
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">Capacity</dt>
                                <dd className="mt-0.5 font-bold text-[#0F172A]">
                                  {candidate.employee.availabilityPct}%
                                </dd>
                              </div>
                            </dl>

                            <p className="mt-3 text-xs text-[#475569] tabular-nums">
                              {candidate.employee.availabilityStatus} · Last project{' '}
                              {candidate.employee.lastProjectMonthsAgo}mo ago
                            </p>
                          </div>
                        </div>

                        {/* Decision Actions */}
                        <div className="mt-4 flex items-center gap-2 border-t border-[#E2E8F0] pt-4">
                          <button
                            type="button"
                            disabled={!canDecide}
                            onClick={() =>
                              onDecideAssignment(
                                candidate,
                                'declined',
                                assignment?.note ?? ''
                              )
                            }
                            aria-pressed={isDeclined}
                            className={`min-h-11 flex-1 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap ${
                              isDeclined
                                ? 'border-[#FECDD3] bg-[#FFE4E6] text-[#9F1239]'
                                : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-100'
                            }`}
                          >
                            {isDeclined ? 'Declined' : 'Decline'}
                          </button>
                          <button
                            type="button"
                            disabled={!canDecide}
                            onClick={() =>
                              onDecideAssignment(
                                candidate,
                                'approved',
                                assignment?.note ?? ''
                              )
                            }
                            aria-pressed={isApproved}
                            className={`min-h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-55 inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                              isApproved
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-[#4F46E5] text-white hover:bg-[#4338CA]'
                            }`}
                          >
                            {isApproved && <Check className="h-4 w-4" aria-hidden="true" />}
                            {isBusy ? 'Saving...' : isApproved ? 'Approved' : 'Approve'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Synchronized Skill-by-Skill Evidence Matrix */}
              <section aria-labelledby="compare-skills-heading" className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <h3
                    id="compare-skills-heading"
                    className="text-base font-bold text-[#0F172A]"
                  >
                    Required skills &amp; project evidence matrix
                  </h3>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {requiredSkills.length} target{' '}
                    {requiredSkills.length === 1 ? 'skill' : 'skills'} aligned across candidates
                  </p>
                </div>

                <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
                  {requiredSkills.map((req) => (
                    <div key={req.id} className="p-4 sm:p-5">
                      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-sm font-bold text-[#0F172A]">
                          {req.canonicalName || req.name}
                        </p>
                        <p className="text-xs font-medium text-[#475569] tabular-nums">
                          Target L{req.requiredLevel} ({levelLabel(req.requiredLevel)}) · Weight{' '}
                          {req.weight}x
                        </p>
                      </div>

                      <div className={`grid grid-cols-1 gap-4 ${gridColsClass}`}>
                        {candidates.map((candidate) => {
                          const match = findMatchedDetail(candidate, req);
                          const meetsTarget =
                            match !== undefined &&
                            match.employeeLevel >= req.requiredLevel;

                          return (
                            <div
                              key={`${req.id}_${candidate.employee.id}`}
                              className="border-t border-slate-100 pt-3 lg:border-t-0 lg:border-r lg:border-slate-100 lg:pt-0 lg:pr-4 lg:last:border-r-0 lg:last:pr-0"
                            >
                              <p className="mb-1 text-xs font-semibold text-[#64748B] lg:hidden">
                                {candidate.employee.fullName}
                              </p>

                              {match ? (
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                    <span
                                      className={`inline-flex items-center gap-1 font-bold ${
                                        meetsTarget
                                          ? 'text-[#0F766E]'
                                          : 'text-[#92400E]'
                                      }`}
                                    >
                                      {meetsTarget && (
                                        <CheckCircle2
                                          className="h-3.5 w-3.5 shrink-0"
                                          aria-hidden="true"
                                        />
                                      )}
                                      {meetsTarget ? 'Meets target' : 'Below target'} · L
                                      {match.employeeLevel}/L{req.requiredLevel}
                                    </span>
                                    <span className="text-[#64748B]">
                                      {match.monthsAgo}mo ago
                                    </span>
                                  </div>

                                  <p className="text-sm leading-6 text-[#0F172A]">
                                    &ldquo;{match.evidenceQuote}&rdquo;
                                  </p>

                                  <p className="text-xs text-[#64748B]">
                                    {match.sourceContext}
                                    {match.aliasesFound.length > 0 &&
                                      ` · Matched: ${match.aliasesFound.join(', ')}`}
                                    {match.isHiddenForTitle && ' · Beyond job title'}
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <p className="text-xs font-semibold text-[#9F1239]">
                                    No documented evidence
                                  </p>
                                  <p className="text-xs text-[#64748B]">
                                    Not observed in {candidate.employee.fullName}&apos;s internal
                                    project logs.
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Additional Skills & Gap Summary */}
              <section aria-labelledby="compare-additional-heading" className="space-y-3">
                <h3
                  id="compare-additional-heading"
                  className="text-base font-bold text-[#0F172A]"
                >
                  Additional documented skills &amp; gap summary
                </h3>

                <div className={`grid grid-cols-1 gap-4 ${gridColsClass}`}>
                  {candidates.map((candidate) => {
                    const matchedCanonSet = new Set(
                      candidate.matchedSkills.map((m) => m.canonicalName.toLowerCase())
                    );
                    const otherSkills = candidate.employee.extractedSkills.filter(
                      (s) => !matchedCanonSet.has(s.canonicalName.toLowerCase())
                    );

                    return (
                      <div
                        key={`extra_${candidate.employee.id}`}
                        className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4"
                      >
                        <div>
                          <p className="text-xs font-bold text-[#0F172A]">
                            {candidate.employee.fullName}
                          </p>
                          <p className="mt-1 text-xs text-[#475569]">
                            {candidate.missingSkills.length === 0
                              ? 'Covers all target project levels.'
                              : `Gaps: ${candidate.missingSkills
                                  .map((ms) =>
                                    ms.status === 'missing'
                                      ? `${ms.canonicalName} (missing)`
                                      : `${ms.canonicalName} (L${ms.employeeLevel}/L${ms.requiredLevel})`
                                  )
                                  .join(', ')}`}
                          </p>
                        </div>

                        <div className="border-t border-slate-100 pt-3">
                          <p className="text-xs font-semibold text-[#64748B]">
                            Other verified skills
                          </p>
                          {otherSkills.length === 0 ? (
                            <p className="mt-1 text-xs text-[#64748B]">
                              All extracted skills match this project.
                            </p>
                          ) : (
                            <ul className="mt-1.5 space-y-1 text-xs text-[#0F172A] tabular-nums">
                              {otherSkills.slice(0, 5).map((skill) => (
                                <li key={skill.canonicalName}>
                                  <span className="font-semibold">{skill.canonicalName}</span>
                                  <span className="text-[#64748B]">
                                    {' '}
                                    · L{skill.level} · {skill.monthsAgo}mo ago
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-slate-50/80 px-5 py-3.5 text-xs text-[#475569] sm:px-7">
          <span>
            {role !== 'Lead'
              ? 'Switch to Lead role in the header menu to approve or decline candidates.'
              : !activeProjectId
                ? 'Save this project first to record approval decisions.'
                : 'Approvals and declines update the active project roster immediately.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-xl bg-[#4F46E5] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#4338CA] focus-visible:outline-[#4F46E5]"
          >
            Done comparing
          </button>
        </div>
      </div>
    </div>
  );
}
