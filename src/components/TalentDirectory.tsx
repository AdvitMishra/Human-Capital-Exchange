import { useMemo, useState } from 'react';
import { Loader2, Search, Sparkles } from 'lucide-react';
import { canonicalizeSkillName } from '../lib/skillAliases';
import { handleCardTilt, resetCardTilt, useRevealOnce } from '../lib/tilt3d';
import type { EmployeeProfile } from '../types/exchange';

interface TalentDirectoryProps {
  employees: EmployeeProfile[];
  onSelectEmployee: (employeeId: string) => void;
  onTriggerExtraction: () => Promise<void>;
  extracting: boolean;
  extractionProgress: { done: number; total: number } | null;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return fullName.slice(0, 2).toUpperCase() || 'NR';
}

const AVATAR_STYLES = [
  'bg-[radial-gradient(circle_at_35%_22%,#6366F1_0%,#4338CA_68%)] shadow-[inset_0_2px_2px_rgba(255,255,255,0.45),0_0_0_3px_#C7D2FE,0_4px_0_3px_#A5B4FC,0_9px_18px_rgba(79,70,229,0.24)]',
  'bg-[radial-gradient(circle_at_35%_22%,#8B5CF6_0%,#6D28D9_68%)] shadow-[inset_0_2px_2px_rgba(255,255,255,0.45),0_0_0_3px_#DDD6FE,0_4px_0_3px_#C4B5FD,0_9px_18px_rgba(124,58,237,0.24)]',
  'bg-[radial-gradient(circle_at_35%_22%,#14B8A6_0%,#0F766E_68%)] shadow-[inset_0_2px_2px_rgba(255,255,255,0.45),0_0_0_3px_#99F6E4,0_4px_0_3px_#5EEAD4,0_9px_18px_rgba(15,118,110,0.24)]',
] as const;

export function TalentDirectory({
  employees,
  onSelectEmployee,
  onTriggerExtraction,
  extracting,
  extractionProgress,
}: TalentDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const reveal = useRevealOnce<HTMLElement>();

  const unextractedCount = useMemo(
    () => employees.filter((e) => !e.skillsExtractedAt).length,
    [employees]
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    const canonicalQuery = canonicalizeSkillName(q).toLowerCase();

    return employees.filter((emp) => {
      const inName = emp.fullName.toLowerCase().includes(q);
      const inTitle = emp.jobTitle.toLowerCase().includes(q);
      const inSkills = emp.extractedSkills.some(
        (s) =>
          s.canonicalName.toLowerCase().includes(q) ||
          s.canonicalName.toLowerCase().includes(canonicalQuery) ||
          s.skillName.toLowerCase().includes(q) ||
          s.aliasesFound.some((a) => a.toLowerCase().includes(q))
      );
      const inProjectText = emp.projectText.toLowerCase().includes(q);
      return inName || inTitle || inSkills || inProjectText;
    });
  }, [employees, searchQuery]);

  return (
    <section
      id="employees"
      ref={reveal.ref}
      aria-labelledby="employees-heading"
      className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
        reveal.visible ? 'reveal-section-visible' : ''
      }`}
    >
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
        Employee directory
      </p>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1
          id="employees-heading"
          className="heading-gradient-accent w-fit text-2xl font-bold tracking-[-0.02em] sm:text-3xl"
        >
          Employees
        </h1>

        {unextractedCount > 0 && (
          <button
            type="button"
            disabled={extracting}
            onClick={onTriggerExtraction}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-5 text-sm font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-[#4F46E5]"
          >
            {extracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {extractionProgress
                  ? `Analyzing ${extractionProgress.done}/${extractionProgress.total}`
                  : 'Extracting...'}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Extract skills ({unextractedCount})
              </>
            )}
          </button>
        )}
      </div>

      <p className="mt-2 text-base text-[#475569] tabular-nums">
        Showing {filteredEmployees.length} of {employees.length} profiles. Click any tile to
        open their profile.
      </p>

      <div className="mt-8">
        <label
          htmlFor="employee-search"
          className="mb-2 block text-base font-semibold text-[#0F172A]"
        >
          Search by name or skill
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#475569]"
            aria-hidden="true"
          />
          <input
            id="employee-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by employee name or skill (e.g., React, Python, forecasting)..."
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-base text-[#0F172A] shadow-inner transition-[border-color,box-shadow] duration-200 placeholder:text-[#475569]/75 focus:border-[#4F46E5] focus:outline-none focus:ring-4 focus:ring-indigo-100"
          />
        </div>
      </div>

      {filteredEmployees.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-base text-[#475569]">
          No employees match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEmployees.map((emp, index) => (
            <button
              key={emp.id}
              type="button"
              onClick={() => onSelectEmployee(emp.id)}
              onMouseMove={(e) => handleCardTilt(e, 4, 6)}
              onMouseLeave={resetCardTilt}
              className="card-top-accent card-3d-tilt flex h-full min-h-[104px] w-full items-center gap-4 rounded-xl border border-[#E2E8F0] p-5 text-left shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)] hover:border-indigo-300 active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5]"
            >
              <span
                aria-hidden="true"
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-white text-sm font-bold text-white ${
                  AVATAR_STYLES[index % AVATAR_STYLES.length]
                }`}
              >
                {getInitials(emp.fullName)}
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-bold leading-snug text-[#0F172A]">
                  {emp.fullName}
                </span>
                <span className="mt-1 block text-sm font-semibold leading-snug text-[#475569]">
                  {emp.jobTitle}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
