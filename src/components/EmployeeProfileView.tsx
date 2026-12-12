import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, ShieldAlert } from 'lucide-react';
import { canonicalizeSkillName } from '../lib/skillAliases';
import { handleCardTilt, resetCardTilt, useRevealOnce } from '../lib/tilt3d';
import type {
  AvailabilityStatus,
  CorrectionType,
  EmployeeProfile,
  ProfileCorrection,
  UserRole,
} from '../types/exchange';

interface EmployeeProfileViewProps {
  role: UserRole;
  employee: EmployeeProfile | undefined;
  linkedEmployeeId: string;
  isViewingOwnProfile: boolean;
  corrections: ProfileCorrection[];
  onBackToEmployees?: () => void;
  onSwitchToEmployeeRole: () => Promise<void>;
  onSubmitCorrection: (input: {
    employee: EmployeeProfile;
    correctionType: CorrectionType;
    skillName: string;
    proposedLevel: number;
    evidenceText: string;
    reason: string;
    updatedAvailabilityStatus?: AvailabilityStatus;
    updatedAvailabilityPct?: number;
  }) => Promise<void>;
  submittingCorrection: boolean;
}

function levelNumberToLabel(level: number): 'Basic' | 'Intermediate' | 'Advanced' {
  if (level <= 2) return 'Basic';
  if (level === 3) return 'Intermediate';
  return 'Advanced';
}

export function EmployeeProfileView({
  role,
  employee,
  linkedEmployeeId,
  isViewingOwnProfile,
  corrections,
  onBackToEmployees,
  onSwitchToEmployeeRole,
  onSubmitCorrection,
  submittingCorrection,
}: EmployeeProfileViewProps) {
  const [editingTarget, setEditingTarget] = useState<string | null>(null);
  const [correctionSkillName, setCorrectionSkillName] = useState('');
  const [correctionLevel, setCorrectionLevel] = useState(3);
  const [correctionText, setCorrectionText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [awaitingBanner, setAwaitingBanner] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const reveal = useRevealOnce<HTMLElement>();

  if (!employee) {
    return (
      <section
        id="my-profile"
        ref={reveal.ref}
        className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-center text-base text-[#475569] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
          reveal.visible ? 'reveal-section-visible' : ''
        }`}
      >
        Import the 60 Nimbus Retail employees first to inspect and correct a profile.
      </section>
    );
  }

  const isOwnLinkedProfile = isViewingOwnProfile && employee.id === linkedEmployeeId;
  const canSubmitOwnCorrection = isOwnLinkedProfile && role === 'Employee';
  const employeeCorrections = corrections.filter((c) => c.employeeId === employee.id);

  const openCorrectionBox = (targetKey: string, defaultSkill: string, defaultLevel: number) => {
    setEditingTarget(targetKey);
    setCorrectionSkillName(defaultSkill);
    setCorrectionLevel(defaultLevel);
    setCorrectionText('');
    setFormError(null);
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const closeCorrectionBox = () => {
    setEditingTarget(null);
    setCorrectionText('');
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>, isExistingSkill: boolean) => {
    e.preventDefault();
    setFormError(null);

    if (!canSubmitOwnCorrection) {
      setFormError('Switch to the Employee role on your own profile to submit a correction.');
      return;
    }

    const trimmedSkill = correctionSkillName.trim();
    const trimmedText = correctionText.trim();

    if (!trimmedSkill) {
      setFormError('Please enter the skill name for this correction.');
      return;
    }
    if (!trimmedText) {
      setFormError('Please describe your correction first.');
      textareaRef.current?.focus();
      return;
    }

    try {
      await onSubmitCorrection({
        employee,
        correctionType: isExistingSkill ? 'fix_evidence' : 'add_skill',
        skillName: trimmedSkill,
        proposedLevel: correctionLevel,
        evidenceText: trimmedText,
        reason: trimmedText.slice(0, 500),
      });
      setEditingTarget(null);
      setCorrectionText('');
      setAwaitingBanner(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save correction.');
    }
  };

  const isSkillAwaitingReview = (canonicalName: string) =>
    employeeCorrections.some(
      (c) =>
        c.canonicalName.toLowerCase() === canonicalizeSkillName(canonicalName).toLowerCase() &&
        !c.reviewedByUid
    );

  return (
    <section
      id="my-profile"
      ref={reveal.ref}
      aria-labelledby="profile-heading"
      className={`card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section ${
        reveal.visible ? 'reveal-section-visible' : ''
      }`}
    >
      {onBackToEmployees && (
        <button
          type="button"
          onClick={onBackToEmployees}
          className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Employees
        </button>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
            {isOwnLinkedProfile ? 'My profile' : 'Employee profile · View only'}
          </p>
          <h1
            id="profile-heading"
            className="heading-gradient-accent mt-3 w-fit text-2xl font-bold tracking-[-0.02em] sm:text-3xl"
          >
            {employee.fullName}
          </h1>
          <p className="mt-1 text-base font-semibold text-[#475569]">{employee.jobTitle}</p>
        </div>

        <div className="w-fit rounded-xl border border-indigo-200/80 bg-[#EEF2FF] px-4 py-2 text-base font-bold text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_16px_rgba(79,70,229,0.12)]">
          {employee.availabilityStatus} · {employee.availabilityPct}% capacity
        </div>
      </div>

      {!isOwnLinkedProfile && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-slate-50 p-4 text-base text-[#0F172A]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#4F46E5]" aria-hidden="true" />
          <span>
            View only — employees can correct only their own profile. Open &ldquo;My Profile&rdquo;
            in the header to view or correct your linked profile.
          </span>
        </div>
      )}

      {isOwnLinkedProfile && role !== 'Employee' && (
        <div className="mt-6 flex flex-col gap-4 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-base text-[#92400E]">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#92400E]" aria-hidden="true" />
            <span>
              You are currently in <strong>Lead Role</strong>. Switch to{' '}
              <strong>Employee Role</strong> to submit corrections on your profile.
            </span>
          </div>
          <button
            type="button"
            onClick={onSwitchToEmployeeRole}
            className="min-h-11 shrink-0 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-5 text-base font-semibold text-white shadow-[0_5px_0_#3730A3,0_9px_16px_rgba(79,70,229,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] focus-visible:outline-[#4F46E5]"
          >
            Switch to Employee Role
          </button>
        </div>
      )}

      {awaitingBanner && isOwnLinkedProfile && (
        <div
          role="status"
          className="mt-6 flex items-center gap-3 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] p-4 text-base font-semibold text-[#92400E]"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#92400E]" aria-hidden="true" />
          <span>Correction awaiting review</span>
        </div>
      )}

      <div className="mt-7 grid gap-5">
        {employee.extractedSkills.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-base text-[#475569]">
            No skills extracted for this profile yet.
          </div>
        ) : (
          employee.extractedSkills.map((sk) => {
            const targetKey = `skill:${sk.canonicalName}`;
            const isEditing = editingTarget === targetKey;
            const awaiting = isSkillAwaitingReview(sk.canonicalName);
            const sourceLabel = sk.sourceContext || employee.projectSource;

            return (
              <article
                key={sk.canonicalName}
                onMouseMove={!isEditing ? (e) => handleCardTilt(e, 4, 6) : undefined}
                onMouseLeave={!isEditing ? resetCardTilt : undefined}
                style={isEditing ? { transform: 'none' } : undefined}
                className={`card-top-accent rounded-xl border border-[#E2E8F0] p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)] sm:p-6 ${
                  !isEditing ? 'card-3d-tilt' : ''
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-bold text-[#0F172A]">{sk.canonicalName}</h2>
                    {awaiting && (
                      <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-sm font-bold text-[#92400E]">
                        Correction awaiting review
                      </span>
                    )}
                  </div>
                  <div className="w-fit rounded-xl border border-indigo-200/80 bg-[#EEF2FF] px-4 py-2 text-base font-bold text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_16px_rgba(79,70,229,0.12)]">
                    {levelNumberToLabel(sk.level)} (L{sk.level})
                  </div>
                </div>

                <dl className="mt-5 grid gap-4 text-base sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="font-bold text-[#0F172A]">Evidence</dt>
                    <dd className="mt-1 leading-7 text-[#0F172A]">&ldquo;{sk.evidenceQuote}&rdquo;</dd>
                  </div>
                  <div>
                    <dt className="font-bold text-[#0F172A]">Source</dt>
                    <dd className="mt-1 text-[#475569]">
                      {sourceLabel} · {sk.monthsAgo}mo ago
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold text-[#0F172A]">Availability</dt>
                    <dd className="mt-1 text-[#475569]">
                      {employee.availabilityStatus} · {employee.availabilityPct}% capacity
                    </dd>
                  </div>
                </dl>

                {canSubmitOwnCorrection && !isEditing && (
                  <div className="mt-5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => openCorrectionBox(targetKey, sk.canonicalName, sk.level)}
                      className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5]"
                    >
                      Correct this
                    </button>
                  </div>
                )}

                {isEditing && (
                  <form
                    onSubmit={(e) => handleSubmit(e, true)}
                    className="mt-5 border-t border-slate-200 pt-5"
                  >
                    <label
                      htmlFor={`correction-text-${sk.canonicalName}`}
                      className="mb-2 block text-base font-semibold text-slate-900"
                    >
                      Correction details
                    </label>
                    <textarea
                      ref={textareaRef}
                      id={`correction-text-${sk.canonicalName}`}
                      rows={3}
                      value={correctionText}
                      onChange={(e) => {
                        setCorrectionText(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Describe the updated skill evidence, project source, or level..."
                      maxLength={1500}
                      className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-base leading-7 text-slate-900 shadow-inner placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                    />
                    {formError && (
                      <p role="alert" className="mt-2 text-base font-semibold text-red-700">
                        {formError}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={closeCorrectionBox}
                        className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-700 shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 focus-visible:outline-indigo-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submittingCorrection}
                        className="min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-6 text-base font-semibold text-white shadow-[0_5px_0_#3730A3,0_9px_16px_rgba(79,70,229,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] active:translate-y-[5px] active:shadow-none disabled:cursor-wait disabled:opacity-75 focus-visible:outline-[#4F46E5]"
                      >
                        {submittingCorrection ? 'Submitting...' : 'Submit'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })
        )}

        {canSubmitOwnCorrection && editingTarget !== 'general' && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => openCorrectionBox('general', '', 3)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5]"
            >
              Correct this
            </button>
          </div>
        )}

        {canSubmitOwnCorrection && editingTarget === 'general' && (
          <form
            onSubmit={(e) => handleSubmit(e, false)}
            className="card-top-accent rounded-xl border border-[#E2E8F0] p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)] sm:p-6"
          >
            <h2 className="text-lg font-bold text-[#0F172A]">Add or correct a skill</h2>
            <div className="mt-4">
              <label
                htmlFor="general-correction-skill"
                className="mb-2 block text-base font-semibold text-[#0F172A]"
              >
                Skill name
              </label>
              <input
                id="general-correction-skill"
                type="text"
                value={correctionSkillName}
                onChange={(e) => {
                  setCorrectionSkillName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g., ReactJS, Python, Retail Domain Knowledge"
                maxLength={100}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-[#0F172A] shadow-inner placeholder:text-[#475569]/75 focus:border-[#4F46E5] focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>
            <div className="mt-4">
              <label
                htmlFor="general-correction-text"
                className="mb-2 block text-base font-semibold text-[#0F172A]"
              >
                Correction details
              </label>
              <textarea
                ref={textareaRef}
                id="general-correction-text"
                rows={3}
                value={correctionText}
                onChange={(e) => {
                  setCorrectionText(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Describe the project evidence and correction..."
                maxLength={1500}
                className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-base leading-7 text-[#0F172A] shadow-inner placeholder:text-[#475569]/75 focus:border-[#4F46E5] focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>
            {formError && (
              <p role="alert" className="mt-2 text-base font-semibold text-[#9F1239]">
                {formError}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeCorrectionBox}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 focus-visible:outline-[#4F46E5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingCorrection}
                className="min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-6 text-base font-semibold text-white shadow-[0_5px_0_#3730A3,0_9px_16px_rgba(79,70,229,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] active:translate-y-[5px] active:shadow-none disabled:cursor-wait disabled:opacity-75 focus-visible:outline-[#4F46E5]"
              >
                {submittingCorrection ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </form>
        )}
      </div>

      {isOwnLinkedProfile && employeeCorrections.length > 0 && (
        <div className="mt-8 border-t border-[#E2E8F0] pt-6">
          <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
            Submitted corrections ({employeeCorrections.length})
          </h2>
          <div className="mt-4 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
            {employeeCorrections.map((c) => (
              <div key={c.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base font-bold text-[#0F172A]">
                    {c.canonicalName} (L{c.proposedLevel})
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-bold ${
                      !c.reviewedByUid
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#CCFBF1] text-[#0F766E]'
                    }`}
                  >
                    {!c.reviewedByUid ? 'Correction awaiting review' : 'Reviewed'}
                  </span>
                </div>
                <p className="mt-2 text-base text-[#475569]">&ldquo;{c.evidenceText}&rdquo;</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
