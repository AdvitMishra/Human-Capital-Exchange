import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { CubeLogo } from './CubeLogo';
import { ChatTokenizedText } from './ui/astryx-chat-tokenized-text';
import { canUsePointerMotion } from '../lib/tilt3d';
import type { EmployeeProfile, ProjectRequest, UserRole } from '../types/exchange';

export type AppTab = 'match' | 'gaps' | 'employees' | 'profile' | 'features';
export type SignedOutSectionId = 'overview' | 'workflow' | 'evidence' | 'features' | 'get-started';

interface HeaderNavProps {
  signedIn?: boolean;
  isDemoMode?: boolean;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  activeSignedOutSection?: SignedOutSectionId;
  onSelectSignedOutSection?: (section: SignedOutSectionId, anchorId: string) => void;
  onNewProject: () => void;
  onSignIn?: () => void;
  authLoading?: boolean;
  userDisplayName: string;
  userEmail: string;
  role: UserRole;
  linkedEmployeeId: string;
  employees: EmployeeProfile[];
  projects: ProjectRequest[];
  activeProjectId: string | null;
  onOpenProject: (proj: ProjectRequest) => void;
  onChangeRole: (role: UserRole, linkedEmployeeId: string) => void;
  onSignOut: () => void;
  savingRole: boolean;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; href: string }> = [
  { id: 'match', label: 'Project Match', href: '#project-match' },
  { id: 'gaps', label: 'Skill Gaps', href: '#skill-gaps' },
  { id: 'employees', label: 'Employees', href: '#employees' },
  { id: 'profile', label: 'My Profile', href: '#my-profile' },
  { id: 'features', label: 'Features', href: '#features' },
];

const SIGNED_OUT_ITEMS: Array<{ id: SignedOutSectionId; label: string; anchorId: string }> = [
  { id: 'overview', label: 'Overview', anchorId: 'auth-card' },
  { id: 'workflow', label: 'How It Works', anchorId: 'workflow' },
  { id: 'evidence', label: 'Evidence', anchorId: 'evidence-proof' },
  { id: 'features', label: 'Features', anchorId: 'features' },
  { id: 'get-started', label: 'Get Started', anchorId: 'get-started' },
];

const HEADER_BRAND_TOKENS = [
  {
    value: 'Human',
    render: () => <span className="text-[#4F46E5]">Human</span>,
  },
  {
    value: 'Capital',
    render: () => <span className="text-[#7C3AED]">Capital</span>,
  },
  {
    value: 'Exchange',
    render: () => <span className="text-[#0F766E]">Exchange</span>,
  },
];

function NewProjectButton({
  mobile = false,
  onClick,
  label = 'New Project',
  disabled = false,
}: {
  mobile?: boolean;
  onClick?: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-5 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-[#4F46E5] ${
        mobile ? 'w-full' : ''
      }`}
    >
      {label}
    </button>
  );
}

function getInitials(name: string, role: UserRole): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return role === 'Lead' ? 'PL' : 'EM';
}

export function HeaderNav({
  signedIn = true,
  isDemoMode = false,
  activeTab,
  onSelectTab,
  activeSignedOutSection = 'overview',
  onSelectSignedOutSection,
  onNewProject,
  onSignIn,
  authLoading = false,
  userDisplayName,
  userEmail,
  role,
  linkedEmployeeId,
  employees,
  projects,
  activeProjectId,
  onOpenProject,
  onChangeRole,
  onSignOut,
  savingRole,
}: HeaderNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: globalThis.MouseEvent) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) {
        setAvatarMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function handleHeaderTilt(event: MouseEvent<HTMLElement>) {
    if (!canUsePointerMotion()) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const horizontal = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    const vertical = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    event.currentTarget.style.transform = `perspective(1200px) rotateX(${-vertical * 2}deg) rotateY(${horizontal * 2}deg)`;
  }

  function resetHeaderTilt(event: MouseEvent<HTMLElement>) {
    event.currentTarget.style.transform = '';
  }

  const initials = getInitials(userDisplayName, role);

  return (
    <div className="sticky top-4 z-50 mx-auto w-full max-w-[1100px] px-4 sm:px-6">
      <header
        onMouseMove={handleHeaderTilt}
        onMouseLeave={resetHeaderTilt}
        className="interactive-header relative h-[72px] w-full rounded-2xl border border-slate-200/80 bg-white text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12),0_18px_34px_rgba(15,23,42,0.12),0_30px_52px_rgba(15,23,42,0.07)] transition-transform duration-200"
      >
        <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6">
        <a
          href="#"
          aria-label="Human Capital Exchange home"
          onClick={(e) => {
            e.preventDefault();
            if (signedIn) {
              onSelectTab('match');
            } else {
              onSelectSignedOutSection?.('overview', 'auth-card');
            }
          }}
          className="group flex min-h-11 min-w-0 items-center gap-3 rounded-xl focus-visible:outline-indigo-600"
        >
          <span className="shrink-0 [perspective:240px]">
            <CubeLogo />
          </span>
          <span
            data-astryx-theme="neutral"
            data-theme="light"
            style={{ colorScheme: 'light' }}
            className="hidden truncate text-base font-bold leading-snug tracking-[-0.02em] lg:block lg:text-lg"
          >
            <ChatTokenizedText tokens={HEADER_BRAND_TOKENS}>
              Human Capital Exchange
            </ChatTokenizedText>
          </span>
        </a>

        <nav aria-label="Primary navigation" className="hidden items-center md:flex xl:gap-1">
          {signedIn
            ? NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectTab(item.id);
                    }}
                    className={`flex min-h-11 items-center whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_3px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12)] focus-visible:outline-[#4F46E5] lg:px-3 lg:text-[15px] xl:px-3.5 xl:text-base ${
                      isActive
                        ? 'bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_14px_rgba(79,70,229,0.16)]'
                        : 'text-[#475569] hover:bg-slate-50 hover:text-[#0F172A]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })
            : SIGNED_OUT_ITEMS.map((item) => {
                const isActive = activeSignedOutSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.anchorId}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectSignedOutSection?.(item.id, item.anchorId);
                    }}
                    className={`flex min-h-11 items-center whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_3px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12)] focus-visible:outline-[#4F46E5] lg:px-3 lg:text-[15px] xl:px-3.5 xl:text-base ${
                      isActive
                        ? 'bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_14px_rgba(79,70,229,0.16)]'
                        : 'text-[#475569] hover:bg-slate-50 hover:text-[#0F172A]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {signedIn ? (
            <div className="hidden items-center gap-3 md:flex" ref={avatarRef}>
              <NewProjectButton onClick={onNewProject} />
              <div className="relative">
                <button
                  type="button"
                  aria-label={`Open ${initials} profile`}
                  aria-haspopup="menu"
                  aria-expanded={avatarMenuOpen}
                  onClick={() => setAvatarMenuOpen((open) => !open)}
                  className="flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white bg-[radial-gradient(circle_at_35%_22%,#6366F1_0%,#4F46E5_48%,#7C3AED_100%)] text-sm font-bold text-white shadow-[inset_0_2px_2px_rgba(255,255,255,0.45),0_0_0_3px_#C7D2FE,0_4px_0_3px_#A5B4FC,0_9px_18px_rgba(79,70,229,0.28)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-[#4F46E5]"
                >
                  {initials}
                </button>

                {avatarMenuOpen && (
                  <div
                    role="menu"
                    className="figma-card absolute right-0 mt-3 w-80 p-4 space-y-4 z-50 text-left"
                  >
                    <div className="pb-3 border-b border-slate-100">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{userDisplayName}</p>
                        {isDemoMode && (
                          <span className="shrink-0 rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
                            Demo
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#475569] truncate">{userEmail}</p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
                          {isDemoMode ? 'Demo Role' : 'Workspace Role'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#475569]">
                          <ShieldCheck className="w-3 h-3 text-[#4F46E5]" aria-hidden="true" />
                          {role}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                        <button
                          type="button"
                          disabled={savingRole}
                          onClick={() => onChangeRole('Lead', linkedEmployeeId)}
                          className={`py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                            role === 'Lead'
                              ? 'bg-white text-indigo-700 shadow-xs'
                              : 'text-slate-600 hover:text-[#0F172A]'
                          }`}
                        >
                          Lead Role
                        </button>
                        <button
                          type="button"
                          disabled={savingRole}
                          onClick={() => onChangeRole('Employee', linkedEmployeeId)}
                          className={`py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                            role === 'Employee'
                              ? 'bg-white text-indigo-700 shadow-xs'
                              : 'text-slate-600 hover:text-[#0F172A]'
                          }`}
                        >
                          Employee Role
                        </button>
                      </div>

                      {role === 'Employee' && employees.length > 0 && (
                        <label className="block space-y-1 pt-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                            <UserCheck className="w-3 h-3 text-indigo-600" aria-hidden="true" />
                            Linked Employee Profile
                          </span>
                          <select
                            value={linkedEmployeeId}
                            disabled={savingRole}
                            onChange={(e) => onChangeRole('Employee', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-indigo-600 focus:outline-none"
                          >
                            {employees.map((emp) => (
                              <option key={emp.id} value={emp.id}>
                                {emp.fullName} — {emp.jobTitle}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>

                    {projects.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
                          Saved Projects ({projects.length})
                        </span>
                        <div className="max-h-32 overflow-y-auto space-y-1">
                          {projects.map((proj) => (
                            <button
                              key={proj.id}
                              type="button"
                              onClick={() => {
                                onOpenProject(proj);
                                setAvatarMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs truncate transition-colors ${
                                proj.id === activeProjectId
                                  ? 'bg-indigo-50 text-indigo-700 font-semibold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {proj.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      {isDemoMode && onSignIn && (
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() => {
                            setAvatarMenuOpen(false);
                            onSignIn();
                          }}
                          className="w-full figma-btn-primary px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2"
                        >
                          {authLoading ? 'Signing in...' : 'Sign In'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full figma-btn-secondary px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 text-slate-700"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        {isDemoMode ? 'Exit demo' : 'Sign out'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden items-center gap-3 md:flex">
              <NewProjectButton
                label={authLoading ? 'Signing in...' : 'Sign In'}
                disabled={authLoading}
                onClick={onSignIn}
              />
            </div>
          )}

          <button
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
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
            <div
              data-astryx-theme="neutral"
              data-theme="light"
              style={{ colorScheme: 'light' }}
              className="mb-1 border-b border-slate-100 px-4 pb-2 pt-1 text-sm font-bold leading-snug tracking-[-0.02em]"
            >
              <ChatTokenizedText tokens={HEADER_BRAND_TOKENS}>
                Human Capital Exchange
              </ChatTokenizedText>
            </div>
            {signedIn
              ? NAV_ITEMS.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectTab(item.id);
                        setMenuOpen(false);
                      }}
                      className={`flex min-h-11 items-center rounded-xl px-4 text-base font-semibold transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_3px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12)] focus-visible:outline-[#4F46E5] ${
                        isActive
                          ? 'bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_14px_rgba(79,70,229,0.16)]'
                          : 'text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })
              : SIGNED_OUT_ITEMS.map((item) => {
                  const isActive = activeSignedOutSection === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.anchorId}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectSignedOutSection?.(item.id, item.anchorId);
                        setMenuOpen(false);
                      }}
                      className={`flex min-h-11 items-center rounded-xl px-4 text-base font-semibold transition-all duration-200 hover:-translate-y-[3px] hover:shadow-[0_3px_0_#CBD5E1,0_8px_14px_rgba(15,23,42,0.12)] focus-visible:outline-[#4F46E5] ${
                        isActive
                          ? 'bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_14px_rgba(79,70,229,0.16)]'
                          : 'text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}

            <div className="mt-2 border-t border-slate-200 pt-3 space-y-2">
              {signedIn ? (
                <>
                  <NewProjectButton
                    mobile
                    onClick={() => {
                      onNewProject();
                      setMenuOpen(false);
                    }}
                  />
                  <div className="flex items-center justify-between gap-2 px-1 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#4F46E5] to-[#7C3AED] text-xs font-bold text-white">
                        {initials}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 truncate max-w-[140px]">
                        {userDisplayName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-all hover:text-[#0F172A] active:translate-y-[2px]"
                    >
                      {isDemoMode ? 'Exit demo' : 'Sign out'}
                    </button>
                  </div>
                  <div className="space-y-2 border-t border-slate-100 pt-2">
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                      <button
                        type="button"
                        disabled={savingRole}
                        onClick={() => onChangeRole('Lead', linkedEmployeeId)}
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                          role === 'Lead' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        Lead Role
                      </button>
                      <button
                        type="button"
                        disabled={savingRole}
                        onClick={() => onChangeRole('Employee', linkedEmployeeId)}
                        className={`py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                          role === 'Employee' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        Employee Role
                      </button>
                    </div>
                    {isDemoMode && onSignIn && (
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={() => {
                          setMenuOpen(false);
                          onSignIn();
                        }}
                        className="w-full figma-btn-secondary px-3 py-2 text-xs font-semibold text-[#4F46E5]"
                      >
                        {authLoading ? 'Signing in...' : 'Sign In'}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <NewProjectButton
                  mobile
                  label={authLoading ? 'Signing in...' : 'Sign In'}
                  disabled={authLoading}
                  onClick={() => {
                    setMenuOpen(false);
                    onSignIn?.();
                  }}
                />
              )}
            </div>
          </div>
        </nav>
      )}
      </header>
    </div>
  );
}
