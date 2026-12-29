import {
  runTransaction, arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, parseFriendlyError } from './firebase';
import { formatRelativeTime, generateInviteToken, generateSafeId } from './readiness';
import type {
  AnalysisStatus,
  AudioSummaryRecord,
  BriefChecklistItem,
  BriefProvenance,
  BriefSection,
  BriefVersionRecord,
  ClarificationPriority,
  ClarificationQuestion,
  DecisionRecord,
  IntentScenario,
  InvitationRecord,
  NotificationRecord,
  NotificationType,
  ProjectMemberRecord,
  ProjectRecord,
  ProjectStatus,
  ProjectType,
  RequirementCategory,
  RequirementClassification,
  RequirementItem,
  SpeakerSegment,
  StakeholderResponseRecord,
  UserRole,
  VoiceLanguage,
  VoiceMessageRecord,
  VoicePreferences,
  VoiceSessionMode,
  VoiceSessionRecord,
  VoiceTranscriptRecord,
} from '../types';

const VALID_CLASSIFICATIONS: RequirementClassification[] = [
  'confirmed',
  'unclear',
  'missing',
  'excluded',
];
const VALID_CATEGORIES: RequirementCategory[] = [
  'Deliverables',
  'Features',
  'Design',
  'Deadline',
  'Content',
  'Responsibilities',
  'Constraints',
  'Acceptance Criteria',
];
const VALID_PRIORITIES: ClarificationPriority[] = ['high', 'medium', 'low'];
const VALID_PROVENANCE: BriefProvenance[] = ['confirmed', 'approved', 'user', 'tbc'];
const VALID_PROJECT_TYPES: ProjectType[] = [
  'Website Development',
  'Mobile Application',
  'E-commerce Platform',
  'UI/UX Design',
  'Appointment Booking',
  'Custom Dashboard',
];

function safeClassification(val: unknown): RequirementClassification {
  return VALID_CLASSIFICATIONS.includes(val as RequirementClassification)
    ? (val as RequirementClassification)
    : 'unclear';
}

function safeCategory(val: unknown): RequirementCategory {
  return VALID_CATEGORIES.includes(val as RequirementCategory)
    ? (val as RequirementCategory)
    : 'Features';
}

function safePriority(val: unknown): ClarificationPriority {
  return VALID_PRIORITIES.includes(val as ClarificationPriority)
    ? (val as ClarificationPriority)
    : 'medium';
}

function safeProvenance(val: unknown): BriefProvenance {
  return VALID_PROVENANCE.includes(val as BriefProvenance)
    ? (val as BriefProvenance)
    : 'tbc';
}

function safeProjectType(val: unknown): ProjectType {
  return VALID_PROJECT_TYPES.includes(val as ProjectType)
    ? (val as ProjectType)
    : 'Website Development';
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function toMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number') return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

// ─── Profiles ────────────────────────────────────────────────────────────────

export interface StoredProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  avatarDataUrl: string;
  themePreference: 'light' | 'dark';
  conflictAlerts: boolean;
  clarificationResponses: boolean;
  onboardingCompleted: boolean;
}

export async function getUserProfile(uid: string): Promise<StoredProfile | null> {
  const path = `profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      name: String(d.name || ''),
      email: String(d.email || ''),
      role: (d.role || 'Freelancer') as UserRole,
      avatarDataUrl: typeof d.avatarDataUrl === 'string' ? d.avatarDataUrl : '',
      themePreference: d.themePreference === 'dark' ? 'dark' : 'light',
      conflictAlerts: Boolean(d.conflictAlerts ?? true),
      clarificationResponses: Boolean(d.clarificationResponses ?? true),
      onboardingCompleted: Boolean(d.onboardingCompleted ?? false),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createOrEnsureProfile(input: {
  uid: string;
  name: string;
  email: string;
  role?: UserRole;
  themePreference?: 'light' | 'dark';
}): Promise<StoredProfile> {
  const existing = await getUserProfile(input.uid);
  if (existing) return existing;

  const profile: StoredProfile = {
    uid: input.uid,
    name: clampStr(input.name, 120, 'BriefReady User'),
    email: clampStr(input.email, 200, 'user@example.com'),
    role: input.role || 'Freelancer',
    avatarDataUrl: '',
    themePreference: input.themePreference || 'light',
    conflictAlerts: true,
    clarificationResponses: true,
    onboardingCompleted: false,
  };

  const path = `profiles/${input.uid}`;
  try {
    const ref = doc(db, 'profiles', input.uid);
    const created = await runTransaction(db, async tx => {
      if ((await tx.get(ref)).exists()) return false;
      tx.set(ref, {...profile, createdAt:serverTimestamp(), updatedAt:serverTimestamp()});
      return true;
    });
    if (created) return profile;
    const loaded = await getUserProfile(input.uid);
    if (!loaded) throw Error('Profile unavailable. Retry.');
    return loaded;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfileDoc(
  uid: string,
  patch: Partial<Omit<StoredProfile, 'uid'>>
): Promise<void> {
  const path = `profiles/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) clean.name = clampStr(patch.name, 120, 'BriefReady User');
  if (patch.email !== undefined) clean.email = clampStr(patch.email, 200);
  if (patch.role !== undefined) clean.role = patch.role;
  if (patch.avatarDataUrl !== undefined) clean.avatarDataUrl = clampStr(patch.avatarDataUrl, 120000);
  if (patch.themePreference !== undefined) clean.themePreference = patch.themePreference;
  if (patch.conflictAlerts !== undefined) clean.conflictAlerts = Boolean(patch.conflictAlerts);
  if (patch.clarificationResponses !== undefined) {
    clean.clarificationResponses = Boolean(patch.clarificationResponses);
  }
  if (patch.onboardingCompleted !== undefined) {
    clean.onboardingCompleted = Boolean(patch.onboardingCompleted);
  }

  try {
    await updateDoc(doc(db, 'profiles', uid), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ─── Notifications ───────────────────────────────────────────────────────────

export async function fetchNotifications(uid: string): Promise<NotificationRecord[]> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId),
        projectId: String(data.projectId || ''),
        type: data.type as NotificationType,
        title: String(data.title || ''),
        message: String(data.message || ''),
        targetRoute: String(data.targetRoute || 'dashboard'),
        read: Boolean(data.read),
        createdAt: toMs(data.createdAt),
      };
    });
  } catch (err) {
    // Handle missing composite index gracefully with unordered fetch + client sort
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('index')) {
      try {
        const q = query(collection(db, path), where('userId', '==', uid), limit(50));
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              userId: String(data.userId),
              projectId: String(data.projectId || ''),
              type: data.type as NotificationType,
              title: String(data.title || ''),
              message: String(data.message || ''),
              targetRoute: String(data.targetRoute || 'dashboard'),
              read: Boolean(data.read),
              createdAt: toMs(data.createdAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createNotification(input: {
  userId: string;
  projectId: string;
  type: NotificationType;
  title: string;
  message: string;
  targetRoute: string;
}): Promise<NotificationRecord> {
  const id = generateSafeId('ntf');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: input.userId,
      projectId: clampStr(input.projectId, 128),
      type: input.type,
      title: clampStr(input.title, 160),
      message: clampStr(input.message, 600),
      targetRoute: clampStr(input.targetRoute, 64),
      read: false,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      userId: input.userId,
      projectId: input.projectId,
      type: input.type,
      title: input.title,
      message: input.message,
      targetRoute: input.targetRoute,
      read: false,
      createdAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function markAllNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    ids.slice(0, 400).forEach((id) => {
      batch.update(doc(db, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

// ─── Projects & Hydration ────────────────────────────────────────────────────

export async function fetchUserProjects(uid: string): Promise<ProjectRecord[]> {
  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('memberUids', 'array-contains', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const projects = await Promise.all(
      snap.docs.map((docSnap) => hydrateProject(docSnap.id, docSnap.data(), uid))
    );
    return projects.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function hydrateProject(
  projectId: string,
  data: Record<string, unknown>,
  viewerUid: string
): Promise<ProjectRecord> {
  const [membersSnap, reqSnap, clarSnap, scenSnap, decSnap, briefSnap, delivSnap] =
    await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'members'), limit(25))),
      getDocs(query(collection(db, 'projects', projectId, 'requirements'))),
      getDocs(query(collection(db, 'projects', projectId, 'clarifications'), limit(100))),
      getDocs(query(collection(db, 'projects', projectId, 'scenarios'), limit(30))),
      getDocs(query(collection(db, 'projects', projectId, 'decisions'), limit(30))),
      getDoc(doc(db, 'projects', projectId, 'briefs', 'current')),
      getDocs(query(collection(db, 'projects', projectId, 'deliverables'), limit(100))),
    ]);

  const members: ProjectMemberRecord[] = membersSnap.docs.map((d) => {
    const m = d.data();
    return {
      uid: String(m.uid || d.id),
      projectId,
      role: (m.role || 'collaborator') as ProjectMemberRecord['role'],
      displayName: String(m.displayName || 'Member'),
      inviteToken: String(m.inviteToken || ''),
      joinedAt: toMs(m.joinedAt),
    };
  });

  const requirements: RequirementItem[] = reqSnap.docs
    .map((d) => {
      const r = d.data();
      return {
        id: d.id,
        projectId,
        ownerId: String(r.ownerId || ''),
        title: String(r.title || ''),
        classification: r.classification as RequirementItem['classification'],
        category: r.category as RequirementItem['category'],
        quote: String(r.quote || ''),
        evidenceContext: String(r.evidenceContext || ''),
        explanation: String(r.explanation || ''),
        needsReview: Boolean(r.needsReview),
        sortOrder: Number(r.sortOrder ?? 0),
        ...(typeof r.sourceStart === 'number' ? { sourceStart: r.sourceStart } : {}),
        ...(typeof r.sourceEnd === 'number' ? { sourceEnd: r.sourceEnd } : {}),
        ...(r.origin === 'ai' || r.origin === 'user' || r.origin === 'clarification' || r.origin === 'scope-change'
          ? { origin: r.origin }
          : {}),
        ...(typeof r.domainCategory === 'string' && r.domainCategory
          ? { domainCategory: r.domainCategory }
          : {}),
      };
    })
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const clarifications: ClarificationQuestion[] = clarSnap.docs
    .map((d) => {
      const q = d.data();
      return {
        id: d.id,
        projectId,
        ownerId: String(q.ownerId || ''),
        relatedReqId: String(q.relatedReqId || ''),
        relatedReq: String(q.relatedReq || 'General Scope'),
        priority: (q.priority || 'medium') as ClarificationQuestion['priority'],
        question: String(q.question || ''),
        reason: String(q.reason || ''),
        answer: String(q.answer || ''),
        answered: Boolean(q.answered),
        answeredByUid: String(q.answeredByUid || ''),
        selected: Boolean(q.selected),
        sortOrder: Number(q.sortOrder ?? 0),
      };
    })
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const decisionsByScenario = new Map<string, DecisionRecord>();
  decSnap.docs.forEach((d) => {
    const dec = d.data();
    decisionsByScenario.set(String(dec.scenarioId), {
      id: d.id,
      projectId,
      ownerId: String(dec.ownerId || ''),
      scenarioId: String(dec.scenarioId || ''),
      proposedDecision: String(dec.proposedDecision || ''),
      givenText: String(dec.givenText || ''),
      whenText: String(dec.whenText || ''),
      thenText: String(dec.thenText || ''),
      version: Number(dec.version || 1),
      status: dec.status === 'approved' ? 'approved' : 'pending',
      clientApprovedBy: String(dec.clientApprovedBy || ''),
      devApprovedBy: String(dec.devApprovedBy || ''),
      clientApprovedVersion: Number(dec.clientApprovedVersion || 0),
      devApprovedVersion: Number(dec.devApprovedVersion || 0),
      updatedAt: toMs(dec.updatedAt),
    });
  });

  // Blind response hydration: only fetch responses permitted by rules
  const scenarios: IntentScenario[] = await Promise.all(
    scenSnap.docs.map(async (d) => {
      const s = d.data();
      const clientSubmitted = Boolean(s.clientSubmitted);
      const devSubmitted = Boolean(s.devSubmitted);
      const revealed = Boolean(s.revealed && clientSubmitted && devSubmitted);
      let clientAnswer: string | null = null;
      let devAnswer: string | null = null;
      let clientResponseUid: string | null = null;
      let devResponseUid: string | null = null;

      if (clientSubmitted && devSubmitted) {
        try {
          const respSnap = await getDocs(
            query(collection(db, 'projects', projectId, 'scenarios', d.id, 'responses'), limit(2))
          );
          respSnap.docs.forEach((rd) => {
            const r = rd.data();
            if (r.role === 'client') {
              clientAnswer = String(r.optionId || '');
              clientResponseUid = String(r.authorUid || '');
            } else if (r.role === 'developer') {
              devAnswer = String(r.optionId || '');
              devResponseUid = String(r.authorUid || '');
            }
          });
        } catch {
          // Sealed or unauthorized
        }
      } else {
        // Attempt reading only own response matching viewer role
        const myMember = members.find((m) => m.uid === viewerUid);
        const myRoles: Array<'client' | 'developer'> =
          myMember?.role === 'client'
            ? ['client']
            : myMember?.role === 'developer' || myMember?.role === 'owner'
              ? ['developer']
              : [];
        for (const role of myRoles) {
          if (!(role === 'client' ? clientSubmitted : devSubmitted)) continue;
          try {
            const ownResp = await getDoc(
              doc(db, 'projects', projectId, 'scenarios', d.id, 'responses', role)
            );
            if (ownResp.exists() && ownResp.data().authorUid === viewerUid) {
              if (role === 'client') {
                clientAnswer = String(ownResp.data().optionId || '');
                clientResponseUid = viewerUid;
              } else {
                devAnswer = String(ownResp.data().optionId || '');
                devResponseUid = viewerUid;
              }
            }
          } catch {
            // Expected when response belongs to the other party before reveal
          }
        }
      }

      const decision = decisionsByScenario.get(d.id) || null;
      const bothApproved = Boolean(
        decision &&
          decision.status === 'approved' &&
          decision.clientApprovedBy &&
          decision.devApprovedBy &&
          decision.clientApprovedVersion === decision.version &&
          decision.devApprovedVersion === decision.version
      );
      const matching = Boolean(revealed && clientAnswer && devAnswer && clientAnswer === devAnswer);

      return {
        id: d.id,
        projectId,
        ownerId: String(s.ownerId || ''),
        category: String(s.category || 'Alignment'),
        quote: String(s.quote || ''),
        question: String(s.question || ''),
        options: Array.isArray(s.options) ? s.options : [],
        scopeImplications: String(s.scopeImplications || ''),
        clientSubmitted,
        devSubmitted,
        revealed,
        sortOrder: Number(s.sortOrder ?? 0),
        clientAnswer,
        devAnswer,
        clientResponseUid,
        devResponseUid,
        decision,
        resolved: bothApproved || matching,
        proposedDecision: decision?.proposedDecision || '',
        givenWhenThen: decision
          ? { given: decision.givenText, when: decision.whenText, then: decision.thenText }
          : undefined,
        clientApproved: Boolean(
          decision && decision.clientApprovedBy && decision.clientApprovedVersion === decision.version
        ),
        devApproved: Boolean(
          decision && decision.devApprovedBy && decision.devApprovedVersion === decision.version
        ),
      };
    })
  );
  scenarios.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const deliverables: BriefChecklistItem[] = delivSnap.docs
    .map((d) => {
      const item = d.data();
      return {
        id: d.id,
        sectionId: String(item.sectionId || ''),
        text: String(item.text || ''),
        checked: Boolean(item.checked),
        sortOrder: Number(item.sortOrder ?? 0),
      };
    })
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const rawSections: BriefSection[] = briefSnap.exists()
    ? ((briefSnap.data().sections as BriefSection[]) || []).map((sec) => ({
        ...sec,
        checklist: deliverables.filter((item) => item.sectionId === sec.id),
      }))
    : [];

  const updatedAt = toMs(data.updatedAt);

  return {
    id: projectId,
    ownerId: String(data.ownerId || ''),
    name: String(data.name || 'Untitled Project'),
    type: (data.type || 'Website Development') as ProjectType,
    senderName: String(data.senderName || 'Client Stakeholder'),
    clientEmail: String(data.clientEmail || ''),
    clientMessage: String(data.clientMessage || ''),
    status: (data.status || 'In Review') as ProjectStatus,
    analysisStatus: (data.analysisStatus as AnalysisStatus) || 'completed',
    lastErrorCode: typeof data.lastErrorCode === 'string' ? data.lastErrorCode : '',
    memberUids: Array.isArray(data.memberUids) ? (data.memberUids as string[]) : [],
    createdAt: toMs(data.createdAt),
    updatedAt,
    updatedLabel: formatRelativeTime(updatedAt),
    members,
    requirements,
    clarifications,
    scenarios,
    briefSections: rawSections,
    briefVersion: briefSnap.exists() ? Number(briefSnap.data().version || 1) : 1,
    briefUpdatedAt: briefSnap.exists() ? toMs(briefSnap.data().updatedAt) : updatedAt,
    deliverables,
    currentVersion: Number(data.currentVersion || 1),
    isDemo: Boolean(data.isDemo),
  };
}

export async function createDraftProject(
  ownerUid: string,
  ownerName: string,
  input: {
    name: string;
    type: ProjectType;
    senderName?: string;
    clientEmail?: string;
    clientMessage: string;
    analysisStatus?: AnalysisStatus;
    isDemo?: boolean;
  }
): Promise<string> {
  const projectId = generateSafeId('proj');
  const batch = writeBatch(db);

  batch.set(doc(db, 'projects', projectId), {
    id: projectId,
    ownerId: ownerUid,
    name: clampStr(input.name, 180, 'Untitled Project Draft'),
    type: safeProjectType(input.type),
    senderName: clampStr(input.senderName || 'Client Stakeholder', 160, 'Client Stakeholder'),
    clientEmail: clampStr(input.clientEmail || '', 200),
    clientMessage: clampStr(input.clientMessage, 10000, 'Project brief request.'),
    status: 'In Review',
    analysisStatus: input.analysisStatus || 'analyzing',
    lastErrorCode: '',
    memberUids: [ownerUid],
    currentVersion: 1,
    isDemo: Boolean(input.isDemo),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'projects', projectId, 'members', ownerUid), {
    uid: ownerUid,
    projectId,
    role: 'owner',
    displayName: clampStr(ownerName, 120, 'Project Owner'),
    inviteToken: '',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return projectId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function updateProjectAnalysisState(
  projectId: string,
  patch: Partial<{
    name: string;
    type: ProjectType;
    senderName: string;
    clientMessage: string;
    status: ProjectStatus;
    analysisStatus: AnalysisStatus;
    lastErrorCode: string;
  }>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) clean.name = clampStr(patch.name, 180, 'Untitled Project');
  if (patch.type !== undefined) clean.type = safeProjectType(patch.type);
  if (patch.senderName !== undefined) clean.senderName = clampStr(patch.senderName, 160, 'Client Stakeholder');
  if (patch.clientMessage !== undefined) clean.clientMessage = clampStr(patch.clientMessage, 10000, 'Project brief request.');
  if (patch.status !== undefined) clean.status = patch.status;
  if (patch.analysisStatus !== undefined) clean.analysisStatus = patch.analysisStatus;
  if (patch.lastErrorCode !== undefined) clean.lastErrorCode = clampStr(patch.lastErrorCode, 64);
  try {
    await updateDoc(doc(db, 'projects', projectId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function saveProjectAnalysisResults(
  projectId: string,
  ownerUid: string,
  draft: {
    name: string;
    type: ProjectType;
    senderName: string;
    clientMessage: string;
    status: ProjectStatus;
    requirements: RequirementItem[];
    clarifications: ClarificationQuestion[];
    scenarios: IntentScenario[];
    briefSections: BriefSection[];
  }
): Promise<void> {
  // Read existing subcollection doc IDs so retries preserve immutable fields (createdAt/ownerId)
  // and clean up any stale higher-index docs if a re-analysis produced fewer items.
  let existingReqIds = new Set<string>();
  let existingClarIds = new Set<string>();
  let existingScenIds = new Set<string>();
  let existingDelivIds = new Set<string>();
  let existingBriefVersion = 0;
  let briefExists = false;

  try {
    const [reqSnap, clarSnap, scenSnap, delivSnap, briefSnap] = await Promise.all([
      getDocs(query(collection(db, 'projects', projectId, 'requirements'))),
      getDocs(query(collection(db, 'projects', projectId, 'clarifications'), limit(100))),
      getDocs(query(collection(db, 'projects', projectId, 'scenarios'), limit(30))),
      getDocs(query(collection(db, 'projects', projectId, 'deliverables'), limit(100))),
      getDoc(doc(db, 'projects', projectId, 'briefs', 'current')),
    ]);
    existingReqIds = new Set(reqSnap.docs.map((d) => d.id));
    existingClarIds = new Set(clarSnap.docs.map((d) => d.id));
    existingScenIds = new Set(scenSnap.docs.map((d) => d.id));
    existingDelivIds = new Set(delivSnap.docs.map((d) => d.id));
    briefExists = briefSnap.exists();
    if (briefSnap.exists()) {
      existingBriefVersion = Number(briefSnap.data()?.version || 1);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}`);
  }

  const batch = writeBatch(db);

  batch.update(doc(db, 'projects', projectId), {
    name: clampStr(draft.name, 180, 'Untitled Project Brief'),
    type: safeProjectType(draft.type),
    senderName: clampStr(draft.senderName, 160, 'Client Stakeholder'),
    clientMessage: clampStr(draft.clientMessage, 10000, 'Project brief request.'),
    status: draft.status,
    analysisStatus: 'completed',
    lastErrorCode: '',
    updatedAt: serverTimestamp(),
  });

  const targetReqIds = new Set<string>();
  if (draft.requirements.length > 120) throw Error('Maximum 120 requirements per project. Nothing saved.');
  draft.requirements.forEach((r, idx) => {
    const reqId = `req-${idx}`;
    targetReqIds.add(reqId);
    const classification = safeClassification(r.classification);
    const ref = doc(db, 'projects', projectId, 'requirements', reqId);
    const mutable: Record<string, unknown> = {
      title: clampStr(r.title, 240, `Requirement ${idx + 1}`),
      classification,
      category: safeCategory(r.category),
      quote: classification === 'missing' ? '' : clampStr(r.quote, 2000),
      evidenceContext: clampStr(r.evidenceContext, 600),
      explanation: clampStr(r.explanation, 1500),
      needsReview: Boolean(r.needsReview),
      sortOrder: idx,
      updatedAt: serverTimestamp(),
    };
    if (classification !== 'missing' && typeof r.sourceStart === 'number' && Number.isFinite(r.sourceStart) && r.sourceStart >= 0) {
      mutable.sourceStart = Math.round(r.sourceStart);
    }
    if (classification !== 'missing' && typeof r.sourceEnd === 'number' && Number.isFinite(r.sourceEnd) && r.sourceEnd >= 0) {
      mutable.sourceEnd = Math.round(r.sourceEnd);
    }
    if (r.origin === 'ai' || r.origin === 'user' || r.origin === 'clarification' || r.origin === 'scope-change') {
      mutable.origin = r.origin;
    }
    if (typeof r.domainCategory === 'string' && r.domainCategory.trim()) {
      mutable.domainCategory = clampStr(r.domainCategory, 80);
    }
    if (existingReqIds.has(reqId)) {
      batch.update(ref, mutable);
    } else {
      batch.set(ref, {
        id: reqId,
        projectId,
        ownerId: ownerUid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  });
  existingReqIds.forEach((id) => {
    if (!targetReqIds.has(id)) {
      batch.delete(doc(db, 'projects', projectId, 'requirements', id));
    }
  });

  const targetClarIds = new Set<string>();
  draft.clarifications.slice(0, 60).forEach((q, idx) => {
    const qId = `q-${idx}`;
    targetClarIds.add(qId);
    const ref = doc(db, 'projects', projectId, 'clarifications', qId);
    const mutable = {
      relatedReqId: clampStr(q.relatedReqId || '', 128),
      relatedReq: clampStr(q.relatedReq, 240, 'General Scope'),
      priority: safePriority(q.priority),
      question: clampStr(q.question, 1200, 'Clarification needed'),
      reason: clampStr(q.reason, 1000),
      answer: clampStr(q.answer, 3000),
      answered: Boolean(q.answered),
      answeredByUid: q.answered ? ownerUid : '',
      selected: false,
      sortOrder: idx,
      updatedAt: serverTimestamp(),
    };
    if (existingClarIds.has(qId)) {
      batch.update(ref, mutable);
    } else {
      batch.set(ref, {
        id: qId,
        projectId,
        ownerId: ownerUid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  });
  existingClarIds.forEach((id) => {
    if (!targetClarIds.has(id)) {
      batch.delete(doc(db, 'projects', projectId, 'clarifications', id));
    }
  });

  const targetScenIds = new Set<string>();
  draft.scenarios.slice(0, 15).forEach((s, idx) => {
    const scenId = `sc-${idx}`;
    targetScenIds.add(scenId);
    const safeOptions = (s.options || []).slice(0, 6).map((o, oIdx) => ({
      id: clampStr(o.id, 64, `opt_${oIdx + 1}`),
      label: clampStr(o.label, 240, 'Option'),
      previewTitle: clampStr(o.previewTitle, 160),
      previewBadge: clampStr(o.previewBadge, 80),
      previewDesc: clampStr(o.previewDesc, 400),
    }));
    const ref = doc(db, 'projects', projectId, 'scenarios', scenId);
    const mutable = {
      category: clampStr(s.category, 120, 'Alignment'),
      quote: clampStr(s.quote, 2000),
      question: clampStr(s.question, 1000, 'Confirm expected behavior'),
      options: safeOptions,
      scopeImplications: clampStr(s.scopeImplications, 1500),
      clientSubmitted: false,
      devSubmitted: false,
      revealed: false,
      sortOrder: idx,
      updatedAt: serverTimestamp(),
    };
    if (existingScenIds.has(scenId)) {
      batch.update(ref, mutable);
    } else {
      batch.set(ref, {
        id: scenId,
        projectId,
        ownerId: ownerUid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
  });
  existingScenIds.forEach((id) => {
    if (!targetScenIds.has(id)) {
      batch.delete(doc(db, 'projects', projectId, 'scenarios', id));
    }
  });

  const cleanSections = draft.briefSections.slice(0, 30).map((sec, idx) => ({
    id: clampStr(sec.id || `sec-${idx + 1}`, 64),
    title: clampStr(sec.title, 160, `Section ${idx + 1}`),
    provenance: safeProvenance(sec.provenance),
    evidence: clampStr(sec.evidence, 600),
    body: clampStr(sec.body, 4000),
    isChecklist: Boolean(sec.isChecklist || (sec.checklist && sec.checklist.length > 0)),
  }));

  const briefRef = doc(db, 'projects', projectId, 'briefs', 'current');
  if (briefExists) {
    batch.update(briefRef, {
      title: clampStr(draft.name, 180, 'Untitled Project Brief'),
      sections: cleanSections,
      version: Math.max(1, existingBriefVersion),
      updatedByUid: ownerUid,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(briefRef, {
      id: 'current',
      projectId,
      ownerId: ownerUid,
      title: clampStr(draft.name, 180, 'Untitled Project Brief'),
      sections: cleanSections,
      version: 1,
      updatedByUid: ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const targetDelivIds = new Set<string>();
  let delivOrder = 0;
  draft.briefSections.slice(0, 30).forEach((sec, sIdx) => {
    const secId = clampStr(sec.id || `sec-${sIdx + 1}`, 64);
    (sec.checklist || []).slice(0, 30).forEach((item) => {
      const delivId = `deliv-${delivOrder}`;
      targetDelivIds.add(delivId);
      const ref = doc(db, 'projects', projectId, 'deliverables', delivId);
      const mutable = {
        sectionId: secId,
        text: clampStr(item.text, 400, 'Deliverable item'),
        checked: Boolean(item.checked),
        sortOrder: delivOrder,
        updatedAt: serverTimestamp(),
      };
      if (existingDelivIds.has(delivId)) {
        batch.update(ref, mutable);
      } else {
        batch.set(ref, {
          id: delivId,
          projectId,
          ownerId: ownerUid,
          ...mutable,
          createdAt: serverTimestamp(),
        });
      }
      delivOrder += 1;
    });
  });
  existingDelivIds.forEach((id) => {
    if (!targetDelivIds.has(id)) {
      batch.delete(doc(db, 'projects', projectId, 'deliverables', id));
    }
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function createFullProject(
  ownerUid: string,
  ownerName: string,
  draft: {
    name: string;
    type: ProjectType;
    senderName: string;
    clientEmail?: string;
    clientMessage: string;
    status: ProjectStatus;
    requirements: RequirementItem[];
    clarifications: ClarificationQuestion[];
    scenarios: IntentScenario[];
    briefSections: BriefSection[];
    isDemo?: boolean;
  }
): Promise<string> {
  const projectId = generateSafeId('proj');
  const batch = writeBatch(db);

  batch.set(doc(db, 'projects', projectId), {
    id: projectId,
    ownerId: ownerUid,
    name: clampStr(draft.name, 180, 'Untitled Project Brief'),
    type: safeProjectType(draft.type),
    senderName: clampStr(draft.senderName, 160, 'Client Stakeholder'),
    clientEmail: clampStr(draft.clientEmail || '', 200),
    clientMessage: clampStr(draft.clientMessage, 10000, 'Project brief request.'),
    status: draft.status,
    analysisStatus: 'completed',
    lastErrorCode: '',
    memberUids: [ownerUid],
    currentVersion: 1,
    isDemo: Boolean(draft.isDemo),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'projects', projectId, 'members', ownerUid), {
    uid: ownerUid,
    projectId,
    role: 'owner',
    displayName: clampStr(ownerName, 120, 'Project Owner'),
    inviteToken: '',
    joinedAt: serverTimestamp(),
  });

  if (draft.requirements.length > 120) throw Error('Maximum 120 requirements per project. Nothing saved.');
  draft.requirements.forEach((r, idx) => {
    const reqId = `req-${idx}`;
    const classification = safeClassification(r.classification);
    const payload: Record<string, unknown> = {
      id: reqId,
      projectId,
      ownerId: ownerUid,
      title: clampStr(r.title, 240, `Requirement ${idx + 1}`),
      classification,
      category: safeCategory(r.category),
      quote: classification === 'missing' ? '' : clampStr(r.quote, 2000),
      evidenceContext: clampStr(r.evidenceContext, 600),
      explanation: clampStr(r.explanation, 1500),
      needsReview: Boolean(r.needsReview),
      sortOrder: idx,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (classification !== 'missing' && typeof r.sourceStart === 'number' && Number.isFinite(r.sourceStart) && r.sourceStart >= 0) {
      payload.sourceStart = Math.round(r.sourceStart);
    }
    if (classification !== 'missing' && typeof r.sourceEnd === 'number' && Number.isFinite(r.sourceEnd) && r.sourceEnd >= 0) {
      payload.sourceEnd = Math.round(r.sourceEnd);
    }
    if (r.origin === 'ai' || r.origin === 'user' || r.origin === 'clarification' || r.origin === 'scope-change') {
      payload.origin = r.origin;
    }
    if (typeof r.domainCategory === 'string' && r.domainCategory.trim()) {
      payload.domainCategory = clampStr(r.domainCategory, 80);
    }
    batch.set(doc(db, 'projects', projectId, 'requirements', reqId), payload);
  });

  draft.clarifications.slice(0, 60).forEach((q, idx) => {
    const qId = `q-${idx}`;
    batch.set(doc(db, 'projects', projectId, 'clarifications', qId), {
      id: qId,
      projectId,
      ownerId: ownerUid,
      relatedReqId: clampStr(q.relatedReqId || '', 128),
      relatedReq: clampStr(q.relatedReq, 240, 'General Scope'),
      priority: safePriority(q.priority),
      question: clampStr(q.question, 1200, 'Clarification needed'),
      reason: clampStr(q.reason, 1000),
      answer: clampStr(q.answer, 3000),
      answered: Boolean(q.answered),
      answeredByUid: q.answered ? ownerUid : '',
      selected: false,
      sortOrder: idx,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  draft.scenarios.slice(0, 15).forEach((s, idx) => {
    const scenId = `sc-${idx}`;
    const safeOptions = (s.options || []).slice(0, 6).map((o, oIdx) => ({
      id: clampStr(o.id, 64, `opt_${oIdx + 1}`),
      label: clampStr(o.label, 240, 'Option'),
      previewTitle: clampStr(o.previewTitle, 160),
      previewBadge: clampStr(o.previewBadge, 80),
      previewDesc: clampStr(o.previewDesc, 400),
    }));
    batch.set(doc(db, 'projects', projectId, 'scenarios', scenId), {
      id: scenId,
      projectId,
      ownerId: ownerUid,
      category: clampStr(s.category, 120, 'Alignment'),
      quote: clampStr(s.quote, 2000),
      question: clampStr(s.question, 1000, 'Confirm expected behavior'),
      options: safeOptions,
      scopeImplications: clampStr(s.scopeImplications, 1500),
      clientSubmitted: false,
      devSubmitted: false,
      revealed: false,
      sortOrder: idx,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const cleanSections = draft.briefSections.slice(0, 30).map((sec, idx) => ({
    id: clampStr(sec.id || `sec-${idx + 1}`, 64),
    title: clampStr(sec.title, 160, `Section ${idx + 1}`),
    provenance: safeProvenance(sec.provenance),
    evidence: clampStr(sec.evidence, 600),
    body: clampStr(sec.body, 4000),
    isChecklist: Boolean(sec.isChecklist || (sec.checklist && sec.checklist.length > 0)),
  }));

  batch.set(doc(db, 'projects', projectId, 'briefs', 'current'), {
    id: 'current',
    projectId,
    ownerId: ownerUid,
    title: clampStr(draft.name, 180, 'Untitled Project Brief'),
    sections: cleanSections,
    version: 1,
    updatedByUid: ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  let delivOrder = 0;
  draft.briefSections.slice(0, 30).forEach((sec, sIdx) => {
    const secId = clampStr(sec.id || `sec-${sIdx + 1}`, 64);
    (sec.checklist || []).slice(0, 30).forEach((item) => {
      const delivId = `deliv-${delivOrder}`;
      batch.set(doc(db, 'projects', projectId, 'deliverables', delivId), {
        id: delivId,
        projectId,
        ownerId: ownerUid,
        sectionId: secId,
        text: clampStr(item.text, 400, 'Deliverable item'),
        checked: Boolean(item.checked),
        sortOrder: delivOrder++,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  });

  try {
    await batch.commit();
    return projectId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}`);
  }
}

export async function updateProjectFields(
  projectId: string,
  patch: Partial<{ name: string; status: ProjectStatus; type: ProjectType; senderName: string }>
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) clean.name = clampStr(patch.name, 180, 'Untitled Project');
  if (patch.status !== undefined) clean.status = patch.status;
  if (patch.type !== undefined) clean.type = safeProjectType(patch.type);
  if (patch.senderName !== undefined) clean.senderName = clampStr(patch.senderName, 160);
  try {
    await updateDoc(doc(db, 'projects', projectId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProjectTree(projectId: string): Promise<void> {
  const project = doc(db, 'projects', projectId);
  // A later permission denial must never leave a project partially erased.
  const versions = await getDocs(query(collection(project, 'project_versions'), limit(1)));
  if (!versions.empty) {
    throw new Error('Version history protects this project from deletion. No changes were made.');
  }
  const children = [
    'requirements', 'clarifications', 'scenarios', 'decisions', 'briefs',
    'brief_versions', 'deliverables', 'audio_summaries', 'scope_comparisons',
    'acceptance_criteria', 'test_cases', 'dependency_nodes', 'dependency_edges',
    'activity_history', 'members',
  ];
  const batch = writeBatch(db);
  let remaining = 449; // Reserve one write for the project itself.
  const tooLarge = () => new Error('This project is too large to delete in one step. No changes were made.');
  for (const name of children) {
    const rows = await getDocs(query(collection(project, name), limit(remaining + 1)));
    for (const row of rows.docs) {
      if (name === 'members' && row.data().role === 'owner') continue;
      if (--remaining < 0) throw tooLarge();
      const nested = name === 'test_cases' ? 'history'
        : name === 'scenarios' ? 'responses'
        : name === 'decisions' ? 'approvals' : null;
      if (nested) {
        const records = await getDocs(query(collection(row.ref, nested), limit(nested === 'history' ? 1 : remaining + 1)));
        if (nested === 'history' && !records.empty) {
          throw new Error('Test history protects this project from deletion. No changes were made.');
        }
        for (const record of records.docs) {
          if (--remaining < 0) throw tooLarge();
          batch.delete(record.ref);
        }
      }
      batch.delete(row.ref);
    }
  }
  batch.delete(project);
  try {
    await batch.commit();
  } catch (error) {
    throw new Error('Could not delete this project. ' + parseFriendlyError(error, 'Please try again.'));
  }
}

// ─── Requirements ────────────────────────────────────────────────────────────

export async function upsertRequirement(
  projectId: string,
  ownerId: string,
  req: RequirementItem,
  isNew: boolean
): Promise<void> {
  const path = `projects/${projectId}/requirements/${req.id}`;
  const optionalMeta: Record<string, unknown> = {};
  if (req.classification !== 'missing' && typeof req.sourceStart === 'number' && Number.isFinite(req.sourceStart) && req.sourceStart >= 0) {
    optionalMeta.sourceStart = Math.round(req.sourceStart);
  }
  if (req.classification !== 'missing' && typeof req.sourceEnd === 'number' && Number.isFinite(req.sourceEnd) && req.sourceEnd >= 0) {
    optionalMeta.sourceEnd = Math.round(req.sourceEnd);
  }
  if (req.origin === 'ai' || req.origin === 'user' || req.origin === 'clarification' || req.origin === 'scope-change') {
    optionalMeta.origin = req.origin;
  }
  if (typeof req.domainCategory === 'string' && req.domainCategory.trim()) {
    optionalMeta.domainCategory = clampStr(req.domainCategory, 80);
  }
  try {
    if (isNew) {
      await setDoc(doc(db, 'projects', projectId, 'requirements', req.id), {
        id: req.id,
        projectId,
        ownerId,
        title: clampStr(req.title, 240),
        classification: req.classification,
        category: req.category,
        quote: req.classification === 'missing' ? '' : clampStr(req.quote, 2000),
        evidenceContext: clampStr(req.evidenceContext, 600),
        explanation: clampStr(req.explanation, 1500),
        needsReview: Boolean(req.needsReview),
        sortOrder: req.sortOrder ?? 99,
        ...optionalMeta,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', projectId, 'requirements', req.id), {
        title: clampStr(req.title, 240),
        classification: req.classification,
        category: req.category,
        quote: req.classification === 'missing' ? '' : clampStr(req.quote, 2000),
        evidenceContext: clampStr(req.evidenceContext, 600),
        explanation: clampStr(req.explanation, 1500),
        needsReview: Boolean(req.needsReview),
        ...optionalMeta,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeRequirement(projectId: string, reqId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'requirements', reqId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/requirements/${reqId}`);
  }
}

// ─── Clarifications ──────────────────────────────────────────────────────────

export async function upsertClarification(
  projectId: string,
  ownerId: string,
  q: ClarificationQuestion,
  isNew: boolean
): Promise<void> {
  const path = `projects/${projectId}/clarifications/${q.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'projects', projectId, 'clarifications', q.id), {
        id: q.id,
        projectId,
        ownerId,
        relatedReqId: clampStr(q.relatedReqId || '', 128),
        relatedReq: clampStr(q.relatedReq, 240, 'General Scope'),
        priority: q.priority,
        question: clampStr(q.question, 1200),
        reason: clampStr(q.reason, 1000),
        answer: clampStr(q.answer, 3000),
        answered: Boolean(q.answered),
        answeredByUid: clampStr(q.answeredByUid || '', 128),
        selected: Boolean(q.selected),
        sortOrder: q.sortOrder ?? 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', projectId, 'clarifications', q.id), {
        priority: q.priority,
        question: clampStr(q.question, 1200),
        reason: clampStr(q.reason, 1000),
        answer: clampStr(q.answer, 3000),
        answered: Boolean(q.answered),
        answeredByUid: clampStr(q.answeredByUid || '', 128),
        selected: Boolean(q.selected),
        sortOrder: q.sortOrder ?? 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function answerClarificationAsMember(
  projectId: string,
  qId: string,
  answer: string,
  answered: boolean,
  uid: string
): Promise<void> {
  const path = `projects/${projectId}/clarifications/${qId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'clarifications', qId), {
      answer: clampStr(answer, 3000),
      answered,
      answeredByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeClarification(projectId: string, qId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'clarifications', qId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/clarifications/${qId}`);
  }
}

// ─── IntentTwin Scenarios, Blind Responses & Invitations ─────────────────────

export async function createScenarioDoc(
  projectId: string,
  ownerId: string,
  input: {
    category: string;
    quote: string;
    question: string;
    options: IntentScenario['options'];
    scopeImplications: string;
    sortOrder: number;
  }
): Promise<string> {
  const scenId = generateSafeId('sc');
  const path = `projects/${projectId}/scenarios/${scenId}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'scenarios', scenId), {
      id: scenId,
      projectId,
      ownerId,
      category: clampStr(input.category, 120, 'Workflow · Alignment'),
      quote: clampStr(input.quote, 2000),
      question: clampStr(input.question, 1000),
      options: input.options.slice(0, 6).map((o, idx) => ({
        id: clampStr(o.id || `opt_${idx + 1}`, 64),
        label: clampStr(o.label, 240),
        previewTitle: clampStr(o.previewTitle, 160),
        previewBadge: clampStr(o.previewBadge, 80),
        previewDesc: clampStr(o.previewDesc, 400),
      })),
      scopeImplications: clampStr(input.scopeImplications, 1500),
      clientSubmitted: false,
      devSubmitted: false,
      revealed: false,
      sortOrder: input.sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return scenId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitBlindResponse(
  projectId: string,
  scenarioId: string,
  role: 'client' | 'developer',
  authorUid: string,
  optionId: string,
  note: string,
  otherAlreadySubmitted: boolean
): Promise<void> {
  const respRef = doc(db, 'projects', projectId, 'scenarios', scenarioId, 'responses', role);
  const scenRef = doc(db, 'projects', projectId, 'scenarios', scenarioId);
  try {
    await runTransaction(db,async tx=>{
      const scenario=(await tx.get(scenRef)).data();
      if(!scenario || !scenario.options.some((o:{id:string})=>o.id===optionId))
        throw Error('Scenario or option no longer available.');
      const already=role==='client'?scenario.clientSubmitted:scenario.devSubmitted;
      const values={optionId:clampStr(optionId,128),note:clampStr(note,1000),updatedAt:serverTimestamp()};
      // Reading a missing sealed response is intentionally denied. Read only the shared scenario flags.
      if(already) tx.update(respRef,values);
      else tx.set(respRef,{...values,id:role,projectId,scenarioId,role,authorUid,submittedAt:serverTimestamp()});
      const clientSubmitted=role==='client'||scenario.clientSubmitted;
      const devSubmitted=role==='developer'||scenario.devSubmitted;
      tx.update(scenRef,{clientSubmitted,devSubmitted,revealed:clientSubmitted&&devSubmitted,updatedAt:serverTimestamp()});
    });

  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/scenarios/${scenarioId}/responses/${role}`);
  }
}

export async function createInvitation(
  projectId: string,
  projectName: string,
  ownerId: string,
  role: 'client' | 'developer',
  invitedEmail: string,
  expiresInDays = 7
): Promise<InvitationRecord> {
  const token = generateInviteToken();
  const expiresMs = Date.now() + expiresInDays * 24 * 60 * 60 * 1000;
  try {
    await setDoc(doc(db, 'invitations', token), {
      token,
      projectId,
      projectName: clampStr(projectName, 180),
      ownerId,
      role,
      invitedEmail: clampStr(invitedEmail, 200),
      status: 'active',
      acceptedByUid: '',
      expiresAt: Timestamp.fromMillis(expiresMs),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      token,
      projectId,
      projectName,
      ownerId,
      role,
      invitedEmail: invitedEmail.trim(),
      status: 'active',
      acceptedByUid: '',
      expiresAt: expiresMs,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invitations/${token}`);
  }
}

export async function fetchOwnerInvitations(ownerId: string, projectId?: string): Promise<InvitationRecord[]> {
  try {
    const q = projectId
      ? query(
          collection(db, 'invitations'),
          where('ownerId', '==', ownerId),
          where('projectId', '==', projectId),
          limit(25)
        )
      : query(collection(db, 'invitations'), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          token: d.id,
          projectId: String(data.projectId),
          projectName: String(data.projectName || 'Project'),
          ownerId: String(data.ownerId),
          role: data.role as 'client' | 'developer',
          invitedEmail: String(data.invitedEmail || ''),
          status: data.status as InvitationRecord['status'],
          acceptedByUid: String(data.acceptedByUid || ''),
          expiresAt: toMs(data.expiresAt),
          createdAt: toMs(data.createdAt),
          updatedAt: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invitations');
  }
}

export async function getInvitationByToken(token: string): Promise<InvitationRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'invitations', token));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      token: snap.id,
      projectId: String(data.projectId),
      projectName: String(data.projectName || 'Project'),
      ownerId: String(data.ownerId),
      role: data.role as 'client' | 'developer',
      invitedEmail: String(data.invitedEmail || ''),
      status: data.status as InvitationRecord['status'],
      acceptedByUid: String(data.acceptedByUid || ''),
      expiresAt: toMs(data.expiresAt),
      createdAt: toMs(data.createdAt),
      updatedAt: toMs(data.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `invitations/${token}`);
  }
}

export async function revokeInvitation(token: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'invitations', token), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invitations/${token}`);
  }
}

export async function acceptInvitation(
  invite: InvitationRecord,
  uid: string,
  displayName: string
): Promise<void> {
  const projRef = doc(db, 'projects', invite.projectId);
  const memberRef = doc(db, 'projects', invite.projectId, 'members', uid);
  const invRef = doc(db, 'invitations', invite.token);
  try {
    // Invitees cannot read the project before joining. Verify membership and
    // invitation consumption together in Security Rules, without pre-reading it.
    const batch = writeBatch(db);
    batch.update(projRef, {memberUids: arrayUnion(uid),updatedAt:serverTimestamp()});
    batch.set(memberRef, {
      uid,
      projectId: invite.projectId,
      role: invite.role,
      displayName: clampStr(displayName, 120, 'Invited Stakeholder'),
      inviteToken: invite.token,
      joinedAt: serverTimestamp(),
    });
    batch.update(invRef, {
      status: 'accepted',
      acceptedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `invitations/${invite.token}`);
  }
}

// ─── Versioned Decisions & Approvals ─────────────────────────────────────────

export async function saveDecisionProposal(
  projectId: string,
  ownerId: string,
  scenarioId: string,
  existingDecision: DecisionRecord | null | undefined,
  proposal: {
    proposedDecision: string;
    givenText: string;
    whenText: string;
    thenText: string;
  }
): Promise<DecisionRecord> {
  const decisionId = existingDecision?.id || `dec-${scenarioId}`;
  const path = `projects/${projectId}/decisions/${decisionId}`;
  const nextVersion = existingDecision ? existingDecision.version + 1 : 1;
  try {
    if (!existingDecision) {
      await setDoc(doc(db, 'projects', projectId, 'decisions', decisionId), {
        id: decisionId,
        projectId,
        ownerId,
        scenarioId,
        proposedDecision: clampStr(proposal.proposedDecision, 2000),
        givenText: clampStr(proposal.givenText, 1000),
        whenText: clampStr(proposal.whenText, 1000),
        thenText: clampStr(proposal.thenText, 1000),
        version: 1,
        status: 'pending',
        clientApprovedBy: '',
        devApprovedBy: '',
        clientApprovedVersion: 0,
        devApprovedVersion: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', projectId, 'decisions', decisionId), {
        proposedDecision: clampStr(proposal.proposedDecision, 2000),
        givenText: clampStr(proposal.givenText, 1000),
        whenText: clampStr(proposal.whenText, 1000),
        thenText: clampStr(proposal.thenText, 1000),
        version: nextVersion,
        status: 'pending',
        clientApprovedBy: '',
        devApprovedBy: '',
        clientApprovedVersion: 0,
        devApprovedVersion: 0,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: decisionId,
      projectId,
      ownerId,
      scenarioId,
      ...proposal,
      version: nextVersion,
      status: 'pending',
      clientApprovedBy: '',
      devApprovedBy: '',
      clientApprovedVersion: 0,
      devApprovedVersion: 0,
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, existingDecision ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function approveDecisionAsRole(
  projectId: string,
  decision: DecisionRecord,
  role: 'client' | 'developer',
  approverUid: string
): Promise<void> {
  const decRef = doc(db, 'projects', projectId, 'decisions', decision.id);
  const appRef = doc(db, 'projects', projectId, 'decisions', decision.id, 'approvals', role);
  const otherApprovedCurrent =
    role === 'client'
      ? decision.devApprovedBy && decision.devApprovedVersion === decision.version
      : decision.clientApprovedBy && decision.clientApprovedVersion === decision.version;
  try {
    const batch = writeBatch(db);
    if (role === 'client') {
      batch.update(decRef, {
        clientApprovedBy: approverUid,
        clientApprovedVersion: decision.version,
        status: otherApprovedCurrent ? 'approved' : 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(decRef, {
        devApprovedBy: approverUid,
        devApprovedVersion: decision.version,
        status: otherApprovedCurrent ? 'approved' : 'pending',
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(appRef, {
      id: role,
      projectId,
      decisionId: decision.id,
      role,
      approverUid,
      decisionVersion: decision.version,
      approved: true,
      approvedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/decisions/${decision.id}`);
  }
}

// ─── Briefs, Versions & Independent Deliverables ─────────────────────────────

export async function saveBriefDocument(
  projectId: string,
  ownerId: string,
  updatedByUid: string,
  title: string,
  sections: BriefSection[],
  nextVersion: number
): Promise<void> {
  const cleanSections = sections.slice(0, 30).map((sec, idx) => ({
    id: clampStr(sec.id || `sec-${idx}`, 64),
    title: clampStr(sec.title, 160),
    provenance: sec.provenance || 'tbc',
    evidence: clampStr(sec.evidence, 600),
    body: clampStr(sec.body, 4000),
    isChecklist: Boolean(sec.isChecklist || (sec.checklist && sec.checklist.length > 0)),
  }));
  const briefRef = doc(db, 'projects', projectId, 'briefs', 'current');
  try {
    const snap = await getDoc(briefRef);
    if (snap.exists()) {
      await updateDoc(briefRef, {
        title: clampStr(title, 180, 'Untitled Project Brief'),
        sections: cleanSections,
        version: nextVersion,
        updatedByUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(briefRef, {
        id: 'current',
        projectId,
        ownerId,
        title: clampStr(title, 180, 'Untitled Project Brief'),
        sections: cleanSections,
        version: nextVersion,
        updatedByUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/briefs/current`);
  }
}

export async function saveBriefVersionSnapshot(
  projectId: string,
  ownerId: string,
  createdByUid: string,
  version: number,
  label: string,
  title: string,
  sections: BriefSection[]
): Promise<BriefVersionRecord> {
  const versionId = generateSafeId('ver');
  const cleanSections = sections.slice(0, 30).map((sec, idx) => ({
    id: clampStr(sec.id || `sec-${idx}`, 64),
    title: clampStr(sec.title, 160),
    provenance: sec.provenance || 'tbc',
    evidence: clampStr(sec.evidence, 600),
    body: clampStr(sec.body, 4000),
    isChecklist: Boolean(sec.isChecklist || (sec.checklist && sec.checklist.length > 0)),
  }));
  try {
    await setDoc(doc(db, 'projects', projectId, 'brief_versions', versionId), {
      id: versionId,
      projectId,
      ownerId,
      version,
      label: clampStr(label, 140, `Version ${version}`),
      title: clampStr(title, 180),
      sections: cleanSections,
      createdByUid,
      createdAt: serverTimestamp(),
    });
    return {
      id: versionId,
      projectId,
      version,
      label,
      title,
      sections: cleanSections,
      createdByUid,
      createdAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/brief_versions/${versionId}`);
  }
}

export async function fetchBriefVersions(projectId: string): Promise<BriefVersionRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'brief_versions'), limit(30))
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          projectId,
          version: Number(data.version || 1),
          label: String(data.label || 'Saved Snapshot'),
          title: String(data.title || ''),
          sections: (data.sections as BriefSection[]) || [],
          createdByUid: String(data.createdByUid || ''),
          createdAt: toMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/brief_versions`);
  }
}

export async function toggleDeliverableChecked(
  projectId: string,
  deliverableId: string,
  checked: boolean
): Promise<void> {
  const path = `projects/${projectId}/deliverables/${deliverableId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'deliverables', deliverableId), {
      checked,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addDeliverableItem(
  projectId: string,
  ownerId: string,
  sectionId: string,
  text: string,
  sortOrder: number
): Promise<BriefChecklistItem> {
  const id = generateSafeId('deliv');
  try {
    await setDoc(doc(db, 'projects', projectId, 'deliverables', id), {
      id,
      projectId,
      ownerId,
      sectionId: clampStr(sectionId, 128),
      text: clampStr(text, 400),
      checked: false,
      sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, sectionId, text: text.trim(), checked: false, sortOrder };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}/deliverables/${id}`);
  }
}

// ─── Voice Preferences, Sessions, Transcripts, Messages & Audio Summaries ───

export const DEFAULT_VOICE_PREFERENCES = (uid: string): VoicePreferences => ({
  uid,
  voiceId: '',
  voiceName: 'System Default Voice',
  ttsVoiceUri: '',
  speechLang: 'en-IN',
  language: 'en',
  playbackSpeed: 1,
  pitch: 1,
  volume: 0.9,
  enableAssistant: true,
  enableSpokenClarification: true,
  showLiveTranscript: true,
  retainAudio: false,
});

export async function fetchVoicePreferences(uid: string): Promise<VoicePreferences> {
  try {
    const snap = await getDoc(doc(db, 'voice_preferences', uid));
    if (!snap.exists()) return DEFAULT_VOICE_PREFERENCES(uid);
    const d = snap.data();
    const rawSpeechLang = String(d.speechLang || 'en-IN');
    return {
      uid,
      voiceId: String(d.voiceId || ''),
      voiceName: String(d.voiceName || 'System Default Voice'),
      ttsVoiceUri: String(d.ttsVoiceUri || ''),
      speechLang: (['en-IN', 'en-US', 'hi-IN'].includes(rawSpeechLang) ? rawSpeechLang : 'en-IN') as 'en-IN' | 'en-US' | 'hi-IN',
      language: (['en', 'hi', 'hinglish'].includes(String(d.language)) ? d.language : 'en') as VoiceLanguage,
      playbackSpeed: Math.min(2, Math.max(0.75, Number(d.playbackSpeed ?? 1))),
      pitch: Math.min(2, Math.max(0.5, Number(d.pitch ?? 1))),
      volume: Math.min(1, Math.max(0, Number(d.volume ?? 0.9))),
      enableAssistant: Boolean(d.enableAssistant ?? true),
      enableSpokenClarification: Boolean(d.enableSpokenClarification ?? true),
      showLiveTranscript: Boolean(d.showLiveTranscript ?? true),
      retainAudio: Boolean(d.retainAudio ?? false),
      updatedAt: toMs(d.updatedAt),
    };
  } catch {
    return DEFAULT_VOICE_PREFERENCES(uid);
  }
}

export async function saveVoicePreferences(uid: string, prefs: Partial<VoicePreferences>): Promise<VoicePreferences> {
  const path = `voice_preferences/${uid}`;
  const current = await fetchVoicePreferences(uid);
  const candidateSpeechLang = String(prefs.speechLang ?? current.speechLang ?? 'en-IN');
  const next: VoicePreferences = {
    uid,
    voiceId: clampStr(prefs.voiceId ?? current.voiceId, 128),
    voiceName: clampStr(prefs.voiceName ?? current.voiceName, 120, 'System Default Voice'),
    ttsVoiceUri: clampStr(prefs.ttsVoiceUri ?? current.ttsVoiceUri ?? '', 240),
    speechLang: (['en-IN', 'en-US', 'hi-IN'].includes(candidateSpeechLang) ? candidateSpeechLang : 'en-IN') as 'en-IN' | 'en-US' | 'hi-IN',
    language: (['en', 'hi', 'hinglish'].includes(String(prefs.language ?? current.language))
      ? (prefs.language ?? current.language)
      : 'en') as VoiceLanguage,
    playbackSpeed: Math.min(2, Math.max(0.75, Number(prefs.playbackSpeed ?? current.playbackSpeed))),
    pitch: Math.min(2, Math.max(0.5, Number(prefs.pitch ?? current.pitch ?? 1))),
    volume: Math.min(1, Math.max(0, Number(prefs.volume ?? current.volume))),
    enableAssistant: Boolean(prefs.enableAssistant ?? current.enableAssistant),
    enableSpokenClarification: Boolean(prefs.enableSpokenClarification ?? current.enableSpokenClarification),
    showLiveTranscript: Boolean(prefs.showLiveTranscript ?? current.showLiveTranscript),
    retainAudio: Boolean(prefs.retainAudio ?? current.retainAudio),
  };
  try {
    await setDoc(doc(db, 'voice_preferences', uid), {
      ...next,
      updatedAt: serverTimestamp(),
    });
    return { ...next, updatedAt: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createVoiceSession(input: {
  userId: string;
  projectId: string;
  mode: VoiceSessionMode;
  language: VoiceLanguage;
}): Promise<VoiceSessionRecord> {
  const id = generateSafeId('vs');
  const path = `voice_sessions/${id}`;
  try {
    await setDoc(doc(db, 'voice_sessions', id), {
      id,
      userId: input.userId,
      projectId: clampStr(input.projectId, 128),
      mode: input.mode,
      language: input.language,
      status: 'active',
      startedAt: serverTimestamp(),
    });
    return {
      id,
      userId: input.userId,
      projectId: input.projectId,
      mode: input.mode,
      language: input.language,
      status: 'active',
      startedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function endVoiceSession(sessionId: string, status: 'ended' | 'error' = 'ended'): Promise<void> {
  try {
    await updateDoc(doc(db, 'voice_sessions', sessionId), {
      status,
      endedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal cleanup error
  }
}

export async function saveVoiceMessage(input: {
  sessionId: string;
  userId: string;
  projectId: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  language: string;
  relatedReqId?: string;
  proposedDecision?: string;
  confirmed?: boolean;
}): Promise<VoiceMessageRecord> {
  const id = generateSafeId('vm');
  try {
    await setDoc(doc(db, 'voice_messages', id), {
      id,
      sessionId: clampStr(input.sessionId, 128),
      userId: input.userId,
      projectId: clampStr(input.projectId, 128),
      role: input.role,
      text: clampStr(input.text, 6000),
      language: clampStr(input.language, 32, 'en'),
      relatedReqId: clampStr(input.relatedReqId || '', 128),
      proposedDecision: clampStr(input.proposedDecision || '', 2000),
      confirmed: Boolean(input.confirmed),
      createdAt: serverTimestamp(),
    });
    return {
      id,
      sessionId: input.sessionId,
      userId: input.userId,
      projectId: input.projectId,
      role: input.role,
      text: input.text,
      language: input.language,
      relatedReqId: input.relatedReqId || '',
      proposedDecision: input.proposedDecision || '',
      confirmed: Boolean(input.confirmed),
      createdAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `voice_messages/${id}`);
  }
}

export async function saveVoiceTranscript(input: {
  userId: string;
  projectId: string;
  source: 'recording' | 'upload' | 'live';
  language: string;
  originalTranscript: string;
  editedTranscript: string;
  translation?: string;
  fileName?: string;
  mimeType?: string;
  durationSec?: number;
  speakers?: SpeakerSegment[];
}): Promise<VoiceTranscriptRecord> {
  const id = generateSafeId('vt');
  const safeSpeakers = (input.speakers || []).slice(0, 20).map((s) => ({
    speaker: clampStr(s.speaker, 64, 'Speaker 1'),
    roleLabel: s.roleLabel || 'Unassigned',
    text: clampStr(s.text, 4000),
    startSec: Number(s.startSec ?? 0),
    endSec: Number(s.endSec ?? 0),
  }));
  try {
    await setDoc(doc(db, 'voice_transcripts', id), {
      id,
      userId: input.userId,
      projectId: clampStr(input.projectId, 128),
      source: input.source,
      language: clampStr(input.language, 32, 'en'),
      originalTranscript: clampStr(input.originalTranscript, 20000),
      editedTranscript: clampStr(input.editedTranscript, 20000),
      translation: clampStr(input.translation || '', 20000),
      fileName: clampStr(input.fileName || '', 200),
      mimeType: clampStr(input.mimeType || '', 120),
      durationSec: Math.max(0, Number(input.durationSec ?? 0)),
      speakers: safeSpeakers,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      userId: input.userId,
      projectId: input.projectId,
      source: input.source,
      language: input.language,
      originalTranscript: input.originalTranscript,
      editedTranscript: input.editedTranscript,
      translation: input.translation || '',
      fileName: input.fileName || '',
      mimeType: input.mimeType || '',
      durationSec: Math.max(0, Number(input.durationSec ?? 0)),
      speakers: safeSpeakers,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `voice_transcripts/${id}`);
  }
}

export async function fetchUserTranscripts(userId: string): Promise<VoiceTranscriptRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'voice_transcripts'), where('userId', '==', userId), limit(50))
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || userId),
          projectId: String(data.projectId || ''),
          source: (data.source || 'recording') as VoiceTranscriptRecord['source'],
          language: String(data.language || 'en'),
          originalTranscript: String(data.originalTranscript || ''),
          editedTranscript: String(data.editedTranscript || ''),
          translation: String(data.translation || ''),
          fileName: String(data.fileName || ''),
          mimeType: String(data.mimeType || ''),
          durationSec: Number(data.durationSec ?? 0),
          speakers: Array.isArray(data.speakers) ? (data.speakers as SpeakerSegment[]) : [],
          createdAt: toMs(data.createdAt),
          updatedAt: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function deleteVoiceTranscript(transcriptId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'voice_transcripts', transcriptId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `voice_transcripts/${transcriptId}`);
  }
}

export async function deleteAllUserVoiceData(userId: string): Promise<number> {
  let deleted = 0;
  for (const colName of ['voice_transcripts', 'voice_messages', 'voice_sessions']) {
    try {
      const snap = await getDocs(query(collection(db, colName), where('userId', '==', userId), limit(100)));
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      deleted += snap.size;
    } catch {
      // Continue deleting remaining collections
    }
  }
  return deleted;
}

export async function saveAudioSummaryMeta(input: {
  projectId: string;
  ownerId: string;
  briefVersion: number;
  narrationType: 'quick' | 'full';
  voiceId: string;
  voiceName: string;
  language: VoiceLanguage;
  narrationText: string;
  durationSec: number;
  cacheKey: string;
}): Promise<AudioSummaryRecord> {
  const id = `sum-${input.narrationType}-v${input.briefVersion}-${input.language}`;
  const path = `projects/${input.projectId}/audio_summaries/${id}`;
  try {
    const existing = await getDoc(doc(db, 'projects', input.projectId, 'audio_summaries', id));
    if (existing.exists()) {
      await updateDoc(doc(db, 'projects', input.projectId, 'audio_summaries', id), {
        briefVersion: input.briefVersion,
        voiceId: clampStr(input.voiceId, 128),
        voiceName: clampStr(input.voiceName, 120),
        language: input.language,
        narrationText: clampStr(input.narrationText, 16000),
        durationSec: Math.max(0, Number(input.durationSec || 0)),
        cacheKey: clampStr(input.cacheKey, 160),
        outdated: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'projects', input.projectId, 'audio_summaries', id), {
        id,
        projectId: input.projectId,
        ownerId: input.ownerId,
        briefVersion: input.briefVersion,
        narrationType: input.narrationType,
        voiceId: clampStr(input.voiceId, 128),
        voiceName: clampStr(input.voiceName, 120),
        language: input.language,
        narrationText: clampStr(input.narrationText, 16000),
        durationSec: Math.max(0, Number(input.durationSec || 0)),
        cacheKey: clampStr(input.cacheKey, 160),
        outdated: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id,
      projectId: input.projectId,
      ownerId: input.ownerId,
      briefVersion: input.briefVersion,
      narrationType: input.narrationType,
      voiceId: input.voiceId,
      voiceName: input.voiceName,
      language: input.language,
      narrationText: input.narrationText,
      durationSec: input.durationSec,
      cacheKey: input.cacheKey,
      outdated: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchAudioSummaries(projectId: string): Promise<AudioSummaryRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'audio_summaries'), limit(20))
    );
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          projectId,
          ownerId: String(data.ownerId || ''),
          briefVersion: Number(data.briefVersion || 1),
          narrationType: (data.narrationType === 'full' ? 'full' : 'quick') as 'quick' | 'full',
          voiceId: String(data.voiceId || ''),
          voiceName: String(data.voiceName || 'Clara'),
          language: (['en', 'hi', 'hinglish'].includes(String(data.language)) ? data.language : 'en') as VoiceLanguage,
          narrationText: String(data.narrationText || ''),
          durationSec: Number(data.durationSec || 0),
          cacheKey: String(data.cacheKey || ''),
          outdated: Boolean(data.outdated),
          createdAt: toMs(data.createdAt),
          updatedAt: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function markProjectAudioSummariesOutdated(projectId: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'audio_summaries'), limit(20))
    );
    await Promise.all(
      snap.docs
        .filter((d) => !d.data().outdated)
        .map((d) =>
          updateDoc(d.ref, {
            outdated: true,
            updatedAt: serverTimestamp(),
          })
        )
    );
  } catch {
    // Non-fatal
  }
}

export async function deleteAudioSummaryMeta(projectId: string, summaryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'audio_summaries', summaryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}/audio_summaries/${summaryId}`);
  }
}

