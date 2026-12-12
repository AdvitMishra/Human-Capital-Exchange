import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertCircle, ArrowDown, ArrowRight, Database, Loader2, RefreshCw, UserCheck } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EmployeeProfileView } from './components/EmployeeProfileView';
import { FloatingBackgroundCubes } from './components/FloatingBackgroundCubes';
import { HeaderNav, type AppTab } from './components/HeaderNav';
import { MatchStudio } from './components/MatchStudio';
import { SkillGapCard } from './components/SkillGapCard';
import { TalentDirectory } from './components/TalentDirectory';
import FeaturesSection from './components/ui/features-section';
import { LiquidButton } from './components/ui/liquid-glass-button';
import { CinematicFooter } from './components/ui/motion-footer';
import {
  buildDemoEmployees,
  clearDemoSessionFromStorage,
  createInitialDemoSession,
  extractDemoProjectSkills,
  loadDemoSessionFromStorage,
  saveDemoSessionToStorage,
  type DemoSessionData,
} from './lib/demoWorkspace';
import { auth, signInWithGoogle } from './lib/firebase';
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

function ExchangeWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoAssignmentsByProject, setDemoAssignmentsByProject] = useState<Record<string, ProjectAssignment[]>>({});
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signInNotice, setSignInNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('match');
  const [signedOutNav, setSignedOutNav] = useState<'match' | 'features'>('match');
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

  const applyDemoSession = useCallback((session: DemoSessionData) => {
    setIsDemoMode(true);
    setIsSeeded(true);
    setLoadingWorkspace(false);
    setAiError(null);
    setAuthError(null);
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
    setAssignments(
      activeProj ? (session.assignmentsByProject?.[activeProj.id] || []) : []
    );
  }, []);

  const persistDemoState = useCallback(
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
      saveDemoSessionToStorage(next);
    },
    [userAccount, employees, projects, demoAssignmentsByProject, corrections, activeProjectId]
  );

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setIsDemoMode(false);
        clearDemoSessionFromStorage();
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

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

    const savedDemo = loadDemoSessionFromStorage();
    if (savedDemo) {
      applyDemoSession(savedDemo);
      return;
    }

    if (!isDemoMode) {
      setUserAccount(null);
      setEmployees([]);
      setProjects([]);
      setAssignments([]);
      setCorrections([]);
    }
  }, [authReady, user, isDemoMode, applyDemoSession, loadWorkspaceData]);

  const formatAuthError = (err: unknown): string => {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: string }).code) : '';
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return `Sign-in was interrupted because the Google popup closed before finishing. Allow pop-ups for this site and verify "${host}" is listed under Firebase Authentication → Authorized domains, then click Try again.`;
    }
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and click Try again.';
    }
    if (code === 'auth/unauthorized-domain') {
      return `The domain "${host}" is not yet authorized in Firebase Authentication. Add it to Authorized domains in Firebase Console and click Try again.`;
    }
    return err instanceof Error ? err.message : 'Google sign-in could not be completed. Please try again.';
  };

  const handleSignIn = async () => {
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError(null);
    setSignInNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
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
    applyDemoSession(session);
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
    setIsDemoMode(false);
    clearDemoSessionFromStorage();
    setDemoAssignmentsByProject({});
    setUserAccount(null);
    setEmployees([]);
    setProjects([]);
    setCorrections([]);
    setActiveTab('match');
    setSignedOutNav('match');
    setViewedEmployeeId(null);
    setActiveProjectId(null);
    setProjectTitle('');
    setProjectDescription('');
    setRequiredSkills([]);
    setAssignments([]);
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
    if ((!user && !isDemoMode) || !userAccount) return;
    setSavingRole(true);
    try {
      const safeLinkedId = newLinkedId || userAccount.linkedEmployeeId || 'emp_001';
      if (isDemoMode && !user) {
        const nextAccount: UserAccount = {
          ...userAccount,
          role: newRole,
          linkedEmployeeId: safeLinkedId,
        };
        setUserAccount(nextAccount);
        persistDemoState({ userAccount: nextAccount });
        showToast(`Switched demo account to ${newRole} role.`);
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
    if (!user && !isDemoMode) return;
    setExtractingProject(true);
    setAiError(null);
    try {
      if (isDemoMode && !user) {
        const { suggestedTitle, requiredSkills: extracted } = extractDemoProjectSkills(
          projectTitle,
          projectDescription
        );
        const nextTitle = projectTitle.trim() ? projectTitle : suggestedTitle;
        if (!projectTitle.trim()) {
          setProjectTitle(nextTitle);
        }
        setRequiredSkills(extracted);
        if (!activeProjectId) {
          const newId = `proj_demo_${Date.now()}`;
          const newProj: ProjectRequest = {
            id: newId,
            orgId: 'nimbus-retail',
            title: nextTitle,
            description: projectDescription.trim(),
            createdByUid: userAccount?.uid || 'demo_lead_user',
            createdByName: userAccount?.displayName || 'Demo Account',
            requiredSkills: extracted,
            status: 'active',
          };
          const nextProjects = [newProj, ...projects];
          setActiveProjectId(newId);
          setProjects(nextProjects);
          persistDemoState({ projects: nextProjects, activeProjectId: newId });
        }
        showToast(`Extracted ${extracted.length} required skills in Demo mode.`);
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
    if ((!user && !isDemoMode) || employees.length === 0) return;
    if (isDemoMode && !user) {
      const refreshed = buildDemoEmployees();
      setEmployees(refreshed);
      persistDemoState({ employees: refreshed });
      showToast(`Extracted and merged skill aliases for ${refreshed.length} demo employees.`);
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
    if ((!user && !isDemoMode) || !userAccount || userAccount.role !== 'Lead') return;
    setSavingProject(true);
    setAiError(null);
    try {
      if (isDemoMode && !user) {
        const savedId = activeProjectId || `proj_demo_${Date.now()}`;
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
        persistDemoState({ projects: nextProjects, activeProjectId: savedId });
        showToast('Project and required skills saved in Demo workspace.');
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
    if ((!user && !isDemoMode) || !userAccount || userAccount.role !== 'Lead' || !activeProjectId) return;
    setDecidingEmployeeId(candidate.employee.id);
    try {
      if (isDemoMode && !user) {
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
        persistDemoState({ assignmentsByProject: nextMap });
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
    if (isDemoMode && !user) {
      setAssignments(demoAssignmentsByProject[proj.id] || []);
      persistDemoState({ activeProjectId: proj.id });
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
    if ((!user && !isDemoMode) || !userAccount) return;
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

      if (isDemoMode && !user) {
        const nextCorrection: ProfileCorrection = {
          id: `corr_demo_${Date.now()}`,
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
        persistDemoState({ employees: nextEmployees, corrections: nextCorrections });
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

      if (!user && !isDemoMode) {
        if (tab === 'features') {
          setSignInNotice(null);
          setSignedOutNav('features');
          document.getElementById('features')?.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
          return;
        }
        setSignedOutNav('match');
        if (tab !== 'match') {
          setSignInNotice('Sign in with Google or try the Demo Account to open Skill Gaps, Employees, or My Profile.');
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
    [user, isDemoMode]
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

  const isWorkspaceActive = Boolean(user) || isDemoMode;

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
                activeTab={signedOutNav}
                onSelectTab={(tab) => {
                  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  const scrollBehavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth';
                  if (tab === 'features') {
                    setSignInNotice(null);
                    setSignedOutNav('features');
                    document.getElementById('features')?.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
                    return;
                  }
                  setSignedOutNav('match');
                  if (tab !== 'match') {
                    setSignInNotice('Sign in with Google or try the Demo Account to open Skill Gaps, Employees, or My Profile.');
                  } else {
                    setSignInNotice(null);
                  }
                  window.scrollTo({ top: 0, behavior: scrollBehavior });
                }}
                onNewProject={handleSignIn}
                onSignIn={handleSignIn}
                authLoading={authLoading}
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

              <main className="mx-auto w-full max-w-[1100px] px-4 pt-12 pb-16 sm:px-6 sm:pt-16">
                <section
                  aria-labelledby="signin-heading"
                  className="card-top-accent w-full scroll-mt-28 rounded-2xl border border-[#E2E8F0] p-6 text-[#0F172A] shadow-[0_4px_0_#CBD5E1,0_10px_26px_rgba(15,23,42,0.1),0_24px_46px_rgba(15,23,42,0.06)] sm:p-10 reveal-section reveal-section-visible"
                >
                  <div className="mx-auto max-w-2xl text-center">
                    <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-[#4F46E5]">
                      Internal mobility workspace
                    </p>
                    <h1
                      id="signin-heading"
                      className="heading-gradient-accent text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
                    >
                      Discover hidden skills inside your company before hiring outside.
                    </h1>
                    <p className="mt-4 text-base leading-7 text-[#475569] sm:text-lg">
                      Sign in with Google for live AI &amp; cloud storage, or launch the instant Demo Account to explore every feature right away.
                    </p>
                  </div>

                  <div className="mt-8 flex flex-col items-center gap-3">
                    <div className="flex flex-wrap items-center justify-center gap-4">
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={handleSignIn}
                        className="min-h-11 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] px-7 text-base font-semibold text-white shadow-[0_6px_0_#3730A3,0_10px_18px_rgba(79,70,229,0.25)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#6D28D9] hover:shadow-[0_8px_0_#3730A3,0_14px_22px_rgba(79,70,229,0.28)] active:translate-y-[6px] active:shadow-[0_0_0_#3730A3,0_2px_5px_rgba(79,70,229,0.18)] disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 focus-visible:outline-[#4F46E5] inline-flex items-center gap-2"
                      >
                        {authLoading ? (
                          <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="h-5 w-5" aria-hidden="true" />
                        )}
                        Sign in with Google to Start
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDemoSignIn('Lead')}
                        className="min-h-11 rounded-xl border border-indigo-200 bg-white px-6 text-base font-semibold text-[#4F46E5] shadow-[0_4px_0_#C7D2FE,0_8px_16px_rgba(79,70,229,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EEF2FF] hover:shadow-[0_6px_0_#C7D2FE,0_12px_20px_rgba(79,70,229,0.16)] active:translate-y-[4px] active:shadow-none focus-visible:outline-[#4F46E5] inline-flex items-center gap-2"
                      >
                        <UserCheck className="h-5 w-5" aria-hidden="true" />
                        Try Demo Account
                      </button>
                      <LiquidButton
                        type="button"
                        size="lg"
                        className="text-base font-semibold text-[#4F46E5]"
                        onClick={() => {
                          const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                          setSignInNotice(null);
                          setSignedOutNav('features');
                          document.getElementById('features')?.scrollIntoView({
                            behavior: reduceMotion ? 'auto' : 'smooth',
                            block: 'start',
                          });
                        }}
                      >
                        Explore features
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </LiquidButton>
                    </div>
                    <span className="text-sm text-[#475569]">
                      Demo Account starts as Project Lead with 60 fictional employees preloaded — switch to Employee anytime in the header menu.
                    </span>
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
                        Launch Demo Account
                      </button>
                    </div>
                  )}

                  {authError && (
                    <div
                      role="alert"
                      className="mt-6 space-y-3 rounded-xl border border-[#FECDD3] bg-[#FFE4E6] p-5 text-base text-[#9F1239]"
                    >
                      <div className="flex items-start gap-3">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#9F1239]" aria-hidden="true" />
                        <div className="space-y-1">
                          <p className="font-bold text-[#9F1239]">Google sign-in did not complete</p>
                          <p className="text-sm leading-6 text-[#9F1239]">{authError}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={handleSignIn}
                          className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-base font-semibold text-[#0F172A] shadow-[0_3px_0_#CBD5E1] transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow-[0_5px_0_#CBD5E1,0_9px_16px_rgba(15,23,42,0.1)] active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5] inline-flex items-center gap-2"
                        >
                          <RefreshCw className="h-4 w-4" aria-hidden="true" />
                          Try again
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDemoSignIn('Lead')}
                          className="min-h-11 rounded-xl bg-[#4F46E5] px-5 text-base font-semibold text-white shadow-[0_3px_0_#3730A3] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#4338CA] active:translate-y-[3px] active:shadow-none focus-visible:outline-[#4F46E5] inline-flex items-center gap-2"
                        >
                          <UserCheck className="h-4 w-4" aria-hidden="true" />
                          Explore Demo Account instead
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="mt-8 grid grid-cols-1 gap-5 border-t border-[#E2E8F0] pt-6 text-base text-[#0F172A] sm:grid-cols-3">
                    <div>
                      <p className="font-bold text-[#0F172A]">Deterministic ranking</p>
                      <p className="mt-1 text-sm text-[#4F46E5] font-semibold">
                        60% evidence · 20% recency · 20% availability
                      </p>
                    </div>
                    <div>
                      <p className="font-bold text-[#0F172A]">Hidden talent</p>
                      <p className="mt-1 text-sm text-[#475569]">
                        Finds skills beyond job titles using project logs.
                      </p>
                    </div>
                    <div>
                      <p className="font-bold text-[#0F172A]">Human decision</p>
                      <p className="mt-1 text-sm text-[#475569]">
                        System recommends; Leads approve or decline.
                      </p>
                    </div>
                  </div>
                </section>
              </main>

              <FeaturesSection />
            </>
          ) : (
            <>
              <HeaderNav
                isDemoMode={isDemoMode && !user}
                activeTab={activeTab}
                onSelectTab={(tab) => {
                  if (tab === 'profile') setViewedEmployeeId(null);
                  setActiveTab(tab);
                  if (tab === 'features') {
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  }
                }}
                onNewProject={handleCreateNewProject}
                onSignIn={handleSignIn}
                authLoading={authLoading}
                userDisplayName={userAccount?.displayName || user?.displayName || 'Demo Account'}
                userEmail={user?.email || (isDemoMode ? 'demo@nimbus-retail.example' : '')}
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
