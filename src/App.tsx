import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertCircle, ArrowRight, Database, Loader2, UserCheck } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EmployeeProfileView } from './components/EmployeeProfileView';
import { FloatingBackgroundCubes } from './components/FloatingBackgroundCubes';
import { HeaderNav, type AppTab, type SignedOutSectionId } from './components/HeaderNav';
import { LandingSections } from './components/LandingSections';
import { MatchStudio } from './components/MatchStudio';
import { SkillGapCard } from './components/SkillGapCard';
import { TalentDirectory } from './components/TalentDirectory';
import FeaturesSection from './components/ui/features-section';
import { CinematicFooter } from './components/ui/motion-footer';
import {
  buildDemoEmployees,
  clearDemoSessionFromStorage,
  createInitialDemoSession,
  extractDemoProjectSkills,
  getSupabaseWorkspaceStorageKey,
  loadDemoSessionFromStorage,
  saveDemoSessionToStorage,
  type DemoSessionData,
} from './lib/demoWorkspace';
import { auth, signInWithGoogle } from './lib/firebase';
import { isTrustedOAuthOrigin } from './lib/oauthOrigin';
import { formatSupabaseAuthError, startSupabaseOAuth, supabase } from './lib/supabase';
import {
  checkSeedStatus,
  fetchCorrections,
  fetchEmployees,
  fetchProjectAssignments,
  fetchProjects,
  getOrCreateUserAccount,
  saveAssignmentDecision,
  saveExtractedSkillsBatch,
  saveProjectToFirestore,
  seedNimbusEmployeesOnce,
  submitEmployeeSelfCorrection,
  updateUserRoleAndLink,
} from './lib/firestoreService';
import { analyzeSkillGaps, computeStaffingMetrics, rankEmployeesDeterministic } from './lib/ranking';
import { canonicalizeSkillName, mergeSkillAliases } from './lib/skillAliases';
import type {
  AssignmentDecision,
  AvailabilityStatus,
  CorrectionType,
  EmployeeProfile,
  ExtractedSkill,
  ProfileCorrection,
  ProjectAssignment,
  ProjectRequest,
  RankedCandidate,
  RequiredSkill,
  UserAccount,
  UserRole,
} from './types/exchange';

interface GitHubOAuthUser {
  id: string;
  login: string;
  name: string;
  email: string;
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z"
      />
    </svg>
  );
}

function ExchangeWorkspace() {
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [supabaseReady, setSupabaseReady] = useState(false);
  const [githubReady, setGithubReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [supabaseAccessToken, setSupabaseAccessToken] = useState<string | null>(null);
  const [githubUser, setGithubUser] = useState<GitHubOAuthUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoAssignmentsByProject, setDemoAssignmentsByProject] = useState<Record<string, ProjectAssignment[]>>({});
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullNameInput, setFullNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [oauthProviderLoading, setOauthProviderLoading] = useState<'google' | 'github' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [signInNotice, setSignInNotice] = useState<string | null>(null);

  const oauthPopupRef = useRef<Window | null>(null);
  const oauthPollTimerRef = useRef<number | null>(null);

  const authReady = firebaseReady && supabaseReady && githubReady;
  const anyAuthLoading = authLoading || oauthProviderLoading !== null;

  const [activeTab, setActiveTab] = useState<AppTab>('match');
  const [signedOutSection, setSignedOutSection] = useState<SignedOutSectionId>('overview');
  const [viewedEmployeeId, setViewedEmployeeId] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [isSeeded, setIsSeeded] = useState<boolean>(true);
  const [seeding, setSeeding] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [projects, setProjects] = useState<ProjectRequest[]>([]);
  const [corrections, setCorrections] = useState<ProfileCorrection[]>([]);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [projectTitle, setProjectTitle] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [requiredSkills, setRequiredSkills] = useState<RequiredSkill[]>([]);
  const [assignments, setAssignments] = useState<ProjectAssignment[]>([]);

  const [extractingProject, setExtractingProject] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [extractingEmployees, setExtractingEmployees] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState<{ done: number; total: number } | null>(null);
  const [decidingEmployeeId, setDecidingEmployeeId] = useState<string | null>(null);
  const [submittingCorrection, setSubmittingCorrection] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const applyLocalWorkspaceSession = useCallback(
    (session: DemoSessionData, demoFlag: boolean) => {
      setIsDemoMode(demoFlag);
      setIsSeeded(true);
      setLoadingWorkspace(false);
      setAiError(null);
      setAuthError(null);
      setAuthInfo(null);
      setSignInNotice(null);
      setUserAccount(session.userAccount);
      setEmployees(session.employees);
      setProjects(session.projects);
      setDemoAssignmentsByProject(session.assignmentsByProject || {});
      setCorrections(session.corrections || []);
      const activeProj =
        session.projects.find((p) => p.id === session.activeProjectId) || session.projects[0] || null;
      setActiveProjectId(activeProj ? activeProj.id : null);
      setProjectTitle(activeProj ? activeProj.title : '');
      setProjectDescription(activeProj ? activeProj.description : '');
      setRequiredSkills(activeProj ? activeProj.requiredSkills || [] : []);
      setAssignments(activeProj ? session.assignmentsByProject?.[activeProj.id] || [] : []);
    },
    []
  );

  const persistLocalWorkspaceState = useCallback(
    (patch: Partial<DemoSessionData>) => {
      if (!userAccount) return;
      const next: DemoSessionData = {
        userAccount: patch.userAccount ?? userAccount,
        employees: patch.employees ?? employees,
        projects: patch.projects ?? projects,
        assignmentsByProject: patch.assignmentsByProject ?? demoAssignmentsByProject,
        corrections: patch.corrections ?? corrections,
        activeProjectId:
          patch.activeProjectId !== undefined
            ? patch.activeProjectId
            : activeProjectId || projects[0]?.id || '',
      };
      const storageKey =
        supabaseUser && !user
          ? getSupabaseWorkspaceStorageKey(supabaseUser.id)
          : githubUser && !user
            ? getSupabaseWorkspaceStorageKey(`github_${githubUser.id}`)
            : undefined;
      saveDemoSessionToStorage(next, storageKey);
    },
    [
      userAccount,
      employees,
      projects,
      demoAssignmentsByProject,
      corrections,
      activeProjectId,
      supabaseUser,
      githubUser,
      user,
    ]
  );

  const stopOAuthPolling = useCallback(() => {
    if (oauthPollTimerRef.current !== null) {
      window.clearInterval(oauthPollTimerRef.current);
      oauthPollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setFirebaseReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setIsDemoMode(false);
        clearDemoSessionFromStorage();
      }
      setFirebaseReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch('/api/auth/status', { credentials: 'include' })
      .then(async (res) => {
        if (!mounted || !res.ok) return;
        const data = (await res.json()) as {
          connected?: boolean;
          user?: GitHubOAuthUser | null;
        };
        if (mounted && data.connected && data.user) {
          setGithubUser(data.user);
          setIsDemoMode(false);
          clearDemoSessionFromStorage();
        }
      })
      .catch(() => {
        // Ignore status check failures in static deployments
      })
      .finally(() => {
        if (mounted) setGithubReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSupabaseReady(true);
      return;
    }
    let mounted = true;
    const isOAuthPopup =
      typeof window !== 'undefined' &&
      Boolean(window.opener) &&
      window.name === 'hce_supabase_oauth';

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSupabaseUser(data.session?.user ?? null);
        setSupabaseAccessToken(data.session?.access_token ?? null);
        if (data.session?.user) {
          setIsDemoMode(false);
          clearDemoSessionFromStorage();
        }
        setSupabaseReady(true);

        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const oauthErr =
          searchParams.get('error_description') ||
          hashParams.get('error_description') ||
          searchParams.get('error') ||
          hashParams.get('error');

        if (isOAuthPopup && window.opener) {
          if (oauthErr) {
            window.opener.postMessage(
              { type: 'SUPABASE_OAUTH_ERROR', error: oauthErr },
              window.location.origin
            );
            window.close();
          } else if (data.session) {
            window.opener.postMessage(
              { type: 'SUPABASE_OAUTH_SUCCESS' },
              window.location.origin
            );
            window.close();
          }
        } else if (oauthErr) {
          setAuthError(formatSupabaseAuthError(oauthErr));
          window.history.replaceState(null, '', window.location.pathname);
        }
      })
      .catch(() => {
        if (mounted) setSupabaseReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSupabaseUser(session?.user ?? null);
      setSupabaseAccessToken(session?.access_token ?? null);
      if (session?.user) {
        setIsDemoMode(false);
        clearDemoSessionFromStorage();
        if (isOAuthPopup && window.opener) {
          window.opener.postMessage(
            { type: 'SUPABASE_OAUTH_SUCCESS' },
            window.location.origin
          );
          window.close();
        }
      }
      setSupabaseReady(true);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!oauthPopupRef.current || event.source !== oauthPopupRef.current) return;

      const msgType = typeof event.data === 'object' && event.data !== null ? event.data.type : '';
      if (msgType === 'OAUTH_AUTH_SUCCESS') {
        stopOAuthPolling();
        oauthPopupRef.current = null;
        setOauthProviderLoading(null);
        setAuthError(null);
        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const data = (await statusRes.json()) as {
              connected?: boolean;
              user?: GitHubOAuthUser | null;
            };
            if (data.connected && data.user) {
              setGithubUser(data.user);
              setIsDemoMode(false);
              clearDemoSessionFromStorage();
              setActiveTab('match');
              setViewedEmployeeId(null);
            }
          }
        } catch {
          setAuthError('GitHub session could not be verified. Please try again.');
        }
      } else if (msgType === 'OAUTH_AUTH_ERROR') {
        stopOAuthPolling();
        oauthPopupRef.current = null;
        setOauthProviderLoading(null);
        setAuthError(
          typeof event.data?.error === 'string' && event.data.error
            ? event.data.error
            : 'GitHub authentication failed. Please try again.'
        );
      } else if (msgType === 'SUPABASE_OAUTH_SUCCESS') {
        stopOAuthPolling();
        oauthPopupRef.current = null;
        setOauthProviderLoading(null);
        setAuthError(null);
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user) {
            setSupabaseUser(data.session.user);
            setSupabaseAccessToken(data.session.access_token);
            setIsDemoMode(false);
            clearDemoSessionFromStorage();
            setActiveTab('match');
            setViewedEmployeeId(null);
          }
        }
      } else if (msgType === 'SUPABASE_OAUTH_ERROR') {
        stopOAuthPolling();
        oauthPopupRef.current = null;
        setOauthProviderLoading(null);
        setAuthError(
          typeof event.data?.error === 'string' && event.data.error
            ? formatSupabaseAuthError(event.data.error)
            : 'Authentication could not be completed. Please try again.'
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopOAuthPolling();
    };
  }, [stopOAuthPolling]);

  const loadWorkspaceData = useCallback(async (firebaseUser: User) => {
    setLoadingWorkspace(true);
    setAiError(null);
    try {
      const account = await getOrCreateUserAccount(
        firebaseUser.uid,
        firebaseUser.displayName || firebaseUser.email || 'Nimbus User'
      );
      setUserAccount(account);

      const seeded = await checkSeedStatus();
      setIsSeeded(seeded);

      const [empList, projList, corrList] = await Promise.all([
        fetchEmployees(),
        fetchProjects(),
        fetchCorrections(account.role, firebaseUser.uid),
      ]);

      setEmployees(empList);
      setProjects(projList);
      setCorrections(corrList);

      if (projList.length > 0 && !activeProjectId) {
        const first = projList[0];
        setActiveProjectId(first.id);
        setProjectTitle(first.title);
        setProjectDescription(first.description);
        setRequiredSkills(first.requiredSkills || []);
        const assignList = await fetchProjectAssignments(first.id);
        setAssignments(assignList);
      }
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to load workspace from Cloud Firestore.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, [activeProjectId]);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      loadWorkspaceData(user);
      return;
    }

    if (supabaseUser) {
      const storageKey = getSupabaseWorkspaceStorageKey(supabaseUser.id);
      const displayName =
        (typeof supabaseUser.user_metadata?.full_name === 'string' &&
          supabaseUser.user_metadata.full_name.trim()) ||
        supabaseUser.email?.split('@')[0] ||
        'Nimbus Member';
      const existing = loadDemoSessionFromStorage(storageKey);
      const session =
        existing ??
        createInitialDemoSession({
          uid: supabaseUser.id,
          displayName,
        });
      if (!existing) {
        saveDemoSessionToStorage(session, storageKey);
      }
      applyLocalWorkspaceSession(session, false);
      return;
    }

    if (githubUser) {
      const storageKey = getSupabaseWorkspaceStorageKey(`github_${githubUser.id}`);
      const displayName = githubUser.name || githubUser.login || 'GitHub Member';
      const existing = loadDemoSessionFromStorage(storageKey);
      const session =
        existing ??
        createInitialDemoSession({
          uid: `github_${githubUser.id}`,
          displayName,
        });
      if (!existing) {
        saveDemoSessionToStorage(session, storageKey);
      }
      applyLocalWorkspaceSession(session, false);
      return;
    }

    const savedDemo = loadDemoSessionFromStorage();
    if (savedDemo) {
      applyLocalWorkspaceSession(savedDemo, true);
      return;
    }

    if (!isDemoMode) {
      setUserAccount(null);
      setEmployees([]);
      setProjects([]);
      setAssignments([]);
      setCorrections([]);
    }
  }, [authReady, user, supabaseUser, githubUser, isDemoMode, applyLocalWorkspaceSession, loadWorkspaceData]);

  const handleSwitchAuthMode = (nextMode: 'signin' | 'signup') => {
    setAuthMode(nextMode);
    setAuthError(null);
    setAuthInfo(null);
  };

  const formatFirebaseAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return `Google sign-in popup closed before finishing. Allow pop-ups for this site and verify "${host}" is an authorized domain, then try again.`;
    }
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in window. Please allow pop-ups for this site and try again.';
    }
    if (code === 'auth/unauthorized-domain') {
      return `The domain "${host}" is not yet authorized in Firebase Authentication. Add it to Authorized domains in Firebase Console and try again.`;
    }
    return err instanceof Error ? err.message : 'Google sign-in could not be completed. Please try again.';
  };

  const openSupabaseOAuthPopup = async (provider: 'google' | 'github') => {
    const isIframe = typeof window !== 'undefined' && window.self !== window.top;
    const { url, error } = await startSupabaseOAuth(provider, {
      skipBrowserRedirect: isIframe,
    });
    if (error) {
      setOauthProviderLoading(null);
      setAuthError(error);
      return;
    }
    if (!isIframe) {
      return;
    }
    if (!url) {
      setOauthProviderLoading(null);
      setAuthError(`Unable to start ${provider === 'google' ? 'Google' : 'GitHub'} authentication.`);
      return;
    }

    const popup = window.open(url, 'hce_supabase_oauth', 'width=560,height=700');
    if (!popup) {
      setOauthProviderLoading(null);
      setAuthError('Please allow pop-ups for this site to sign in.');
      return;
    }

    oauthPopupRef.current = popup;
    stopOAuthPolling();
    oauthPollTimerRef.current = window.setInterval(async () => {
      if (!popup.closed) return;
      stopOAuthPolling();
      oauthPopupRef.current = null;
      setOauthProviderLoading(null);
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          setSupabaseUser(data.session.user);
          setSupabaseAccessToken(data.session.access_token);
          setIsDemoMode(false);
          clearDemoSessionFromStorage();
          setActiveTab('match');
          setViewedEmployeeId(null);
        }
      }
    }, 500);
  };

  const handleGoogleAuth = async () => {
    if (anyAuthLoading) return;
    setOauthProviderLoading('google');
    setAuthError(null);
    setAuthInfo(null);
    setSignInNotice(null);

    try {
      if (supabase) {
        await openSupabaseOAuthPopup('google');
        return;
      }
      if (auth) {
        await signInWithGoogle();
        setOauthProviderLoading(null);
        return;
      }
      setOauthProviderLoading(null);
      setAuthError(
        'Google authentication is not configured yet in this environment. Configure Supabase Auth or Firebase Auth, or click "Try Instant Demo" below.'
      );
    } catch (err) {
      setOauthProviderLoading(null);
      setAuthError(formatFirebaseAuthError(err));
    }
  };

  const handleGitHubAuth = async () => {
    if (anyAuthLoading) return;
    setOauthProviderLoading('github');
    setAuthError(null);
    setAuthInfo(null);
    setSignInNotice(null);

    try {
      if (supabase) {
        await openSupabaseOAuthPopup('github');
        return;
      }

      const response = await fetch('/api/auth/url', { credentials: 'include' });
      let data: { url?: string; error?: string } = {};
      try {
        data = (await response.json()) as { url?: string; error?: string };
      } catch {
        data = {};
      }
      if (!response.ok || !data.url) {
        setOauthProviderLoading(null);
        setAuthError(
          data.error ||
            'GitHub authentication is not configured yet. Configure Supabase Auth or GitHub OAuth credentials.'
        );
        return;
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setOauthProviderLoading(null);
        setAuthError('Please allow pop-ups for this site to sign in with GitHub.');
        return;
      }

      oauthPopupRef.current = popup;
      stopOAuthPolling();
      oauthPollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopOAuthPolling();
        oauthPopupRef.current = null;
        setOauthProviderLoading(null);
        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const statusData = (await statusRes.json()) as {
              connected?: boolean;
              user?: GitHubOAuthUser | null;
            };
            if (statusData.connected && statusData.user) {
              setGithubUser(statusData.user);
              setIsDemoMode(false);
              clearDemoSessionFromStorage();
              setActiveTab('match');
              setViewedEmployeeId(null);
            }
          }
        } catch {
          // Ignore transient status check errors when popup is closed manually
        }
      }, 500);
    } catch (err) {
      setOauthProviderLoading(null);
      setAuthError(
        err instanceof Error ? err.message : 'GitHub authentication could not be started.'
      );
    }
  };

  const handleSupabaseAuthSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (anyAuthLoading) return;

    const email = emailInput.trim();
    const password = passwordInput;
    const fullName = fullNameInput.trim();

    if (!email) {
      setAuthError('Please enter your email address.');
      return;
    }
    if (!password) {
      setAuthError('Please enter your password.');
      return;
    }
    if (authMode === 'signup' && password.length < 6) {
      setAuthError('Password must be at least 6 characters long.');
      return;
    }

    if (!supabase) {
      setAuthError(
        'Supabase email/password authentication is not configured yet in this environment. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, use Google/GitHub above, or click "Try Instant Demo" below.'
      );
      return;
    }

    setAuthLoading(true);
    setAuthError(null);
    setAuthInfo(null);
    setSignInNotice(null);

    try {
      if (authMode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          setAuthError(formatSupabaseAuthError(error));
          return;
        }
        if (data.session) {
          setSupabaseUser(data.session.user);
          setSupabaseAccessToken(data.session.access_token);
          setIsDemoMode(false);
          clearDemoSessionFromStorage();
          setPasswordInput('');
          setActiveTab('match');
          setViewedEmployeeId(null);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: fullName
            ? {
                data: {
                  full_name: fullName,
                },
              }
            : undefined,
        });
        if (error) {
          setAuthError(formatSupabaseAuthError(error));
          return;
        }
        if (data.session) {
          setSupabaseUser(data.session.user);
          setSupabaseAccessToken(data.session.access_token);
          setIsDemoMode(false);
          clearDemoSessionFromStorage();
          setPasswordInput('');
          setActiveTab('match');
          setViewedEmployeeId(null);
          showToast('Account created and signed in.');
        } else if (data.user) {
          setAuthInfo(
            'Account created! Please check your email inbox and click the confirmation link before signing in.'
          );
          setAuthMode('signin');
          setPasswordInput('');
        }
      }
    } catch (err) {
      setAuthError(formatSupabaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleScrollToSignedOutSection = useCallback(
    (section: SignedOutSectionId, anchorId: string) => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setSignInNotice(null);
      setSignedOutSection(section);
      if (anchorId === 'auth-card') {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        return;
      }
      document.getElementById(anchorId)?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    },
    []
  );

  const handleSelectLandingAuthMode = useCallback((mode: 'signin' | 'signup') => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setAuthMode(mode);
    setAuthError(null);
    setAuthInfo(null);
    setSignedOutSection('overview');
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    window.setTimeout(() => {
      const targetId = mode === 'signup' ? 'auth-fullname' : 'auth-email';
      document.getElementById(targetId)?.focus();
    }, 150);
  }, []);

  const handleFocusSignIn = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSignedOutSection('overview');
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    window.setTimeout(() => {
      document.getElementById('auth-email')?.focus();
    }, 120);
  };

  const handleDemoSignIn = (initialRole: UserRole = 'Lead') => {
    const existing = loadDemoSessionFromStorage();
    const baseSession = existing ?? createInitialDemoSession();
    const session: DemoSessionData = {
      ...baseSession,
      userAccount: {
        ...baseSession.userAccount,
        role: initialRole,
      },
    };
    saveDemoSessionToStorage(session);
    applyLocalWorkspaceSession(session, true);
    setActiveTab('match');
    setViewedEmployeeId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
    showToast(
      `Signed in with the Demo Account (${initialRole} role). Switch roles anytime from the top-right avatar menu.`
    );
  };

  const handleSignOut = async () => {
    if (user && auth) {
      await signOut(auth);
    }
    if (supabaseUser && supabase) {
      await supabase.auth.signOut();
    }
    if (githubUser) {
      try {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      } catch {
        // Ignore network errors during logout
      }
    }
    setSupabaseUser(null);
    setSupabaseAccessToken(null);
    setGithubUser(null);
    setIsDemoMode(false);
    clearDemoSessionFromStorage();
    setDemoAssignmentsByProject({});
    setUserAccount(null);
    setEmployees([]);
    setProjects([]);
    setCorrections([]);
    setActiveTab('match');
    setSignedOutSection('overview');
    setViewedEmployeeId(null);
    setActiveProjectId(null);
    setProjectTitle('');
    setProjectDescription('');
    setRequiredSkills([]);
    setAssignments([]);
    setAuthError(null);
    setAuthInfo(null);
  };

  const handleSeedEmployees = async () => {
    if (!user) return;
    setSeeding(true);
    setAiError(null);
    try {
      await seedNimbusEmployeesOnce(user.uid);
      const empList = await fetchEmployees();
      setEmployees(empList);
      setIsSeeded(true);
      showToast('Imported 60 fictional Nimbus Retail employees into Cloud Firestore.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to import sample employees.');
    } finally {
      setSeeding(false);
    }
  };

  const handleChangeRole = async (newRole: UserRole, newLinkedId: string) => {
    if ((!user && !supabaseUser && !githubUser && !isDemoMode) || !userAccount) return;
    setSavingRole(true);
    try {
      const safeLinkedId = newLinkedId || userAccount.linkedEmployeeId || 'emp_001';
      if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
        const nextAccount: UserAccount = {
          ...userAccount,
          role: newRole,
          linkedEmployeeId: safeLinkedId,
        };
        setUserAccount(nextAccount);
        persistLocalWorkspaceState({ userAccount: nextAccount });
        showToast(
          `Switched ${isDemoMode ? 'demo account' : 'workspace'} to ${newRole} role.`
        );
        return;
      }

      if (!user) return;
      await updateUserRoleAndLink(
        user.uid,
        user.displayName || userAccount.displayName,
        newRole,
        safeLinkedId
      );
      setUserAccount({
        ...userAccount,
        role: newRole,
        linkedEmployeeId: safeLinkedId,
      });
      const corrList = await fetchCorrections(newRole, user.uid);
      setCorrections(corrList);
      showToast(`Switched to ${newRole} role.`);
    } finally {
      setSavingRole(false);
    }
  };

  const handleExtractProjectSkills = async () => {
    if (!user && !supabaseUser && !githubUser && !isDemoMode) return;
    setExtractingProject(true);
    setAiError(null);
    try {
      if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
        let nextTitle = projectTitle.trim();
        let extracted: RequiredSkill[] = [];
        let usedAi = false;

        if ((supabaseUser && supabaseAccessToken) || githubUser) {
          try {
            const headers: Record<string, string> = {
              'Content-Type': 'application/json',
            };
            if (supabaseUser && supabaseAccessToken) {
              headers.Authorization = `Bearer ${supabaseAccessToken}`;
            }
            const res = await fetch('/api/ai/extract-project-skills', {
              method: 'POST',
              credentials: 'include',
              headers,
              body: JSON.stringify({
                title: projectTitle,
                description: projectDescription,
              }),
            });
            if (res.ok) {
              const data = (await res.json()) as {
                suggestedTitle?: string;
                requiredSkills?: RequiredSkill[];
              };
              if (Array.isArray(data.requiredSkills) && data.requiredSkills.length > 0) {
                extracted = data.requiredSkills;
                if (!nextTitle && data.suggestedTitle) {
                  nextTitle = data.suggestedTitle;
                }
                usedAi = true;
              }
            }
          } catch {
            // Fall back to deterministic extraction when AI endpoint is unavailable
          }
        }

        if (!usedAi) {
          const fallback = extractDemoProjectSkills(projectTitle, projectDescription);
          extracted = fallback.requiredSkills;
          if (!nextTitle) {
            nextTitle = fallback.suggestedTitle;
          }
        }

        if (!projectTitle.trim() && nextTitle) {
          setProjectTitle(nextTitle);
        }
        setRequiredSkills(extracted);

        if (!activeProjectId) {
          const newId = `proj_${supabaseUser ? 'supa' : githubUser ? 'gh' : 'demo'}_${Date.now()}`;
          const newProj: ProjectRequest = {
            id: newId,
            orgId: 'nimbus-retail',
            title: nextTitle || 'Untitled Staffing Project',
            description: projectDescription.trim(),
            createdByUid:
              userAccount?.uid ||
              supabaseUser?.id ||
              (githubUser ? `github_${githubUser.id}` : 'demo_lead_user'),
            createdByName: userAccount?.displayName || 'Demo Account',
            requiredSkills: extracted,
            status: 'active',
          };
          const nextProjects = [newProj, ...projects];
          setActiveProjectId(newId);
          setProjects(nextProjects);
          persistLocalWorkspaceState({ projects: nextProjects, activeProjectId: newId });
        }
        showToast(
          usedAi
            ? `Extracted ${extracted.length} required skills with Gemini.`
            : `Extracted ${extracted.length} required skills.`
        );
        return;
      }

      if (!user) return;
      const idToken = await user.getIdToken();
      const res = await fetch('/api/ai/extract-project-skills', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          title: projectTitle,
          description: projectDescription,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        suggestedTitle?: string;
        requiredSkills?: RequiredSkill[];
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gemini project skill extraction failed.');
      }
      if (!projectTitle.trim() && data.suggestedTitle) {
        setProjectTitle(data.suggestedTitle);
      }
      setRequiredSkills(data.requiredSkills || []);
      showToast(`Extracted ${data.requiredSkills?.length || 0} required skills with Gemini.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to extract project skills.');
    } finally {
      setExtractingProject(false);
    }
  };

  const handleExtractEmployeeSkills = async () => {
    if ((!user && !supabaseUser && !githubUser && !isDemoMode) || employees.length === 0) return;
    if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
      if ((supabaseUser && supabaseAccessToken) || githubUser) {
        setExtractingEmployees(true);
        setAiError(null);
        const pending = employees.filter((e) => !e.skillsExtractedAt);
        const targets = pending.length > 0 ? pending : employees;
        setExtractionProgress({ done: 0, total: targets.length });
        try {
          const chunkSize = 15;
          const updatedMap = new Map<string, ExtractedSkill[]>();
          let aiSucceeded = true;

          for (let i = 0; i < targets.length; i += chunkSize) {
            const chunk = targets.slice(i, i + chunkSize);
            const headers: Record<string, string> = {
              'Content-Type': 'application/json',
            };
            if (supabaseUser && supabaseAccessToken) {
              headers.Authorization = `Bearer ${supabaseAccessToken}`;
            }
            const res = await fetch('/api/ai/extract-employee-skills', {
              method: 'POST',
              credentials: 'include',
              headers,
              body: JSON.stringify({
                employees: chunk.map((e) => ({
                  id: e.id,
                  jobTitle: e.jobTitle,
                  department: e.department,
                  projectSource: e.projectSource,
                  projectText: e.projectText,
                  lastProjectMonthsAgo: e.lastProjectMonthsAgo,
                })),
              }),
            });
            if (!res.ok) {
              aiSucceeded = false;
              break;
            }
            const data = (await res.json()) as {
              results?: Array<{ id: string; extractedSkills: ExtractedSkill[] }>;
            };
            if (!data.results) {
              aiSucceeded = false;
              break;
            }
            for (const r of data.results) {
              updatedMap.set(r.id, r.extractedSkills);
            }
            setExtractionProgress({
              done: Math.min(i + chunk.length, targets.length),
              total: targets.length,
            });
          }

          if (aiSucceeded && updatedMap.size > 0) {
            const nowIso = new Date().toISOString();
            const nextEmployees = employees.map((emp) =>
              updatedMap.has(emp.id)
                ? { ...emp, extractedSkills: updatedMap.get(emp.id)!, skillsExtractedAt: nowIso }
                : emp
            );
            setEmployees(nextEmployees);
            persistLocalWorkspaceState({ employees: nextEmployees });
            showToast(`Extracted and merged skill aliases for ${targets.length} employees.`);
            return;
          }
        } catch {
          // Fall back to deterministic extraction below
        } finally {
          setExtractingEmployees(false);
          setExtractionProgress(null);
        }
      }

      const refreshed = buildDemoEmployees();
      setEmployees(refreshed);
      persistLocalWorkspaceState({ employees: refreshed });
      showToast(`Extracted and merged skill aliases for ${refreshed.length} employees.`);
      return;
    }

    if (!user) return;
    const pending = employees.filter((e) => !e.skillsExtractedAt);
    const targets = pending.length > 0 ? pending : employees;

    setExtractingEmployees(true);
    setAiError(null);
    setExtractionProgress({ done: 0, total: targets.length });

    try {
      const idToken = await user.getIdToken();
      const chunkSize = 15;
      const updatedMap = new Map<string, ExtractedSkill[]>();

      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        const res = await fetch('/api/ai/extract-employee-skills', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            employees: chunk.map((e) => ({
              id: e.id,
              jobTitle: e.jobTitle,
              department: e.department,
              projectSource: e.projectSource,
              projectText: e.projectText,
              lastProjectMonthsAgo: e.lastProjectMonthsAgo,
            })),
          }),
        });

        const data = (await res.json()) as {
          error?: string;
          results?: Array<{ id: string; extractedSkills: ExtractedSkill[] }>;
        };
        if (!res.ok || !data.results) {
          throw new Error(data.error || 'Gemini employee skill extraction failed.');
        }

        await saveExtractedSkillsBatch(data.results);
        for (const r of data.results) {
          updatedMap.set(r.id, r.extractedSkills);
        }

        setExtractionProgress({ done: Math.min(i + chunk.length, targets.length), total: targets.length });
      }

      const nowIso = new Date().toISOString();
      setEmployees((prev) =>
        prev.map((emp) =>
          updatedMap.has(emp.id)
            ? { ...emp, extractedSkills: updatedMap.get(emp.id)!, skillsExtractedAt: nowIso }
            : emp
        )
      );
      showToast(`Extracted and merged skill aliases for ${targets.length} employees.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Employee skill extraction failed.');
    } finally {
      setExtractingEmployees(false);
      setExtractionProgress(null);
    }
  };

  const handleSaveProject = async () => {
    if ((!user && !supabaseUser && !githubUser && !isDemoMode) || !userAccount || userAccount.role !== 'Lead') return;
    setSavingProject(true);
    setAiError(null);
    try {
      if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
        const savedId =
          activeProjectId ||
          `proj_${supabaseUser ? 'supa' : githubUser ? 'gh' : 'demo'}_${Date.now()}`;
        const existingIndex = projects.findIndex((p) => p.id === savedId);
        const savedProj: ProjectRequest = {
          id: savedId,
          orgId: 'nimbus-retail',
          title: projectTitle || 'Untitled Staffing Project',
          description: projectDescription,
          createdByUid: userAccount.uid,
          createdByName: userAccount.displayName,
          requiredSkills,
          status: 'active',
        };
        const nextProjects =
          existingIndex >= 0
            ? projects.map((p, idx) => (idx === existingIndex ? savedProj : p))
            : [savedProj, ...projects];
        setActiveProjectId(savedId);
        setProjects(nextProjects);
        persistLocalWorkspaceState({ projects: nextProjects, activeProjectId: savedId });
        showToast('Project and required skills saved.');
        return;
      }

      if (!user) return;
      const savedId = await saveProjectToFirestore({
        projectId: activeProjectId || undefined,
        title: projectTitle || 'Untitled Staffing Project',
        description: projectDescription,
        requiredSkills,
        createdByUid: user.uid,
        createdByName: userAccount.displayName,
        status: 'active',
      });
      setActiveProjectId(savedId);
      const updatedList = await fetchProjects();
      setProjects(updatedList);
      showToast('Project and required skills saved to Cloud Firestore.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSavingProject(false);
    }
  };

  const handleDecideAssignment = async (
    candidate: RankedCandidate,
    decision: AssignmentDecision,
    note: string
  ) => {
    if ((!user && !supabaseUser && !githubUser && !isDemoMode) || !userAccount || userAccount.role !== 'Lead' || !activeProjectId) return;
    setDecidingEmployeeId(candidate.employee.id);
    try {
      if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
        const nextAssignment: ProjectAssignment = {
          id: candidate.employee.id,
          projectId: activeProjectId,
          employeeId: candidate.employee.id,
          employeeName: candidate.employee.fullName,
          employeeTitle: candidate.employee.jobTitle,
          decision,
          isHiddenTalent: candidate.isHiddenTalent,
          matchScore: Math.round(candidate.totalScore * 10) / 10,
          matchedSkills: candidate.matchedSkills.map((m) => m.canonicalName),
          missingSkills: candidate.missingSkills.map((m) => m.canonicalName),
          note: note.trim(),
          decidedByUid: userAccount.uid,
          decidedByName: userAccount.displayName,
        };
        const currentList = demoAssignmentsByProject[activeProjectId] || [];
        const exists = currentList.some((a) => a.employeeId === candidate.employee.id);
        const nextList = exists
          ? currentList.map((a) => (a.employeeId === candidate.employee.id ? nextAssignment : a))
          : [...currentList, nextAssignment];
        const nextMap = { ...demoAssignmentsByProject, [activeProjectId]: nextList };
        setDemoAssignmentsByProject(nextMap);
        setAssignments(nextList);
        persistLocalWorkspaceState({ assignmentsByProject: nextMap });
        showToast(`${decision === 'approved' ? 'Approved' : 'Declined'} ${candidate.employee.fullName}.`);
        return;
      }

      if (!user) return;
      await saveAssignmentDecision({
        projectId: activeProjectId,
        employeeId: candidate.employee.id,
        employeeName: candidate.employee.fullName,
        employeeTitle: candidate.employee.jobTitle,
        decision,
        isHiddenTalent: candidate.isHiddenTalent,
        matchScore: candidate.totalScore,
        matchedSkills: candidate.matchedSkills.map((m) => m.canonicalName),
        missingSkills: candidate.missingSkills.map((m) => m.canonicalName),
        note,
        decidedByUid: user.uid,
        decidedByName: userAccount.displayName,
      });
      const nextAssignments = await fetchProjectAssignments(activeProjectId);
      setAssignments(nextAssignments);
      showToast(
        `${decision === 'approved' ? 'Approved' : 'Declined'} ${candidate.employee.fullName}.`
      );
    } finally {
      setDecidingEmployeeId(null);
    }
  };

  const handleOpenProject = async (proj: ProjectRequest) => {
    setActiveProjectId(proj.id);
    setProjectTitle(proj.title);
    setProjectDescription(proj.description);
    setRequiredSkills(proj.requiredSkills || []);
    if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
      setAssignments(demoAssignmentsByProject[proj.id] || []);
      persistLocalWorkspaceState({ activeProjectId: proj.id });
      setActiveTab('match');
      return;
    }
    const assignList = await fetchProjectAssignments(proj.id);
    setAssignments(assignList);
    setActiveTab('match');
  };

  const handleCreateNewProject = () => {
    setViewedEmployeeId(null);
    setActiveProjectId(null);
    setProjectTitle('');
    setProjectDescription('');
    setRequiredSkills([]);
    setAssignments([]);
    setActiveTab('match');
  };

  const handleSubmitSelfCorrection = async (input: {
    employee: EmployeeProfile;
    correctionType: CorrectionType;
    skillName: string;
    proposedLevel: number;
    evidenceText: string;
    reason: string;
    updatedAvailabilityStatus?: AvailabilityStatus;
    updatedAvailabilityPct?: number;
  }) => {
    if ((!user && !supabaseUser && !githubUser && !isDemoMode) || !userAccount) return;
    setSubmittingCorrection(true);
    try {
      const canonical = canonicalizeSkillName(input.skillName);
      const nextSkill: ExtractedSkill = {
        skillName: input.skillName,
        canonicalName: canonical,
        aliasesFound: [input.skillName],
        level: input.proposedLevel,
        evidenceQuote: input.evidenceText,
        sourceContext: 'Employee Self-Correction',
        monthsAgo: 0,
        verifiedBySelf: true,
      };
      const mergedSkills = mergeSkillAliases([...input.employee.extractedSkills, nextSkill]).map((s) =>
        s.canonicalName === canonical
          ? {
              ...s,
              verifiedBySelf: true,
              level: input.proposedLevel,
              evidenceQuote:
                input.correctionType === 'fix_evidence' ? input.evidenceText : s.evidenceQuote,
            }
          : s
      );

      const appendedText = input.employee.projectText.includes(input.evidenceText)
        ? input.employee.projectText
        : `${input.employee.projectText}\n[Self-correction: ${input.evidenceText}]`.slice(0, 2500);

      if ((isDemoMode || Boolean(supabaseUser) || Boolean(githubUser)) && !user) {
        const nextCorrection: ProfileCorrection = {
          id: `corr_${supabaseUser ? 'supa' : githubUser ? 'gh' : 'demo'}_${Date.now()}`,
          orgId: 'nimbus-retail',
          employeeId: input.employee.id,
          employeeName: input.employee.fullName,
          submittedByUid: userAccount.uid,
          correctionType: input.correctionType,
          skillName: input.skillName,
          canonicalName: canonical,
          proposedLevel: input.proposedLevel,
          evidenceText: input.evidenceText,
          reason: input.reason,
          status: 'applied',
          reviewedByUid: '',
        };
        const nextEmployees = employees.map((emp) =>
          emp.id === input.employee.id
            ? {
                ...emp,
                extractedSkills: mergedSkills,
                projectText: appendedText,
                availabilityStatus: input.updatedAvailabilityStatus || emp.availabilityStatus,
                availabilityPct:
                  typeof input.updatedAvailabilityPct === 'number'
                    ? input.updatedAvailabilityPct
                    : emp.availabilityPct,
                skillsExtractedAt: new Date().toISOString(),
              }
            : emp
        );
        const nextCorrections = [nextCorrection, ...corrections];
        setEmployees(nextEmployees);
        setCorrections(nextCorrections);
        persistLocalWorkspaceState({ employees: nextEmployees, corrections: nextCorrections });
        return;
      }

      if (!user) return;
      await submitEmployeeSelfCorrection({
        employee: input.employee,
        submittedByUid: user.uid,
        correctionType: input.correctionType,
        skillName: input.skillName,
        canonicalName: canonical,
        proposedLevel: input.proposedLevel,
        evidenceText: input.evidenceText,
        reason: input.reason,
        updatedAvailabilityStatus: input.updatedAvailabilityStatus,
        updatedAvailabilityPct: input.updatedAvailabilityPct,
        updatedExtractedSkills: mergedSkills,
        updatedProjectText: appendedText,
      });

      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === input.employee.id
            ? {
                ...emp,
                extractedSkills: mergedSkills,
                projectText: appendedText,
                availabilityStatus: input.updatedAvailabilityStatus || emp.availabilityStatus,
                availabilityPct:
                  typeof input.updatedAvailabilityPct === 'number'
                    ? input.updatedAvailabilityPct
                    : emp.availabilityPct,
                skillsExtractedAt: new Date().toISOString(),
              }
            : emp
        )
      );

      const corrList = await fetchCorrections(userAccount.role, user.uid);
      setCorrections(corrList);
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const linkedEmployee = useMemo(
    () => employees.find((e) => e.id === userAccount?.linkedEmployeeId) || employees[0],
    [employees, userAccount?.linkedEmployeeId]
  );

  const viewedEmployee = useMemo(
    () =>
      viewedEmployeeId
        ? employees.find((e) => e.id === viewedEmployeeId) || linkedEmployee
        : linkedEmployee,
    [employees, viewedEmployeeId, linkedEmployee]
  );

  const { ranked } = useMemo(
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

  const handleFooterNavigate = useCallback(
    (tab: AppTab, anchorId?: string) => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const scrollBehavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth';

      if (!user && !supabaseUser && !githubUser && !isDemoMode) {
        if (tab === 'features') {
          setSignInNotice(null);
          setSignedOutSection('features');
          document.getElementById('features')?.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
          return;
        }
        setSignedOutSection('overview');
        if (tab !== 'match') {
          setSignInNotice('Sign in or try the Instant Demo to open Skill Gaps, Employees, or My Profile.');
        } else {
          setSignInNotice(null);
        }
        window.scrollTo({ top: 0, behavior: scrollBehavior });
        return;
      }

      if (tab === 'profile') {
        setViewedEmployeeId(null);
      }
      setActiveTab(tab);

      window.setTimeout(() => {
        const target = anchorId ? document.getElementById(anchorId) : null;
        if (target) {
          target.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: scrollBehavior });
        }
      }, 40);
    },
    [user, supabaseUser, githubUser, isDemoMode]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen page-gradient-bg flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#475569]">
          <Loader2 className="w-5 h-5 text-[#4F46E5] animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Connecting to Human Capital Exchange...
        </div>
      </div>
    );
  }

  const isWorkspaceActive =
    Boolean(user) || Boolean(supabaseUser) || Boolean(githubUser) || isDemoMode;

  return (
    <div className="min-h-screen page-gradient-bg">
      {/* Main content has a solid background and relative z-10 so the fixed desktop footer reveal sits cleanly underneath */}
      <div className="relative z-10 min-h-screen page-gradient-bg">
        <FloatingBackgroundCubes />
        <div className="relative z-10">
          {!isWorkspaceActive ? (
            <>
              <HeaderNav
                signedIn={false}
                activeTab="match"
                activeSignedOutSection={signedOutSection}
                onSelectSignedOutSection={handleScrollToSignedOutSection}
                onSelectTab={() => handleScrollToSignedOutSection('overview', 'auth-card')}
                onNewProject={handleFocusSignIn}
                onSignIn={handleFocusSignIn}
                authLoading={anyAuthLoading}
                userDisplayName=""
                userEmail=""
                role="Lead"
                linkedEmployeeId="emp_001"
                employees={[]}
                projects={[]}
                activeProjectId={null}
                onOpenProject={() => {}}
                onChangeRole={() => {}}
                onSignOut={() => {}}
                savingRole={false}
              />

              <main className="mx-auto w-full max-w-[1100px] px-4 pt-10 pb-12 sm:px-6 sm:pt-14">
                <section
                  id="auth-card"
                  aria-labelledby="signin-heading"
                  className="card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10"
                >
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                    {/* Left Hero Column: Proposition + Interactive Actions + Editorial Visual */}
                    <div className="space-y-6 lg:col-span-7">
                      <div className="space-y-4">
                        <p className="text-sm font-semibold text-[#4F46E5]">
                          Internal mobility workspace · Nimbus Retail Exchange
                        </p>
                        <h1
                          id="signin-heading"
                          className="heading-gradient-accent text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.12] tracking-[-0.03em] text-balance"
                        >
                          Discover hidden skills inside your company before hiring outside.
                        </h1>
                        <p className="max-w-2xl text-base leading-7 text-[#475569] sm:text-lg">
                          Turn Confluence, Jira, and repository project notes into quote-backed skill evidence, uncover builders outside engineering titles, and approve rosters with full transparency.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={anyAuthLoading}
                          onClick={() => handleDemoSignIn('Lead')}
                          className="min-h-11 rounded-xl bg-[#4F46E5] px-5 text-sm font-semibold text-white shadow-[0_4px_0_#3730A3] transition-transform duration-150 hover:-translate-y-0.5 hover:bg-[#4338CA] active:translate-y-[2px] disabled:opacity-70 focus-visible:outline-[#4F46E5] inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          Try Instant Demo
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectLandingAuthMode('signup')}
                          className="min-h-11 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 focus-visible:outline-[#4F46E5] whitespace-nowrap"
                        >
                          Sign Up Free
                        </button>
                        <button
                          type="button"
                          onClick={() => handleScrollToSignedOutSection('workflow', 'workflow')}
                          className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          See how it works
                          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-gradient-to-br from-[#EEF2FF] via-white to-[#F5F3FF]">
                        <img
                          src="/src/assets/images/talent_showcase_operations_1797099575662.jpg"
                          alt="Retail operations and data analytics team reviewing demand-forecasting and store replenishment skills together"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-4 text-white">
                          <p className="text-xs font-semibold text-indigo-200">
                            Deterministic 60 / 20 / 20 matching · Human-approved rosters
                          </p>
                          <p className="mt-0.5 text-sm font-semibold">
                            Compare Store Ops, Merchandising, Data, and Engineering builders side by side.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Right Hero Column: Preserved Sign In / Sign Up / OAuth / Demo Card */}
                    <div className="lg:col-span-5">
                      <div className="w-full rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_2px_0_#E2E8F0,0_12px_28px_rgba(15,23,42,0.06)]">
                        <div
                          role="tablist"
                          aria-label="Authentication mode"
                          className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={authMode === 'signin'}
                            onClick={() => handleSwitchAuthMode('signin')}
                            className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                              authMode === 'signin'
                                ? 'bg-white text-[#4F46E5] shadow-xs'
                                : 'text-[#475569] hover:text-[#0F172A]'
                            }`}
                          >
                            Sign In
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={authMode === 'signup'}
                            onClick={() => handleSwitchAuthMode('signup')}
                            className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                              authMode === 'signup'
                                ? 'bg-white text-[#4F46E5] shadow-xs'
                                : 'text-[#475569] hover:text-[#0F172A]'
                            }`}
                          >
                            Sign Up
                          </button>
                        </div>

                        {authError && (
                          <div
                            role="alert"
                            className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFE4E6] px-4 py-3 text-sm font-medium text-[#9F1239]"
                          >
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9F1239]" aria-hidden="true" />
                            <span className="leading-5 text-[#9F1239]">{authError}</span>
                          </div>
                        )}

                        {authInfo && !authError && (
                          <div
                            role="status"
                            className="mt-4 rounded-xl border border-indigo-200 bg-[#EEF2FF] px-4 py-3 text-sm font-medium text-[#0F172A]"
                          >
                            {authInfo}
                          </div>
                        )}

                        <form onSubmit={handleSupabaseAuthSubmit} className="mt-5 space-y-4" noValidate>
                          {authMode === 'signup' && (
                            <div className="space-y-1.5">
                              <label
                                htmlFor="auth-fullname"
                                className="block text-sm font-semibold text-[#0F172A]"
                              >
                                Full Name <span className="font-normal text-[#64748B]">(optional)</span>
                              </label>
                              <input
                                id="auth-fullname"
                                type="text"
                                autoComplete="name"
                                value={fullNameInput}
                                onChange={(e) => setFullNameInput(e.target.value)}
                                placeholder="Alex Morgan"
                                className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                              />
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <label
                              htmlFor="auth-email"
                              className="block text-sm font-semibold text-[#0F172A]"
                            >
                              Email
                            </label>
                            <input
                              id="auth-email"
                              type="email"
                              required
                              autoComplete="email"
                              value={emailInput}
                              onChange={(e) => setEmailInput(e.target.value)}
                              placeholder="you@company.com"
                              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="auth-password"
                              className="block text-sm font-semibold text-[#0F172A]"
                            >
                              Password
                            </label>
                            <input
                              id="auth-password"
                              type="password"
                              required
                              autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                              value={passwordInput}
                              onChange={(e) => setPasswordInput(e.target.value)}
                              placeholder={authMode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                              className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={anyAuthLoading}
                            className="min-h-11 w-full rounded-xl bg-[#4F46E5] px-5 text-base font-semibold text-[#FFFFFF] shadow-[0_4px_0_#3730A3,0_8px_16px_rgba(79,70,229,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#4338CA] active:translate-y-[4px] active:shadow-none disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-2"
                          >
                            {authLoading && (
                              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            )}
                            {authMode === 'signin'
                              ? authLoading
                                ? 'Signing In...'
                                : 'Sign In'
                              : authLoading
                                ? 'Creating Account...'
                                : 'Sign Up'}
                          </button>
                        </form>

                        <div className="mt-4 text-center text-sm text-[#475569]">
                          {authMode === 'signin' ? (
                            <>
                              Don&apos;t have an account?{' '}
                              <button
                                type="button"
                                onClick={() => handleSwitchAuthMode('signup')}
                                className="font-semibold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5]"
                              >
                                Sign Up
                              </button>
                            </>
                          ) : (
                            <>
                              Already have an account?{' '}
                              <button
                                type="button"
                                onClick={() => handleSwitchAuthMode('signin')}
                                className="font-semibold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5]"
                              >
                                Sign In
                              </button>
                            </>
                          )}
                        </div>

                        <div className="my-5 flex items-center gap-3">
                          <div className="h-px flex-1 bg-[#E2E8F0]" />
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                            or continue with
                          </span>
                          <div className="h-px flex-1 bg-[#E2E8F0]" />
                        </div>

                        <div className="space-y-2.5">
                          <button
                            type="button"
                            disabled={anyAuthLoading}
                            onClick={handleGoogleAuth}
                            className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-[0_2px_0_#E2E8F0] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_4px_0_#CBD5E1] active:translate-y-[2px] active:shadow-none disabled:cursor-wait disabled:opacity-70 focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-2.5"
                          >
                            {oauthProviderLoading === 'google' ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5] motion-reduce:animate-none" aria-hidden="true" />
                            ) : (
                              <GoogleMark />
                            )}
                            {oauthProviderLoading === 'google'
                              ? 'Connecting to Google...'
                              : `${authMode === 'signin' ? 'Sign in' : 'Sign up'} with Google`}
                          </button>

                          <button
                            type="button"
                            disabled={anyAuthLoading}
                            onClick={handleGitHubAuth}
                            className="min-h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-[0_2px_0_#E2E8F0] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_4px_0_#CBD5E1] active:translate-y-[2px] active:shadow-none disabled:cursor-wait disabled:opacity-70 focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-2.5"
                          >
                            {oauthProviderLoading === 'github' ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#0F172A] motion-reduce:animate-none" aria-hidden="true" />
                            ) : (
                              <GitHubMark />
                            )}
                            {oauthProviderLoading === 'github'
                              ? 'Connecting to GitHub...'
                              : `${authMode === 'signin' ? 'Sign in' : 'Sign up'} with GitHub`}
                          </button>
                        </div>

                        <div className="my-5 flex items-center gap-3">
                          <div className="h-px flex-1 bg-[#E2E8F0]" />
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                            or
                          </span>
                          <div className="h-px flex-1 bg-[#E2E8F0]" />
                        </div>

                        <button
                          type="button"
                          disabled={anyAuthLoading}
                          onClick={() => handleDemoSignIn('Lead')}
                          className="min-h-11 w-full rounded-xl border border-indigo-200 bg-white px-5 text-base font-semibold text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_16px_rgba(79,70,229,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EEF2FF] hover:shadow-[0_6px_0_#C7D2FE,0_12px_20px_rgba(79,70,229,0.16)] active:translate-y-[4px] active:shadow-none disabled:opacity-70 focus-visible:outline-[#4F46E5] inline-flex items-center justify-center gap-2"
                        >
                          <UserCheck className="h-5 w-5" aria-hidden="true" />
                          Try Instant Demo
                        </button>
                        <p className="mt-3 text-center text-xs text-[#64748B]">
                          Starts as Project Lead with 60 fictional employees preloaded — switch to Employee anytime.
                        </p>
                      </div>
                    </div>
                  </div>

                  {signInNotice && !authError && (
                    <div
                      role="status"
                      className="mt-6 flex flex-col items-center justify-center gap-3 rounded-xl border border-indigo-200 bg-[#EEF2FF] p-4 text-center text-base font-semibold text-[#0F172A] sm:flex-row"
                    >
                      <span>{signInNotice}</span>
                      <button
                        type="button"
                        onClick={() => handleDemoSignIn('Lead')}
                        className="shrink-0 rounded-lg bg-[#4F46E5] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#4338CA] focus-visible:outline-[#4F46E5]"
                      >
                        Try Instant Demo
                      </button>
                    </div>
                  )}

                  {/* Full-Width 4-Column Key Metrics Strip */}
                  <dl className="mt-8 grid grid-cols-1 gap-5 border-t border-[#E2E8F0] pt-6 text-[#0F172A] sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
                    <div>
                      <dt className="text-xs font-semibold text-[#64748B]">
                        Preloaded talent index
                      </dt>
                      <dd className="mt-1 text-2xl font-bold text-[#0F172A]">
                        60 employees
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold text-[#64748B]">
                        Deterministic ranking formula
                      </dt>
                      <dd className="mt-1 text-2xl font-bold text-[#4F46E5]">
                        60 / 20 / 20
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold text-[#64748B]">
                        Skill evidence coverage
                      </dt>
                      <dd className="mt-1 text-2xl font-bold text-[#0F766E]">
                        100% quote-backed
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold text-[#64748B]">
                        Assignment governance
                      </dt>
                      <dd className="mt-1 text-2xl font-bold text-[#0F172A]">
                        Human Lead sign-off
                      </dd>
                    </div>
                  </dl>
                </section>
              </main>

              <LandingSections
                onSelectAuthMode={handleSelectLandingAuthMode}
                onDemoSignIn={() => handleDemoSignIn('Lead')}
              />

              <FeaturesSection
                onDemoSignIn={() => handleDemoSignIn('Lead')}
                onSelectAuthMode={handleSelectLandingAuthMode}
              />
            </>
          ) : (
            <>
              <HeaderNav
                isDemoMode={isDemoMode && !user && !supabaseUser && !githubUser}
                activeTab={activeTab}
                onSelectTab={(tab) => {
                  if (tab === 'profile') setViewedEmployeeId(null);
                  setActiveTab(tab);
                  if (tab === 'features') {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  }
                }}
                onNewProject={handleCreateNewProject}
                onSignIn={async () => {
                  await handleSignOut();
                  handleFocusSignIn();
                }}
                authLoading={anyAuthLoading}
                userDisplayName={
                  userAccount?.displayName ||
                  user?.displayName ||
                  (typeof supabaseUser?.user_metadata?.full_name === 'string'
                    ? supabaseUser.user_metadata.full_name
                    : '') ||
                  supabaseUser?.email?.split('@')[0] ||
                  githubUser?.name ||
                  githubUser?.login ||
                  'Demo Account'
                }
                userEmail={
                  user?.email ||
                  supabaseUser?.email ||
                  githubUser?.email ||
                  (isDemoMode ? 'demo@nimbus-retail.example' : '')
                }
                role={userAccount?.role || 'Lead'}
                linkedEmployeeId={userAccount?.linkedEmployeeId || 'emp_001'}
                employees={employees}
                projects={projects}
                activeProjectId={activeProjectId}
                onOpenProject={handleOpenProject}
                onChangeRole={handleChangeRole}
                onSignOut={handleSignOut}
                savingRole={savingRole}
              />

              {activeTab === 'features' ? (
                <>
                  {toastMessage && (
                    <div className="mx-auto mt-8 w-full max-w-[1100px] px-4 sm:px-6">
                      <div
                        role="status"
                        className="flex w-full items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-[#EEF2FF] px-5 py-4 text-sm font-semibold text-[#0F172A] shadow-[0_3px_0_#C7D2FE]"
                      >
                        <span>{toastMessage}</span>
                        <button
                          type="button"
                          onClick={() => setToastMessage(null)}
                          className="shrink-0 font-bold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5]"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="mt-6 sm:mt-8">
                    <FeaturesSection />
                  </div>
                </>
              ) : (
              <main className="mx-auto mt-12 w-full max-w-[1100px] space-y-8 px-4 pb-16 sm:px-6">
                {toastMessage && (
                  <div
                    role="status"
                    className="flex w-full items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-[#EEF2FF] px-5 py-4 text-sm font-semibold text-[#0F172A] shadow-[0_3px_0_#C7D2FE]"
                  >
                    <span>{toastMessage}</span>
                    <button
                      type="button"
                      onClick={() => setToastMessage(null)}
                      className="shrink-0 font-bold text-[#4F46E5] hover:underline focus-visible:outline-[#4F46E5]"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {loadingWorkspace ? (
                  <div className="card-top-accent flex w-full items-center justify-center gap-3 rounded-2xl border border-[#E2E8F0] p-10 text-base font-medium text-[#475569] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)]">
                    <Loader2 className="h-5 w-5 animate-spin text-[#4F46E5] motion-reduce:animate-none" aria-hidden="true" />
                    Loading Nimbus Retail workspace from Cloud Firestore...
                  </div>
                ) : !isSeeded && employees.length === 0 ? (
                  <section className="card-top-accent w-full space-y-4 rounded-2xl border border-[#E2E8F0] p-6 text-center text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10">
                    <Database className="mx-auto h-8 w-8 text-[#4F46E5]" aria-hidden="true" />
                    <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
                      First-time setup
                    </p>
                    <h1 className="heading-gradient-accent mx-auto w-fit text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                      Import Nimbus Retail Employee Directory
                    </h1>
                    <p className="mx-auto max-w-lg text-base leading-7 text-[#475569]">
                      No attached dataset was provided, so we prepared 60 realistic fictional Nimbus Retail employees. Import them into Cloud Firestore once to begin.
                    </p>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedEmployees}
                      className="min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-7 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-[#4F46E5] inline-flex items-center gap-2"
                    >
                      {seeding ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                          Importing 60 Employees...
                        </>
                      ) : (
                        <>
                          <Database className="h-4 w-4" aria-hidden="true" />
                          Import 60 Fictional Employees Once
                        </>
                      )}
                    </button>
                  </section>
                ) : (
                  <>
                    {activeTab === 'match' && (
                      <MatchStudio
                        role={userAccount?.role || 'Lead'}
                        employees={employees}
                        activeProjectId={activeProjectId}
                        projectTitle={projectTitle}
                        projectDescription={projectDescription}
                        requiredSkills={requiredSkills}
                        assignments={assignments}
                        onChangeTitle={setProjectTitle}
                        onChangeDescription={setProjectDescription}
                        onChangeRequiredSkills={setRequiredSkills}
                        onExtractProjectSkills={handleExtractProjectSkills}
                        onSaveProject={handleSaveProject}
                        onDecideAssignment={handleDecideAssignment}
                        onTriggerEmployeeExtraction={handleExtractEmployeeSkills}
                        extractingProject={extractingProject}
                        savingProject={savingProject}
                        extractingEmployees={extractingEmployees}
                        extractionProgress={extractionProgress}
                        decidingEmployeeId={decidingEmployeeId}
                        aiError={aiError}
                      />
                    )}

                    {activeTab === 'gaps' && (
                      <SkillGapCard
                        skillGaps={skillGaps}
                        metrics={metrics}
                        hasRequiredSkills={requiredSkills.length > 0}
                        onGoToMatch={() => setActiveTab('match')}
                      />
                    )}

                    {activeTab === 'employees' && (
                      <TalentDirectory
                        employees={employees}
                        onSelectEmployee={(employeeId) => {
                          setViewedEmployeeId(employeeId);
                          setActiveTab('profile');
                        }}
                        onTriggerExtraction={handleExtractEmployeeSkills}
                        extracting={extractingEmployees}
                        extractionProgress={extractionProgress}
                      />
                    )}

                    {activeTab === 'profile' && (
                      <EmployeeProfileView
                        role={userAccount?.role || 'Lead'}
                        employee={viewedEmployee}
                        linkedEmployeeId={linkedEmployee?.id || userAccount?.linkedEmployeeId || 'emp_001'}
                        isViewingOwnProfile={!viewedEmployeeId || viewedEmployee?.id === linkedEmployee?.id}
                        corrections={corrections}
                        onBackToEmployees={
                          viewedEmployeeId && viewedEmployee?.id !== linkedEmployee?.id
                            ? () => {
                                setViewedEmployeeId(null);
                                setActiveTab('employees');
                              }
                            : undefined
                        }
                        onSwitchToEmployeeRole={() =>
                          handleChangeRole('Employee', userAccount?.linkedEmployeeId || 'emp_001')
                        }
                        onSubmitCorrection={handleSubmitSelfCorrection}
                        submittingCorrection={submittingCorrection}
                      />
                    )}
                  </>
                )}
              </main>
              )}
            </>
          )}
        </div>
      </div>

      {/* Rendered once after main content */}
      <CinematicFooter onNavigateTab={handleFooterNavigate} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ExchangeWorkspace />
    </ErrorBoundary>
  );
}
