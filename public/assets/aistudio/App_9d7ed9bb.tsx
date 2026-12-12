import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";

const links = ["Project Match", "Skill Gaps", "Employees", "My Profile"];
const initialSkills = [
  "Data Engineer",
  "Time-series Forecasting",
  "Frontend Developer",
  "Retail Domain Knowledge",
];
const candidates = [
  {
    name: "Amina Patel",
    role: "Data Engineer",
    title: "Data Platform Engineer",
    match: 94,
    evidence: "Built governed Snowflake pipelines and retail inventory data models.",
    availability: "20 hours per week",
    missing: "Demand-planning system experience",
  },
  {
    name: "Marcus Chen",
    role: "Time-series Forecasting",
    title: "Finance Analyst",
    match: 91,
    evidence: "Created Python forecasting models for quarterly revenue and store demand.",
    availability: "12 hours per week",
    missing: "Production MLOps",
    hiddenTalent: true,
  },
  {
    name: "Sofia Alvarez",
    role: "Frontend Developer",
    title: "Senior Frontend Engineer",
    match: 89,
    evidence: "Shipped accessible React dashboards for complex operational metrics.",
    availability: "16 hours per week",
    missing: "Advanced chart animation",
  },
  {
    name: "Jordan Brooks",
    role: "Retail Domain Knowledge",
    title: "Retail Operations Lead",
    match: 87,
    evidence: "Led assortment planning and store performance programs across 40 locations.",
    availability: "8 hours per week",
    missing: "Hands-on SQL",
  },
];
const skillGapPlan = [
  {
    role: "Data Engineer",
    suggestion: "Move",
    detail: "Move Amina into the project team and pair her with demand planning.",
    time: "1–2 weeks",
  },
  {
    role: "Time-series Forecasting",
    suggestion: "Train",
    detail: "Train Marcus on production MLOps while he leads the forecasting work.",
    time: "4–6 weeks",
  },
  {
    role: "Frontend Developer",
    suggestion: "Move",
    detail: "Move Sofia into the delivery squad for the dashboard build.",
    time: "1 week",
  },
  {
    role: "Retail Domain Knowledge",
    suggestion: "Move",
    detail: "Assign Jordan as the project’s retail subject-matter lead.",
    time: "1 week",
  },
];

function CubeLogo() {
  return (
    <svg
      aria-hidden="true"
      className="logo-cube h-9 w-9 drop-shadow-[0_7px_5px_rgba(49,46,129,0.3)]"
      viewBox="0 0 40 40"
      fill="none"
    >
      <path d="M20 3.5 35 12 20 20.5 5 12 20 3.5Z" fill="#818CF8" />
      <path d="M5 12 20 20.5V37L5 28.5V12Z" fill="#4F46E5" />
      <path d="M35 12 20 20.5V37l15-8.5V12Z" fill="#3730A3" />
      <path
        d="m5 12 15 8.5L35 12M20 20.5V37"
        stroke="#312E81"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="m20 3.5 15 8.5-15 8.5L5 12l15-8.5Z"
        stroke="#C7D2FE"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NewProjectButton({ mobile = false }: { mobile?: boolean }) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-xl bg-indigo-600 px-5 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500 hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] focus-visible:outline-indigo-600 ${
        mobile ? "w-full" : ""
      }`}
    >
      New Project
    </button>
  );
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [projectDescription, setProjectDescription] = useState("");
  const [projectError, setProjectError] = useState("");
  const [isReadingProject, setIsReadingProject] = useState(false);
  const [showSkillReview, setShowSkillReview] = useState(false);
  const [showCandidates, setShowCandidates] = useState(false);
  const [approvedCandidates, setApprovedCandidates] = useState<string[]>([]);
  const [skills, setSkills] = useState(
    initialSkills.map((name) => ({ name, level: "Intermediate" })),
  );
  const projectInputRef = useRef<HTMLTextAreaElement>(null);
  const skillReviewRef = useRef<HTMLElement>(null);
  const candidatesRef = useRef<HTMLElement>(null);
  const readingTimerRef = useRef<number | null>(null);

  const sampleProject =
    "Nimbus Retail needs a demand-forecasting dashboard. We need a data engineer, someone with time-series forecasting, a frontend developer, and someone who knows retail.";

  useEffect(() => {
    return () => {
      if (readingTimerRef.current) window.clearTimeout(readingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showSkillReview) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    skillReviewRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [showSkillReview]);

  useEffect(() => {
    if (!showCandidates) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    candidatesRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [showCandidates]);

  function canUsePointerMotion() {
    return (
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function handleHeaderTilt(event: MouseEvent<HTMLElement>) {
    if (!canUsePointerMotion()) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const horizontal = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    const vertical = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    event.currentTarget.style.transform = `perspective(1200px) rotateX(${-vertical * 2}deg) rotateY(${horizontal * 2}deg)`;
  }

  function resetHeaderTilt(event: MouseEvent<HTMLElement>) {
    event.currentTarget.style.transform = "";
  }

  function handleProjectSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!projectDescription.trim()) {
      setProjectError("Please describe your project first.");
      projectInputRef.current?.focus();
      return;
    }

    setProjectError("");
    setShowSkillReview(false);
    setShowCandidates(false);
    setApprovedCandidates([]);
    setSkills(initialSkills.map((name) => ({ name, level: "Intermediate" })));
    setIsReadingProject(true);
    readingTimerRef.current = window.setTimeout(() => {
      setIsReadingProject(false);
      setShowSkillReview(true);
    }, 1500);
  }

  function useSampleProject() {
    setProjectDescription(sampleProject);
    setProjectError("");
    projectInputRef.current?.focus();
  }

  return (
    <>
      <header
        onMouseMove={handleHeaderTilt}
        onMouseLeave={resetHeaderTilt}
        className="interactive-header sticky top-4 z-50 mx-4 h-[72px] rounded-2xl border border-slate-200/80 bg-white text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12),0_18px_34px_rgba(15,23,42,0.12),0_30px_52px_rgba(15,23,42,0.07)] transition-transform duration-200"
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#"
            aria-label="Human Capital Exchange home"
            className="group flex min-h-11 min-w-0 items-center gap-3 rounded-xl focus-visible:outline-indigo-600"
          >
            <span className="shrink-0 [perspective:240px]">
              <CubeLogo />
            </span>
            <span className="hidden truncate text-base font-bold tracking-[-0.02em] lg:block lg:text-lg">
              Human Capital Exchange
            </span>
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center md:flex xl:gap-1">
            {links.map((link, index) => (
              <a
                key={link}
                href={`#${link.toLowerCase().replace(" ", "-")}`}
                aria-current={index === 0 ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-xl px-2 text-base font-semibold transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_3px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12)] focus-visible:outline-indigo-600 lg:px-3 xl:px-4 ${
                  index === 0
                    ? "bg-indigo-50 text-indigo-700 shadow-[0_4px_0_#C7D2FE,0_8px_14px_rgba(79,70,229,0.16)]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
              >
                {link}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-3 md:flex">
              <NewProjectButton />
              <button
                type="button"
                aria-label="Open PL profile"
                className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-[radial-gradient(circle_at_35%_22%,#475569_0%,#0F172A_58%)] text-sm font-bold text-white shadow-[inset_0_2px_2px_rgba(255,255,255,0.45),0_0_0_3px_#C7D2FE,0_4px_0_3px_#A5B4FC,0_9px_18px_rgba(15,23,42,0.25)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-indigo-600"
              >
                PL
              </button>
            </div>

            <button
              type="button"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-900 shadow-[0_2px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 focus-visible:outline-indigo-600 md:hidden"
            >
              <svg
                aria-hidden="true"
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                {menuOpen ? (
                  <>
                    <path d="M6 6l12 12" />
                    <path d="M18 6 6 18" />
                  </>
                ) : (
                  <>
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h16" />
                  </>
                )}
              </svg>
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Mobile navigation"
            className="absolute left-0 right-0 top-[84px] rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_4px_8px_rgba(15,23,42,0.08),0_18px_36px_rgba(15,23,42,0.16)] md:hidden"
          >
            <div className="flex flex-col gap-1">
              {links.map((link, index) => (
                <a
                  key={link}
                  href={`#${link.toLowerCase().replace(" ", "-")}`}
                  aria-current={index === 0 ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={`flex min-h-11 items-center rounded-xl px-4 text-base font-semibold transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_3px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12)] focus-visible:outline-indigo-600 ${
                    index === 0
                      ? "bg-indigo-50 text-indigo-700 shadow-[0_4px_0_#C7D2FE,0_8px_14px_rgba(79,70,229,0.16)]"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {link}
                </a>
              ))}
              <div className="mt-2 border-t border-slate-200 pt-3">
                <NewProjectButton mobile />
              </div>
            </div>
          </nav>
        )}
      </header>

      <main className="px-4 pb-16 pt-16 sm:pt-20">
        <section
          aria-labelledby="project-input-heading"
          className="mx-auto max-w-[800px] rounded-2xl border border-slate-200/80 bg-white p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10"
        >
          <div className="mx-auto max-w-2xl text-center">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
              Project input
            </p>
            <h1
              id="project-input-heading"
              className="text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl"
            >
              Who can do this project?
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600 sm:text-lg">
              Describe it in plain words. We&apos;ll find the skills and the people.
            </p>
          </div>

          <form onSubmit={handleProjectSubmit} className="mt-8">
            <label
              htmlFor="project-description"
              className="mb-3 block text-base font-semibold text-slate-900"
            >
              Project description
            </label>
            <textarea
              ref={projectInputRef}
              id="project-description"
              value={projectDescription}
              onChange={(event) => {
                setProjectDescription(event.target.value);
                if (projectError) setProjectError("");
              }}
              aria-invalid={Boolean(projectError)}
              aria-describedby={projectError ? "project-error" : "project-help"}
              placeholder="Example: Nimbus Retail needs a demand-forecasting dashboard..."
              rows={7}
              className={`w-full resize-y rounded-xl border bg-white px-4 py-4 text-base leading-7 text-slate-900 shadow-inner transition-[border-color,box-shadow] duration-200 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-100 ${
                projectError ? "border-red-600" : "border-slate-300"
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
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-slate-700 shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none focus-visible:outline-indigo-600"
              >
                Use sample project
              </button>
              <button
                type="submit"
                disabled={isReadingProject}
                aria-live="polite"
                className="min-h-11 rounded-xl bg-indigo-600 px-7 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500 hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-indigo-600"
              >
                {isReadingProject ? "Reading your project..." : "Find my team"}
              </button>
            </div>
          </form>

          <ol
            aria-label="How team matching works"
            className="mt-10 grid grid-cols-1 gap-3 border-t border-slate-200 pt-6 text-center text-base font-semibold text-slate-600 sm:grid-cols-3"
          >
            <li>
              <span className="text-indigo-700">1.</span> Describe
            </li>
            <li>
              <span className="text-indigo-700">2.</span> Review skills
            </li>
            <li>
              <span className="text-indigo-700">3.</span> See people
            </li>
          </ol>
        </section>

        {showSkillReview && (
          <section
            ref={skillReviewRef}
            aria-labelledby="skill-review-heading"
            className="mx-auto mt-12 max-w-[800px] scroll-mt-28 rounded-2xl border border-slate-200/80 bg-white p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10"
          >
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
              Sample results
            </p>
            <h2
              id="skill-review-heading"
              className="mt-3 text-2xl font-bold tracking-[-0.02em] text-slate-950 sm:text-3xl"
            >
              Review skills
            </h2>

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              {skills.map((skill) => {
                const skillId = skill.name.toLowerCase().replaceAll(" ", "-");

                return (
                  <article
                    key={skill.name}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)]"
                  >
                    <h3 className="text-lg font-bold text-slate-950">{skill.name}</h3>
                    <label
                      htmlFor={`${skillId}-level`}
                      className="mt-5 block text-base font-semibold text-slate-700"
                    >
                      Level
                    </label>
                    <select
                      id={`${skillId}-level`}
                      value={skill.level}
                      onChange={(event) =>
                        setSkills((currentSkills) =>
                          currentSkills.map((currentSkill) =>
                            currentSkill.name === skill.name
                              ? { ...currentSkill, level: event.target.value }
                              : currentSkill,
                          ),
                        )
                      }
                      className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-100"
                    >
                      <option>Basic</option>
                      <option>Intermediate</option>
                      <option>Advanced</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setSkills((currentSkills) =>
                          currentSkills.filter((currentSkill) => currentSkill.name !== skill.name),
                        )
                      }
                      aria-label={`Remove ${skill.name}`}
                      className="mt-4 min-h-11 rounded-lg px-3 text-base font-semibold text-red-700 transition-colors duration-200 hover:bg-red-50 focus-visible:outline-red-700"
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
                onClick={() => setShowCandidates(true)}
                className="min-h-11 w-full rounded-xl bg-indigo-600 px-7 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-500 hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] focus-visible:outline-indigo-600 sm:w-auto"
              >
                Show matching people
              </button>
            </div>
          </section>
        )}

        {showSkillReview && showCandidates && (
          <section
            ref={candidatesRef}
            aria-labelledby="matching-people-heading"
            className="mx-auto mt-12 max-w-[800px] scroll-mt-28 rounded-2xl border border-slate-200/80 bg-white p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10"
          >
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
              Sample results
            </p>
            <h2
              id="matching-people-heading"
              className="mt-3 text-2xl font-bold tracking-[-0.02em] text-slate-950 sm:text-3xl"
            >
              Matching people
            </h2>

            <div className="mt-7 grid gap-6">
              {candidates.map((candidate) => {
                const isApproved = approvedCandidates.includes(candidate.name);

                return (
                  <article
                    key={candidate.name}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_4px_0_#CBD5E1,0_9px_18px_rgba(15,23,42,0.09)] sm:p-6"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold uppercase tracking-[0.12em] text-indigo-700">
                            {candidate.role}
                          </p>
                          {candidate.hiddenTalent && (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">
                              Hidden talent
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-xl font-bold text-slate-950">{candidate.name}</h3>
                        <p className="mt-1 text-base font-semibold text-slate-600">
                          {candidate.title}
                        </p>
                      </div>
                      <div
                        aria-label={`${candidate.match} percent match`}
                        className="w-fit rounded-xl bg-indigo-50 px-4 py-2 text-lg font-bold text-indigo-700 shadow-[0_3px_0_#C7D2FE]"
                      >
                        {candidate.match}% match
                      </div>
                    </div>

                    <dl className="mt-6 grid gap-4 text-base sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <dt className="font-bold text-slate-900">Evidence</dt>
                        <dd className="mt-1 leading-7 text-slate-600">{candidate.evidence}</dd>
                      </div>
                      <div>
                        <dt className="font-bold text-slate-900">Availability</dt>
                        <dd className="mt-1 text-slate-600">{candidate.availability}</dd>
                      </div>
                      <div>
                        <dt className="font-bold text-slate-900">Missing skills</dt>
                        <dd className="mt-1 text-slate-600">{candidate.missing}</dd>
                      </div>
                    </dl>

                    <div className="mt-6 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setApprovedCandidates((current) =>
                            current.includes(candidate.name)
                              ? current.filter((name) => name !== candidate.name)
                              : [...current, candidate.name],
                          )
                        }
                        aria-pressed={isApproved}
                        className={`min-h-11 rounded-xl px-6 text-base font-semibold transition-all duration-200 focus-visible:outline-indigo-600 ${
                          isApproved
                            ? "bg-emerald-700 text-white shadow-[0_4px_0_#065F46]"
                            : "bg-indigo-600 text-white shadow-[0_5px_0_#3730A3,0_9px_16px_rgba(79,70,229,0.22)] hover:-translate-y-0.5 hover:bg-indigo-500"
                        }`}
                      >
                        {isApproved ? "Approved" : "Approve"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {showSkillReview && showCandidates && (
          <section
            aria-labelledby="skill-gap-heading"
            className="mx-auto mt-12 max-w-[800px] rounded-2xl border border-slate-200/80 bg-white p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10"
          >
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-700">
              Workforce plan
            </p>
            <h2
              id="skill-gap-heading"
              className="mt-3 text-2xl font-bold tracking-[-0.02em] text-slate-950 sm:text-3xl"
            >
              Skill gap
            </h2>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 shadow-[0_3px_0_#A7F3D0]">
                <p className="text-base font-semibold text-emerald-900">Filled internally</p>
                <p className="mt-2 text-3xl font-bold text-emerald-900">{candidates.length}</p>
                <p className="mt-1 text-base text-emerald-800">All four candidate cards</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 shadow-[0_3px_0_#CBD5E1]">
                <p className="text-base font-semibold text-slate-700">External hires</p>
                <p className="mt-2 text-3xl font-bold text-slate-950">0</p>
                <p className="mt-1 text-base text-slate-600">No external search needed</p>
              </div>
            </div>

            <div
              className="mt-6 h-3 overflow-hidden rounded-full bg-slate-200"
              role="img"
              aria-label="Four of four roles can be filled internally"
            >
              <div className="h-full w-full rounded-full bg-emerald-600" />
            </div>

            <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
              {skillGapPlan.map((item) => (
                <article
                  key={item.role}
                  className="grid gap-3 py-5 sm:grid-cols-[1fr_auto] sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-lg font-bold text-slate-950">{item.role}</h3>
                      <span
                        className={`rounded-full px-3 py-1 text-sm font-bold ${
                          item.suggestion === "Train"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-indigo-100 text-indigo-800"
                        }`}
                      >
                        {item.suggestion}
                      </span>
                    </div>
                    <p className="mt-2 text-base leading-7 text-slate-600">{item.detail}</p>
                  </div>
                  <div className="w-fit rounded-lg bg-slate-100 px-4 py-2 text-base font-bold text-slate-700">
                    {item.time}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
