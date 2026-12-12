import { useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Columns3,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_PROJECT_BRIEF } from '../data/nimbusEmployees';
import { analyzeSkillGaps, computeStaffingMetrics, rankEmployeesDeterministic } from '../lib/ranking';
import { canonicalizeSkillName } from '../lib/skillAliases';
import { handleCardTilt, resetCardTilt, useRevealOnce } from '../lib/tilt3d';
import { CandidateComparisonModal } from './CandidateComparisonModal';
import { SkillGapCard } from './SkillGapCard';
import type {
  AssignmentDecision,
  EmployeeProfile,
  MatchedSkillDetail,
  ProjectAssignment,
  RankedCandidate,
  RequiredSkill,
  UserRole,
} from '../types/exchange';

interface MatchStudioProps {
  role: UserRole;
  employees: EmployeeProfile[];
  activeProjectId: string | null;
  projectTitle: string;
  projectDescription: string;
  requiredSkills: RequiredSkill[];
  assignments: ProjectAssignment[];
  onChangeTitle: (val: string) => void;
  onChangeDescription: (val: string) => void;
  onChangeRequiredSkills: (skills: RequiredSkill[]) => void;
  onExtractProjectSkills: () => Promise<void>;
  onSaveProject: () => Promise<void>;
  onDecideAssignment: (candidate: RankedCandidate, decision: AssignmentDecision, note: string) => Promise<void>;
  onTriggerEmployeeExtraction: () => Promise<void>;
  extractingProject: boolean;
  savingProject: boolean;
  extractingEmployees: boolean;
  extractionProgress: { done: number; total: number } | null;
  decidingEmployeeId: string | null;
  aiError: string | null;
}

function levelNumberToLabel(level: number): 'Basic' | 'Intermediate' | 'Advanced' {
  if (level <= 2) return 'Basic';
  if (level === 3) return 'Intermediate';
  return 'Advanced';
}

function labelToLevelNumber(label: string): number {
  if (label === 'Basic') return 2;
  if (label === 'Advanced') return 4;
  return 3;
}

export function MatchStudio({
  role,
  employees,
  activeProjectId,
  projectTitle,
  projectDescription,
  requiredSkills,
  assignments,
  onChangeTitle,
  onChangeDescription,
  onChangeRequiredSkills,
  onExtractProjectSkills,
  onSaveProject,
  onDecideAssignment,
  onTriggerEmployeeExtraction,
  extractingProject,
  savingProject,
  extractingEmployees,
  extractionProgress,
  decidingEmployeeId,
  aiError,
}: MatchStudioProps) {
  const [projectError, setProjectError] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const projectInputRef = useRef<HTMLTextAreaElement>(null);
  const projectReveal = useRevealOnce<HTMLElement>();
  const skillsReveal = useRevealOnce<HTMLElement>();
  const matchesReveal = useRevealOnce<HTMLElement>();

  const unextractedCount = useMemo(
    () => employees.filter((e) => !e.skillsExtractedAt).length,
    [employees]
  );

  const assignmentByEmployeeId = useMemo(() => {
    const map = new Map<string, ProjectAssignment>();
    for (const a of assignments) {
      map.set(a.employeeId, a);
    }
    return map;
  }, [assignments]);

  const { ranked, excludedUnavailableCount } = useMemo(
    () => rankEmployeesDeterministic(employees, requiredSkills),
    [employees, requiredSkills]
  );

  const skillGaps = useMemo(
    () => analyzeSkillGaps(requiredSkills, ranked, assignments),
    [requiredSkills, ranked, assignments]
  );

  const metrics = useMemo(
    () => computeStaffingMetrics(requiredSkills, assignments, skillGaps),
    [requiredSkills, assignments, skillGaps]
  );

  const comparedCandidates = useMemo(() => {
    const byId = new Map(ranked.map((candidate) => [candidate.employee.id, candidate]));
    return compareIds
      .map((id) => byId.get(id))
      .filter((candidate): candidate is RankedCandidate => Boolean(candidate));
  }, [ranked, compareIds]);

  const compareIdSet = useMemo(
    () => new Set(comparedCandidates.map((candidate) => candidate.employee.id)),
    [comparedCandidates]
  );

  const roleMatches = useMemo(() => {
    const usedEmployeeIds = new Set<string>();

    return requiredSkills.map((req) => {
      const reqCanonical = canonicalizeSkillName(req.canonicalName || req.name).toLowerCase();
      const reqRaw = req.name.toLowerCase();

      const candidatesWithMatch = ranked
        .map((candidate) => {
          const matchedSkill = candidate.matchedSkills.find(
            (m) =>
              m.canonicalName.toLowerCase() === reqCanonical ||
              m.requiredSkill.toLowerCase() === reqRaw
          );
          return matchedSkill ? { candidate, matchedSkill } : null;
        })
        .filter(
          (entry): entry is { candidate: RankedCandidate; matchedSkill: MatchedSkillDetail } =>
            entry !== null
        );

      candidatesWithMatch.sort((a, b) => {
        const aMeets = a.matchedSkill.employeeLevel >= req.requiredLevel ? 1 : 0;
        const bMeets = b.matchedSkill.employeeLevel >= req.requiredLevel ? 1 : 0;
        if (bMeets !== aMeets) return bMeets - aMeets;
        if (b.matchedSkill.employeeLevel !== a.matchedSkill.employeeLevel) {
          return b.matchedSkill.employeeLevel - a.matchedSkill.employeeLevel;
        }
        if (b.candidate.totalScore !== a.candidate.totalScore) {
          return b.candidate.totalScore - a.candidate.totalScore;
        }
        return a.candidate.employee.fullName.localeCompare(b.candidate.employee.fullName);
      });

      const unusedPick = candidatesWithMatch.find(
        (entry) => !usedEmployeeIds.has(entry.candidate.employee.id)
      );
      const chosen = unusedPick ?? candidatesWithMatch[0] ?? null;

      if (chosen) {
        usedEmployeeIds.add(chosen.candidate.employee.id);
      }

      return {
        req,
        candidate: chosen?.candidate ?? null,
        roleMatch: chosen?.matchedSkill ?? null,
      };
    });
  }, [requiredSkills, ranked]);

  const useSampleProject = () => {
    onChangeTitle(SAMPLE_PROJECT_BRIEF.title);
    onChangeDescription(SAMPLE_PROJECT_BRIEF.description);
    setProjectError('');
    projectInputRef.current?.focus();
  };

  const handleProjectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!projectDescription.trim()) {
      setProjectError('Please describe your project first.');
      projectInputRef.current?.focus();
      return;
    }

    setProjectError('');
    await onExtractProjectSkills();
  };

  const handleUpdateSkill = (id: string, patch: Partial<RequiredSkill>) => {
    onChangeRequiredSkills(
      requiredSkills.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const handleRemoveSkill = (id: string) => {
    onChangeRequiredSkills(requiredSkills.filter((s) => s.id !== id));
  };

  const handleShowMatchingPeople = async () => {
    if (role === 'Lead' && projectTitle.trim() && requiredSkills.length > 0) {
      await onSaveProject();
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    matchesReveal.ref.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const handleToggleCompare = (employeeId: string) => {
    const rankedSet = new Set(ranked.map((candidate) => candidate.employee.id));
    setCompareIds((prev) => {
      const valid = prev.filter((id) => rankedSet.has(id));
      if (valid.includes(employeeId)) {
        return valid.filter((id) => id !== employeeId);
      }
      if (valid.length >= 3) {
        return [...valid.slice(1), employeeId];
      }
      return [...valid, employeeId];
    });
  };

  const handleOpenComparison = () => {
    const selected = comparedCandidates.map((candidate) => candidate.employee.id);
    if (selected.length >= 2) {
      setCompareIds(selected);
      setCompareModalOpen(true);
      return;
    }

    const nextIds = [...selected];
    for (const candidate of ranked) {
      if (nextIds.length >= 3) break;
      if (!nextIds.includes(candidate.employee.id)) {
        nextIds.push(candidate.employee.id);
      }
    }
    setCompareIds(nextIds);
    setCompareModalOpen(true);
  };

  const handleRemoveFromCompare = (employeeId: string) => {
    setCompareIds((prev) => prev.filter((id) => id !== employeeId));
  };

  const handleAddToCompare = (employeeId: string) => {
    const rankedSet = new Set(ranked.map((candidate) => candidate.employee.id));
    setCompareIds((prev) => {
      const valid = prev.filter((id) => rankedSet.has(id));
      if (valid.includes(employeeId) || valid.length >= 3) return valid;
      return [...valid, employeeId];
    });
  };

  return (
    <div className="space-y-8">
      {/* Optional Employee Extraction Callout */}
      {employees.length > 0 && unextractedCount > 0 && (
        <section className="card-top-accent flex w-full flex-col gap-4 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="space-y-1">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
              Directory indexing
            </p>
            <p className="text-base font-bold text-[#0F172A]">
              {unextractedCount} of {employees.length} employee logs need Gemini skill extraction
            </p>
            <p className="text-sm leading-6 text-[#475569]">
              Extracts skills, merges aliases (ReactJS, React.js, React), and saves evidence quotes to Firestore.
            </p>
          </div>
          <button
            type="button"
            disabled={extractingEmployees}
            onClick={onTriggerEmployeeExtraction}
            className="min-h-11 shrink-0 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-5 text-sm font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {extractingEmployees ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {extractionProgress
                  ? `Analyzing ${extractionProgress.done}/${extractionProgress.total}...`
                  : 'Analyzing...'}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Analyze Employee Histories
              </>
            )}
          </button>
        </section>
      )}

      {/* AI Error Banner */}
      {aiError && (
        <div
          role="alert"
          className="flex w-full items-start gap-3 rounded-2xl border border-[#FECDD3] bg-[#FFE4E6] p-5 text-base text-[#9F1239] shadow-[0_4px_0_#FECDD3,0_10px_24px_rgba(15,23,42,0.06)]"
        >
          <AlertCircle className="mt-1 h-5 w-5 shrink-0 text-[#9F1239]" aria-hidden="true" />
          <div>
            <p className="font-bold text-[#9F1239]">Could not complete AI extraction</p>
            <p className="mt-1 text-sm leading-6 text-[#9F1239]">{aiError}</p>
          </div>
        </div>
      )}

      {/* CARD 1: "Who can do this project?" (never tilted — contains form & textarea) */}
      <section
        id="project-match"
        ref={projectReveal.ref}
        aria-labelledby="project-input-heading"
        className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
          projectReveal.visible ? 'reveal-section-visible' : ''
        }`}
      >
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
            Project input
          </p>
          <h1
            id="project-input-heading"
            className="heading-gradient-accent mx-auto w-fit text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
          >
            Who can do this project?
          </h1>
          <p className="mt-4 text-base leading-7 text-[#475569] sm:text-lg">
            Describe it in plain words. We&apos;ll find the skills and the people.
          </p>
        </div>

        <form onSubmit={handleProjectSubmit} className="mt-8">
          <label
            htmlFor="project-description"
            className="mb-3 block text-base font-semibold text-[#0F172A]"
          >
            Project description
          </label>
          <textarea
            ref={projectInputRef}
            id="project-description"
            value={projectDescription}
            onChange={(event) => {
              onChangeDescription(event.target.value);
              if (projectError) setProjectError('');
            }}
            aria-invalid={Boolean(projectError)}
            aria-describedby={projectError ? 'project-error' : 'project-help'}
            placeholder="Example: Nimbus Retail needs a demand-forecasting dashboard..."
            rows={7}
            maxLength={4000}
            className={`w-full resize-y rounded-xl border bg-white px-4 py-4 text-base leading-7 text-slate-900 shadow-inner transition-[border-color,box-shadow] duration-200 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-100 ${
              projectError ? 'border-red-600' : 'border-slate-300'
            }`}
          />
          <p id="project-help" className="sr-only">
            Describe the skills and outcomes your project needs.
          </p>
          {projectError && (
            <p
              id="project-error"
              role="alert"
              className="mt-2 text-base font-semibold text-red-700"
            >
              {projectError}
            </p>
          )}

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={useSampleProject}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5]"
            >
              Use sample project
            </button>
            <button
              type="submit"
              disabled={extractingProject}
              aria-live="polite"
              className="min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-7 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-[#4F46E5]"
            >
              {extractingProject ? 'Reading your project...' : 'Find my team'}
            </button>
          </div>
        </form>

        <ol
          aria-label="How team matching works"
          className="mt-10 grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-6 text-center text-base font-semibold text-[#475569] sm:grid-cols-3"
        >
          <li>
            <span className="text-[#4F46E5]">1.</span> Describe
          </li>
          <li>
            <span className="text-[#4F46E5]">2.</span> Review skills
          </li>
          <li>
            <span className="text-[#4F46E5]">3.</span> See people
          </li>
        </ol>
      </section>

      {/* CARD 2: "Review skills" (never tilted — contains select dropdowns) */}
      {requiredSkills.length > 0 && (
        <section
          ref={skillsReveal.ref}
          aria-labelledby="skill-review-heading"
          className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
            skillsReveal.visible ? 'reveal-section-visible' : ''
          }`}
        >
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
            Extracted by AI
          </p>
          <h2
            id="skill-review-heading"
            className="heading-gradient-accent mt-3 w-fit text-2xl font-bold tracking-[-0.02em] sm:text-3xl"
          >
            Review skills
          </h2>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {requiredSkills.map((skill) => {
              const skillId = `${skill.name.toLowerCase().replaceAll(' ', '-')}-${skill.id}`;

              return (
                <article
                  key={skill.id}
                  className="card-top-accent rounded-xl border border-[#E2E8F0] p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)]"
                >
                  <h3 className="text-lg font-bold text-[#0F172A]">{skill.name}</h3>
                  <label
                    htmlFor={`${skillId}-level`}
                    className="mt-5 block text-base font-semibold text-[#0F172A]"
                  >
                    Level
                  </label>
                  <select
                    id={`${skillId}-level`}
                    value={levelNumberToLabel(skill.requiredLevel)}
                    onChange={(event) =>
                      handleUpdateSkill(skill.id, {
                        requiredLevel: labelToLevelNumber(event.target.value),
                      })
                    }
                    className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-[#0F172A] shadow-sm focus:border-[#4F46E5] focus:outline-none focus:ring-4 focus:ring-indigo-100"
                  >
                    <option>Basic</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleRemoveSkill(skill.id)}
                    aria-label={`Remove ${skill.name}`}
                    className="mt-4 min-h-11 rounded-lg px-3 text-base font-semibold text-[#DC2626] transition-colors duration-200 hover:bg-[#FFE4E6] focus-visible:outline-[#DC2626]"
                  >
                    Remove
                  </button>
                </article>
              );
            })}
          </div>

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              disabled={savingProject}
              onClick={handleShowMatchingPeople}
              className="min-h-11 w-full rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-7 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-[#4F46E5] sm:w-auto"
            >
              {savingProject ? 'Saving...' : 'Show matching people'}
            </button>
          </div>
        </section>
      )}

      {/* CARD 3: "Matching people" */}
      {requiredSkills.length > 0 && (
        <section
          ref={matchesReveal.ref}
          aria-labelledby="matching-people-heading"
          className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
            matchesReveal.visible ? 'reveal-section-visible' : ''
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
                Ranked matches
              </p>
              <h2
                id="matching-people-heading"
                className="heading-gradient-accent mt-3 w-fit text-2xl font-bold tracking-[-0.02em] sm:text-3xl"
              >
                Matching people
              </h2>
              <p className="mt-2 text-sm text-[#475569] tabular-nums">
                Ranked in code (60% evidence &amp; level · 20% recency · 20% availability ·{' '}
                {excludedUnavailableCount} unavailable excluded)
              </p>
            </div>

            {unextractedCount < employees.length && ranked.length >= 2 && (
              <button
                type="button"
                onClick={handleOpenComparison}
                className="min-h-11 shrink-0 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-4 text-sm font-semibold text-[#4338CA] shadow-[0_3px_0_#C7D2FE] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E0E7FF] hover:shadow-[0_5px_0_#C7D2FE,0_8px_16px_rgba(79,70,229,0.14)] active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Columns3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {comparedCandidates.length >= 2
                  ? `Compare selected (${comparedCandidates.length})`
                  : 'Compare top candidates'}
              </button>
            )}
          </div>

          {unextractedCount === employees.length ? (
            <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-base text-slate-600">
              Run &ldquo;Analyze Employee Histories&rdquo; above so Gemini extracts skills and
              evidence quotes from the 60 Nimbus Retail employees before ranking.
            </div>
          ) : (
            <div className="mt-8 grid gap-6">
              {roleMatches.map(({ req, candidate, roleMatch }) => {
                if (!candidate || !roleMatch) {
                  return (
                    <article
                      key={req.id}
                      onMouseMove={(e) => handleCardTilt(e, 4, 6)}
                      onMouseLeave={resetCardTilt}
                      className="card-top-accent card-3d-tilt rounded-xl border border-[#E2E8F0] p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)] sm:p-6"
                    >
                      <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#4F46E5]">
                        {req.name}
                      </p>
                      <h3 className="mt-2 text-xl font-bold text-[#0F172A]">No internal match</h3>
                      <p className="mt-2 text-base leading-7 text-[#475569]">
                        No available Nimbus Retail employee has documented evidence for{' '}
                        {req.canonicalName || req.name}.
                      </p>
                    </article>
                  );
                }

                const assignment = assignmentByEmployeeId.get(candidate.employee.id);
                const isApproved = assignment?.decision === 'approved';
                const isDeclined = assignment?.decision === 'declined';
                const isBusy = decidingEmployeeId === candidate.employee.id;
                const canDecide = role === 'Lead' && Boolean(activeProjectId) && !isBusy;

                return (
                  <article
                    key={req.id}
                    onMouseMove={(e) => handleCardTilt(e, 4, 6)}
                    onMouseLeave={resetCardTilt}
                    className="card-top-accent card-3d-tilt rounded-xl border border-[#E2E8F0] p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)] sm:p-6"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#4F46E5]">
                            {req.name}
                          </p>
                          {roleMatch.isHiddenForTitle && (
                            <span className="rounded-full border border-[#FDE68A] bg-[#FEF3C7] px-3 py-1 text-sm font-bold text-[#92400E] shadow-[0_2px_0_#FDE68A]">
                              Hidden talent
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-xl font-bold text-[#0F172A]">
                          {candidate.employee.fullName}
                        </h3>
                        <p className="mt-1 text-base font-semibold text-[#475569]">
                          {candidate.employee.jobTitle}
                        </p>
                      </div>
                      <div
                        aria-label={`${Math.round(candidate.totalScore)} percent match`}
                        className="w-fit rounded-xl border border-indigo-200/80 bg-[#EEF2FF] px-4 py-2 text-lg font-bold text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_16px_rgba(79,70,229,0.14)]"
                      >
                        {Math.round(candidate.totalScore)}% match
                      </div>
                    </div>

                    <dl className="mt-6 grid gap-4 text-base sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <dt className="font-bold text-[#0F172A]">Evidence</dt>
                        <dd className="mt-1 leading-7 text-[#0F172A]">
                          &ldquo;{roleMatch.evidenceQuote}&rdquo;{' '}
                          <span className="text-[#475569]">
                            ({roleMatch.sourceContext} · {roleMatch.monthsAgo}mo ago)
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="font-bold text-[#0F172A]">Availability</dt>
                        <dd className="mt-1 text-[#475569]">
                          {candidate.employee.availabilityStatus} · {candidate.employee.availabilityPct}% capacity
                        </dd>
                      </div>
                      <div>
                        <dt className="font-bold text-[#0F172A]">Level</dt>
                        <dd className="mt-1 text-[#475569]">
                          {levelNumberToLabel(roleMatch.employeeLevel)} (L{roleMatch.employeeLevel} of L{roleMatch.requiredLevel} required)
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="font-bold text-[#0F172A]">Missing skills</dt>
                        <dd className="mt-1 text-[#475569]">
                          {candidate.missingSkills.length === 0
                            ? 'None — meets all target levels'
                            : candidate.missingSkills
                                .map((ms) =>
                                  ms.status === 'missing'
                                    ? `${ms.canonicalName} (needs L${ms.requiredLevel})`
                                    : `${ms.canonicalName} (L${ms.employeeLevel} vs L${ms.requiredLevel})`
                                )
                                .join(', ')}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-[#475569]">
                        {role !== 'Lead'
                          ? 'Lead role required to approve or decline.'
                          : !activeProjectId
                          ? 'Click "Show matching people" above to save this project first.'
                          : ''}
                      </p>
                      <div className="flex flex-wrap items-center justify-end gap-3">
                        {ranked.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => handleToggleCompare(candidate.employee.id)}
                            aria-pressed={compareIdSet.has(candidate.employee.id)}
                            className={`min-h-11 rounded-xl border px-4 text-sm font-semibold transition-all duration-200 focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                              compareIdSet.has(candidate.employee.id)
                                ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] shadow-[0_3px_0_#C7D2FE]'
                                : 'border-slate-300 bg-white text-[#0F172A] shadow-[0_3px_0_#CBD5E1] hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none'
                            }`}
                          >
                            <Columns3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {compareIdSet.has(candidate.employee.id) ? 'In comparison' : 'Compare'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canDecide}
                          onClick={() =>
                            onDecideAssignment(candidate, 'declined', assignment?.note ?? '')
                          }
                          aria-pressed={isDeclined}
                          className={`min-h-11 rounded-xl border px-5 text-base font-semibold transition-all duration-200 focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60 ${
                            isDeclined
                              ? 'border-[#FECDD3] bg-[#FFE4E6] text-[#9F1239] shadow-[0_3px_0_#FDA4AF]'
                              : 'border-slate-300 bg-white text-[#0F172A] shadow-[0_3px_0_#CBD5E1] hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none'
                          }`}
                        >
                          {isDeclined ? 'Declined' : 'Decline'}
                        </button>
                        <button
                          type="button"
                          disabled={!canDecide}
                          onClick={() =>
                            onDecideAssignment(candidate, 'approved', assignment?.note ?? '')
                          }
                          aria-pressed={isApproved}
                          className={`min-h-11 rounded-xl px-6 text-base font-semibold transition-all duration-200 focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60 ${
                            isApproved
                              ? 'bg-[#0F766E] text-white shadow-[0_4px_0_#115E59] active:translate-y-[3px] active:shadow-[0_1px_0_#115E59]'
                              : 'bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.22)] hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.26)] active:translate-y-[5px] active:shadow-[0_1px_0_#3730A3]'
                          }`}
                        >
                          {isBusy ? 'Saving...' : isApproved ? 'Approved' : 'Approve'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {unextractedCount < employees.length && comparedCandidates.length > 0 && ranked.length >= 2 && (
            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[#312E81]">
                <span className="font-semibold">Selected to compare:</span>{' '}
                {comparedCandidates.map((candidate) => candidate.employee.fullName).join(' · ')}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="min-h-10 rounded-lg px-3 text-sm font-semibold text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A] focus-visible:outline-[#4F46E5]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={handleOpenComparison}
                  className="min-h-10 rounded-xl bg-[#4F46E5] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#4338CA] focus-visible:outline-[#4F46E5] inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Columns3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Open comparison ({comparedCandidates.length})
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* CARD 4: "Skill gap" */}
      {requiredSkills.length > 0 && (
        <SkillGapCard
          skillGaps={skillGaps}
          metrics={metrics}
          hasRequiredSkills={requiredSkills.length > 0}
        />
      )}

      <CandidateComparisonModal
        open={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        candidates={comparedCandidates}
        allRankedCandidates={ranked}
        requiredSkills={requiredSkills}
        assignmentsByEmployeeId={assignmentByEmployeeId}
        role={role}
        activeProjectId={activeProjectId}
        decidingEmployeeId={decidingEmployeeId}
        onDecideAssignment={onDecideAssignment}
        onRemoveCandidate={handleRemoveFromCompare}
        onAddCandidate={handleAddToCompare}
      />
    </div>
  );
}
