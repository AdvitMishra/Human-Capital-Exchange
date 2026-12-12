import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { NIMBUS_RETAIL_EMPLOYEES } from '../data/nimbusEmployees';
import type {
  AssignmentDecision,
  CorrectionType,
  EmployeeProfile,
  ExtractedSkill,
  ProfileCorrection,
  ProjectAssignment,
  ProjectRequest,
  RequiredSkill,
  UserAccount,
  UserRole,
} from '../types/exchange';

function requireDb(): Firestore {
  if (!db) {
    throw new Error('Cloud Firestore is not configured for this deployment.');
  }
  return db;
}

export async function getOrCreateUserAccount(
  uid: string,
  displayName: string
): Promise<UserAccount> {
  const path = `users/${uid}`;
  try {
    const ref = doc(requireDb(), 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserAccount;
    }
    const newAccount: UserAccount = {
      uid,
      displayName: (displayName || 'Nimbus Member').slice(0, 120),
      role: 'Lead',
      linkedEmployeeId: 'emp_001',
    };
    await setDoc(ref, {
      ...newAccount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newAccount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserRoleAndLink(
  uid: string,
  displayName: string,
  role: UserRole,
  linkedEmployeeId: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(requireDb(), 'users', uid);
    await updateDoc(ref, {
      displayName: (displayName || 'Nimbus Member').slice(0, 120),
      role,
      linkedEmployeeId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function checkSeedStatus(): Promise<boolean> {
  const path = 'meta/seedStatus';
  try {
    const snap = await getDoc(doc(requireDb(), 'meta', 'seedStatus'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function seedNimbusEmployeesOnce(uid: string): Promise<void> {
  const path = 'employees';
  try {
    const alreadySeeded = await checkSeedStatus();
    if (alreadySeeded) return;

    const database = requireDb();
    const batch = writeBatch(database);
    for (const emp of NIMBUS_RETAIL_EMPLOYEES) {
      const empRef = doc(database, 'employees', emp.id);
      batch.set(empRef, {
        orgId: 'nimbus-retail',
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        jobTitle: emp.jobTitle,
        department: emp.department,
        availabilityStatus: emp.availabilityStatus,
        availabilityPct: emp.availabilityPct,
        lastProjectMonthsAgo: emp.lastProjectMonthsAgo,
        projectSource: emp.projectSource,
        projectText: emp.projectText,
        extractedSkills: [],
        skillsExtractedAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(database, 'meta', 'seedStatus'), {
      orgId: 'nimbus-retail',
      seeded: true,
      count: NIMBUS_RETAIL_EMPLOYEES.length,
      seededByUid: uid,
      seededAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchEmployees(): Promise<EmployeeProfile[]> {
  const path = 'employees';
  try {
    const q = query(
      collection(requireDb(), 'employees'),
      where('orgId', '==', 'nimbus-retail'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EmployeeProfile, 'id'>),
      }))
      .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveExtractedSkillsBatch(
  updates: Array<{ id: string; extractedSkills: ExtractedSkill[] }>
): Promise<void> {
  const path = 'employees';
  try {
    const database = requireDb();
    const batch = writeBatch(database);
    const timestampIso = new Date().toISOString();
    for (const item of updates) {
      batch.update(doc(database, 'employees', item.id), {
        extractedSkills: item.extractedSkills.slice(0, 20),
        skillsExtractedAt: timestampIso,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchProjects(): Promise<ProjectRequest[]> {
  const path = 'projects';
  try {
    const q = query(
      collection(requireDb(), 'projects'),
      where('orgId', '==', 'nimbus-retail'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProjectRequest, 'id'>),
      }))
      .sort((a, b) => b.id.localeCompare(a.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveProjectToFirestore(params: {
  projectId?: string;
  title: string;
  description: string;
  requiredSkills: RequiredSkill[];
  createdByUid: string;
  createdByName: string;
  status?: 'draft' | 'active' | 'staffed';
}): Promise<string> {
  const id = params.projectId || `proj_${Date.now()}`;
  const path = `projects/${id}`;
  try {
    const ref = doc(requireDb(), 'projects', id);
    if (params.projectId) {
      await updateDoc(ref, {
        title: params.title.trim().slice(0, 160),
        description: params.description.trim().slice(0, 4000),
        requiredSkills: params.requiredSkills.slice(0, 20),
        status: params.status || 'active',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        orgId: 'nimbus-retail',
        title: params.title.trim().slice(0, 160),
        description: params.description.trim().slice(0, 4000),
        createdByUid: params.createdByUid,
        createdByName: (params.createdByName || 'Project Lead').slice(0, 120),
        requiredSkills: params.requiredSkills.slice(0, 20),
        status: params.status || 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchProjectAssignments(projectId: string): Promise<ProjectAssignment[]> {
  const path = `projects/${projectId}/assignments`;
  try {
    const q = query(
      collection(requireDb(), 'projects', projectId, 'assignments'),
      where('projectId', '==', projectId),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProjectAssignment, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAssignmentDecision(params: {
  projectId: string;
  employeeId: string;
  employeeName: string;
  employeeTitle: string;
  decision: AssignmentDecision;
  isHiddenTalent: boolean;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  note: string;
  decidedByUid: string;
  decidedByName: string;
}): Promise<void> {
  const path = `projects/${params.projectId}/assignments/${params.employeeId}`;
  try {
    const ref = doc(requireDb(), 'projects', params.projectId, 'assignments', params.employeeId);
    const existing = await getDoc(ref);
    const payload = {
      projectId: params.projectId,
      employeeId: params.employeeId,
      employeeName: params.employeeName.slice(0, 120),
      employeeTitle: params.employeeTitle.slice(0, 120),
      decision: params.decision,
      isHiddenTalent: params.isHiddenTalent,
      matchScore: Math.round(params.matchScore * 10) / 10,
      matchedSkills: params.matchedSkills.slice(0, 20),
      missingSkills: params.missingSkills.slice(0, 20),
      note: params.note.trim().slice(0, 500),
      decidedByUid: params.decidedByUid,
      decidedByName: (params.decidedByName || 'Project Lead').slice(0, 120),
      updatedAt: serverTimestamp(),
    };

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCorrections(role: UserRole, uid: string): Promise<ProfileCorrection[]> {
  const path = 'corrections';
  try {
    const database = requireDb();
    const q =
      role === 'Lead'
        ? query(collection(database, 'corrections'), where('orgId', '==', 'nimbus-retail'), limit(50))
        : query(collection(database, 'corrections'), where('submittedByUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProfileCorrection, 'id'>),
      }))
      .sort((a, b) => b.id.localeCompare(a.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitEmployeeSelfCorrection(params: {
  employee: EmployeeProfile;
  submittedByUid: string;
  correctionType: CorrectionType;
  skillName: string;
  canonicalName: string;
  proposedLevel: number;
  evidenceText: string;
  reason: string;
  updatedAvailabilityStatus?: 'Available' | 'Partial' | 'Unavailable';
  updatedAvailabilityPct?: number;
  updatedExtractedSkills: ExtractedSkill[];
  updatedProjectText: string;
}): Promise<string> {
  const correctionId = `corr_${Date.now()}`;
  const path = `corrections/${correctionId}`;
  try {
    const database = requireDb();
    const batch = writeBatch(database);
    batch.set(doc(database, 'corrections', correctionId), {
      orgId: 'nimbus-retail',
      employeeId: params.employee.id,
      employeeName: params.employee.fullName.slice(0, 120),
      submittedByUid: params.submittedByUid,
      correctionType: params.correctionType,
      skillName: params.skillName.trim().slice(0, 100),
      canonicalName: params.canonicalName.trim().slice(0, 100),
      proposedLevel: Math.max(1, Math.min(5, Math.round(params.proposedLevel))),
      evidenceText: params.evidenceText.trim().slice(0, 1500),
      reason: params.reason.trim().slice(0, 500),
      status: 'applied',
      reviewedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(database, 'employees', params.employee.id), {
      extractedSkills: params.updatedExtractedSkills.slice(0, 20),
      skillsExtractedAt: new Date().toISOString(),
      projectText: params.updatedProjectText.slice(0, 2500),
      availabilityStatus: params.updatedAvailabilityStatus || params.employee.availabilityStatus,
      availabilityPct:
        typeof params.updatedAvailabilityPct === 'number'
          ? params.updatedAvailabilityPct
          : params.employee.availabilityPct,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return correctionId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
