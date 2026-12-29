import { demoMessage } from '../lib/releaseChecks';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  verifyPasswordResetCode,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, limit, query, where } from 'firebase/firestore';
import {
  auth,
  classifyAppError,
  db,
  googleProvider,
  logSafeDiagnostic,
  mapFirebaseAuthError,
  OperationType,
  parseFriendlyError,
} from '../lib/firebase';
import {
  AppApiError,
  authenticatedFetch,
  parseApiErrorResponse,
  waitForAuthReady,
} from '../lib/apiClient';
import {
  acceptInvitation,
  addDeliverableItem,
  answerClarificationAsMember,
  approveDecisionAsRole,
  createDraftProject,
  createFullProject,
  createInvitation,
  createNotification,
  createScenarioDoc,
  deleteProjectTree,
  fetchBriefVersions,
  fetchNotifications,
  fetchOwnerInvitations,
  fetchUserProjects,
  getInvitationByToken,
  markAllNotificationsRead,
  markNotificationRead,
  removeClarification,
  removeRequirement,
  revokeInvitation,
  saveBriefDocument,
  saveBriefVersionSnapshot,
  saveDecisionProposal,
  saveProjectAnalysisResults,
  submitBlindResponse,
  toggleDeliverableChecked,
  updateProjectAnalysisState,
  updateProjectFields,
  updateUserProfileDoc,
  upsertClarification,
  upsertRequirement,
  createOrEnsureProfile,
} from '../lib/firestoreRepo';
import { deriveProjectStatus, generateSafeId } from '../lib/readiness';
import { useTheme } from './ThemeContext';
import type {
  AnalysisResultPayload,
  AppErrorCode,
  BriefSection,
  BriefVersionRecord,
  ClarificationQuestion,
  DecisionRecord,
  IntentScenario,
  InvitationRecord,
  NotificationRecord,
  PendingAnalysisInput,
  ProjectRecord,
  ProjectType,
  RequirementClassification,
  RequirementItem,
  RouteId,
  UserProfile,
  UserRole,
} from '../types';
import type { ToastMessage } from '../components/Toast';

const LEGACY_PROJECTS_STORAGE_KEY = 'briefready_projects_v1';
const STORAGE_ACTIVE_PROJECT_KEY = 'briefready_active_project_v2';
const STORAGE_PENDING_DRAFT_KEY = 'briefready_pending_analysis_v1';
const ANALYSIS_TIMEOUT_MS = 55000;

function inputSignature(input: PendingAnalysisInput): string {
  return `${input.title.trim()}||${input.projectType}||${input.message.trim()}`;
}

function readStoredPendingDraft(): {
  pendingInput: PendingAnalysisInput | null;
  pendingProjectId: string | null;
} {
  try {
    const raw = localStorage.getItem(STORAGE_PENDING_DRAFT_KEY);
    if (!raw) return { pendingInput: null, pendingProjectId: null };
    const parsed = JSON.parse(raw) as {
      pendingInput?: PendingAnalysisInput | null;
      pendingProjectId?: string | null;
    };
    const input = parsed?.pendingInput;
    if (!input || typeof input.message !== 'string' || !input.message.trim()) {
      return { pendingInput: null, pendingProjectId: null };
    }
    return {
      pendingInput: {
        title: typeof input.title === 'string' ? input.title : '',
        projectType: (input.projectType || 'auto') as ProjectType | 'auto',
        message: input.message,
      },
      pendingProjectId:
        typeof parsed.pendingProjectId === 'string' && parsed.pendingProjectId
          ? parsed.pendingProjectId
          : null,
    };
  } catch {
    return { pendingInput: null, pendingProjectId: null };
  }
}

function persistPendingDraft(
  pendingInput: PendingAnalysisInput | null,
  pendingProjectId: string | null
): boolean {
  try {
    if (!pendingInput || !pendingInput.message.trim()) {
      localStorage.removeItem(STORAGE_PENDING_DRAFT_KEY);
      return true;
    }
    localStorage.setItem(
      STORAGE_PENDING_DRAFT_KEY,
      JSON.stringify({ pendingInput, pendingProjectId })
    );
    return true;
  } catch {
    return false;
  }
}

const PUBLIC_ROUTES: RouteId[] = [
  'landing',
  'login',
  'signup',
  'forgot-password',
  'reset-password',
  'help',
];

const VALID_ROUTES: RouteId[] = [
  'landing',
  'login',
  'signup',
  'forgot-password',
  'reset-password',
  'onboarding',
  'dashboard',
  'analyzer',
  'processing',
  'analysis',
  'clarification',
  'intenttwin',
  'conflicts',
  'brief',
  'readiness',
  'requirement-map',
  'history',
  'project-details',
  'notifications',
  'help',
  'invite',
  'settings',
  'scope-intelligence',
  'acceptance-testing',
  'dependency-map',
];

function parseHashRoute(): { route: RouteId; params: URLSearchParams } {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const [pathPart, queryPart] = raw.split('?');
  const route = VALID_ROUTES.includes(pathPart as RouteId)
    ? (pathPart as RouteId)
    : 'landing';
  const params = new URLSearchParams(queryPart || '');
  return { route, params };
}

function readLegacyLocalDrafts(): Array<Record<string, unknown>> {
  try {
    const raw = localStorage.getItem(LEGACY_PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Only treat user-created drafts (exclude old illustrative sample markers)
    return parsed.filter(
      (p) => p && typeof p === 'object' && !p.isSample && typeof p.clientMessage === 'string' && p.clientMessage.trim().length > 0
    );
  } catch {
    return [];
  }
}

interface AnalysisState {
  status: 'idle' | 'processing' | 'error';
  stage: 'saving_draft' | 'analyzing' | 'saving_results' | null;
  errorMessage: string | null;
  errorCode: AppErrorCode | null;
  pendingInput: PendingAnalysisInput | null;
  pendingProjectId: string | null;
  saveStatus: 'cloud' | 'local' | 'unsaved';
  cachedResult: AnalysisResultPayload | null;
}

interface AppContextValue {
  // Navigation
  route: RouteId;
  routeParams: URLSearchParams;
  navigate: (next: RouteId, queryString?: string) => void;
  requireAuthNavigate: (target: RouteId) => void;
  intendedRoute: string | null;

  // Auth & Profile
  demoBusy: boolean;
  demoError: string;
  authReady: boolean;
  firebaseUser: User | null;
  user: UserProfile | null;
  isAuthenticated: boolean;
  isDemoSession: boolean;
  enterDemoWorkspace: (targetRoute?: RouteId) => Promise<void>;
  startNewDemoSession: () => Promise<void>;
  upgradeDemoWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  signupWithEmail: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logoutUser: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  verifyResetCode: (oobCode: string) => Promise<string>;
  completePasswordReset: (oobCode: string, newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
  updateUserProfile: (patch: Partial<{ name: string; role: UserRole; avatarDataUrl: string; conflictAlerts: boolean; clarificationResponses: boolean; onboardingCompleted: boolean; themePreference: 'light' | 'dark' }>) => Promise<void>;
  changeAccountPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  requestEmailChange: (currentPassword: string, newEmail: string) => Promise<void>;
  deleteAccountCompletely: (currentPassword?: string) => Promise<void>;

  // Projects & Hydration
  projects: ProjectRecord[];
  projectsLoading: boolean;
  projectsError: string | null;
  reloadProjects: () => Promise<void>;
  activeProjectId: string | null;
  activeProject: ProjectRecord | null;
  activeScenarioId: string | null;
  setActiveScenarioId: (id: string | null) => void;
  openProject: (id: string, targetRoute?: RouteId) => void;

  // Legacy Local Drafts Import
  legacyDraftCount: number;
  importLegacyDrafts: () => Promise<number>;
  dismissLegacyDrafts: () => void;

  // Notifications
  notifications: NotificationRecord[];
  unreadCount: number;
  reloadNotifications: () => Promise<void>;
  markNotifRead: (id: string) => Promise<void>;
  markAllNotifsRead: () => Promise<void>;

  // Toasts
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  clearToast: () => void;

  // AI Analysis
  analysisState: AnalysisState;
  startAnalysis: (input: PendingAnalysisInput) => Promise<void>;
  retryAnalysis: () => Promise<void>;
  cancelAnalysis: () => void;
  clearAnalysisError: (resetDraft?: boolean) => void;

  // Project CRUD
  renameProject: (projectId: string, newName: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;

  // Requirement / Clarification / IntentTwin / Decision / Brief / Deliverable Mutations
  updateRequirementClassification: (reqId: string, classification: RequirementClassification) => Promise<void>;
  updateRequirementText: (reqId: string, patch: Partial<Pick<RequirementItem, 'title' | 'explanation' | 'category' | 'needsReview'>>) => Promise<void>;
  addCustomRequirement: (req: Omit<RequirementItem, 'id'>) => Promise<void>;
  deleteRequirement: (reqId: string) => Promise<void>;

  answerClarification: (qId: string, answer: string) => Promise<void>;
  reopenClarification: (qId: string) => Promise<void>;
  editClarification: (qId: string, patch: Partial<Pick<ClarificationQuestion, 'question' | 'priority' | 'reason' | 'selected'>>) => Promise<void>;
  deleteClarification: (qId: string) => Promise<void>;
  moveClarification: (qId: string, dir: -1 | 1) => Promise<void>;
  addCustomClarification: (item: Omit<ClarificationQuestion, 'id' | 'answer' | 'answered'>) => Promise<void>;

  createScenario: (input: { category: string; quote: string; question: string; options: IntentScenario['options']; scopeImplications: string }) => Promise<void>;
  submitScenarioResponse: (scenarioId: string, role: 'client' | 'developer', optionId: string, note?: string) => Promise<void>;
  saveScenarioDecision: (scenarioId: string, proposal: { proposedDecision: string; givenText: string; whenText: string; thenText: string }) => Promise<DecisionRecord | null>;
  approveScenarioDecision: (scenarioId: string, role: 'client' | 'developer') => Promise<void>;

  // Invitations
  loadProjectInvitations: (projectId: string) => Promise<InvitationRecord[]>;
  createProjectInvite: (projectId: string, role: 'client' | 'developer', invitedEmail: string) => Promise<InvitationRecord>;
  revokeProjectInvite: (token: string) => Promise<void>;
  lookupInvite: (token: string) => Promise<InvitationRecord | null>;
  acceptProjectInvite: (invite: InvitationRecord) => Promise<void>;

  // Brief & Deliverables
  briefSaveState: 'idle' | 'saving' | 'saved' | 'error';
  briefSaveError: string | null;
  saveBriefChanges: (title: string, sections: BriefSection[], label?: string) => Promise<boolean>;
  loadBriefVersions: (projectId: string) => Promise<BriefVersionRecord[]>;
  restoreBriefVersion: (version: BriefVersionRecord) => Promise<boolean>;
  toggleDeliverable: (deliverableId: string, checked: boolean) => Promise<void>;
  addDeliverable: (sectionId: string, text: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const initialHash = useMemo(() => parseHashRoute(), []);
  const [route, setRoute] = useState<RouteId>(initialHash.route);
  const [routeParams, setRouteParams] = useState<URLSearchParams>(initialHash.params);
  const [intendedRoute, setIntendedRoute] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_ACTIVE_PROJECT_KEY);
    } catch {
      return null;
    }
  });
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [briefSaveState, setBriefSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [briefSaveError, setBriefSaveError] = useState<string | null>(null);

  const [legacyDraftCount, setLegacyDraftCount] = useState<number>(() => readLegacyLocalDrafts().length);

  const [analysisState, setAnalysisState] = useState<AnalysisState>(() => {
    const stored = readStoredPendingDraft();
    return {
      status: 'idle',
      stage: null,
      errorMessage: null,
      errorCode: null,
      pendingInput: stored.pendingInput,
      pendingProjectId: stored.pendingProjectId,
      saveStatus: stored.pendingProjectId ? 'cloud' : stored.pendingInput ? 'local' : 'unsaved',
      cachedResult: null,
    };
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const timeoutRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const cachedResultRef = useRef<{ signature: string; result: AnalysisResultPayload } | null>(null);
  const pendingProjectIdRef = useRef<string | null>(analysisState.pendingProjectId);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 4500);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const abortInFlightAnalysis = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    inFlightRef.current = false;
    requestIdRef.current += 1;
  }, []);

  const navigate = useCallback(
    (next: RouteId, queryString?: string) => {
      if (next !== 'processing' && inFlightRef.current) {
        abortInFlightAnalysis();
        setAnalysisState((prev) => ({ ...prev, status: 'idle', errorMessage: null }));
      }
      const nextParams = new URLSearchParams(queryString || '');
      setRoute(next);
      setRouteParams(nextParams);
      const qs = nextParams.toString();
      const nextHash = next === 'landing' && !qs ? '#/' : `#/${next}${qs ? `?${qs}` : ''}`;
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [abortInFlightAnalysis]
  );

  const requireAuthNavigate = useCallback(
    (target: RouteId) => {
      if (firebaseUser) {
        navigate(target);
      } else {
        setIntendedRoute(target);
        navigate('login');
      }
    },
    [firebaseUser, navigate]
  );

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      if (parsed.route !== 'processing' && inFlightRef.current) {
        abortInFlightAnalysis();
        setAnalysisState((prev) => ({ ...prev, status: 'idle', errorMessage: null }));
      }
      setRoute(parsed.route);
      setRouteParams(parsed.params);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [abortInFlightAnalysis]);

  useEffect(() => {
    try {
      if (activeProjectId) localStorage.setItem(STORAGE_ACTIVE_PROJECT_KEY, activeProjectId);
      else localStorage.removeItem(STORAGE_ACTIVE_PROJECT_KEY);
    } catch {
      // Ignore storage failures
    }
  }, [activeProjectId]);

  const reloadProjects = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const list = await fetchUserProjects(uid);
      if (auth.currentUser?.uid !== uid) return;
      setProjects(list);
      setActiveProjectId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      setProjectsError(parseFriendlyError(err, 'Unable to load your projects from the database.'));
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  const reloadNotifications = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const list = await fetchNotifications(uid);
      setNotifications(list);
    } catch {
      // Non-fatal
    }
  }, []);

  const hydrateUserProfile = useCallback(
    async (fbUser: User) => {
      const demoFallbackEmail = `demo-${fbUser.uid.slice(0, 8)}@demo.local`;
      const stored = await createOrEnsureProfile({
        uid: fbUser.uid,
        name: fbUser.isAnonymous
          ? `Demo Judge (${fbUser.uid.slice(0, 4).toUpperCase()})`
          : fbUser.displayName || fbUser.email?.split('@')[0] || 'BriefReady User',
        email: fbUser.email || demoFallbackEmail,
        role: fbUser.isAnonymous ? 'Freelancer' : undefined,
      });
      if (auth.currentUser?.uid !== fbUser.uid) return;
      if (stored.themePreference === 'dark' || stored.themePreference === 'light') {
        setTheme(stored.themePreference);
      }
      setUser({
        uid: fbUser.uid,
        name: stored.name,
        email: fbUser.isAnonymous ? 'Isolated temporary demo session' : fbUser.email || stored.email,
        role: stored.role,
        avatarDataUrl: stored.avatarDataUrl,
        themePreference: stored.themePreference,
        emailVerified: fbUser.emailVerified,
        providerIds: fbUser.providerData.map((p) => p.providerId),
        onboardingCompleted: fbUser.isAnonymous ? true : stored.onboardingCompleted,
        isAnonymous: fbUser.isAnonymous,
        notifications: {
          conflictAlerts: stored.conflictAlerts,
          clarificationResponses: stored.clarificationResponses,
        },
      });
    },
    [setTheme]
  );

  const [demoBusy,setDemoBusy] = useState(false);
  const [demoError,setDemoError] = useState('');
  const demoLock = useRef(false);
  const pending = useRef(new Map<string,Promise<void>>());
  const initializeSession = useCallback((account:User) => {
    const prior = pending.current.get(account.uid);
    if (prior) return prior;
    const job = (async ()=>{
      await hydrateUserProfile(account);
      if (auth.currentUser?.uid !== account.uid) throw Error('Session changed');
      await Promise.all([reloadProjects(), reloadNotifications()]);
    })().finally(()=>pending.current.delete(account.uid));
    pending.current.set(account.uid,job);
    return job;
  },[hydrateUserProfile,reloadProjects,reloadNotifications]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          await initializeSession(fbUser);
        } catch (err) {
          showToast(parseFriendlyError(err, 'Could not load your account profile.'), 'error');
        }
      } else {
        setUser(null);
        setProjects([]);
        setNotifications([]);
        setActiveProjectId(null);
        pendingProjectIdRef.current = null;
        cachedResultRef.current = null;
        setAnalysisState((prev) => ({
          ...prev,
          pendingProjectId: null,
          cachedResult: null,
          saveStatus: prev.pendingInput ? 'local' : 'unsaved',
        }));
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [initializeSession, showToast]);

  // Enforce protected routes once auth readiness resolves
  useEffect(() => {
    if (!authReady) return;
    const isPublic = PUBLIC_ROUTES.includes(route);
    if (!firebaseUser && !isPublic) {
      const qs = routeParams.toString();
      setIntendedRoute(qs ? `${route}?${qs}` : route);
      navigate('login');
    }
  }, [authReady, firebaseUser, route, routeParams, navigate]);

  const redirectAfterAuth = useCallback(
    (fallback: RouteId = 'dashboard') => {
      if (intendedRoute) {
        const [path, qs] = intendedRoute.split('?');
        setIntendedRoute(null);
        if (VALID_ROUTES.includes(path as RouteId)) {
          navigate(path as RouteId, qs);
          return;
        }
      }
      navigate(fallback);
    },
    [intendedRoute, navigate]
  );

  // ─── Auth Actions ──────────────────────────────────────────────────────────

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await hydrateUserProfile(cred.user);
        await Promise.all([reloadProjects(), reloadNotifications()]);
        showToast('Signed in successfully.');
        redirectAfterAuth('dashboard');
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [hydrateUserProfile, reloadProjects, reloadNotifications, showToast, redirectAfterAuth]
  );

  const signupWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user).catch(() => {
          // Surface verification reminder banner inside workspace
        });
        await createOrEnsureProfile({
          uid: cred.user.uid,
          name: name.trim(),
          email: email.trim(),
          role: 'Freelancer',
        });
        await hydrateUserProfile(cred.user);
        await Promise.all([reloadProjects(), reloadNotifications()]);
        showToast('Account created. Check your inbox to verify your email address.');
        redirectAfterAuth('onboarding');
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [hydrateUserProfile, reloadProjects, reloadNotifications, showToast, redirectAfterAuth]
  );

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await createOrEnsureProfile({
        uid: cred.user.uid,
        name: cred.user.displayName || cred.user.email?.split('@')[0] || 'BriefReady User',
        email: cred.user.email || '',
      });
      await hydrateUserProfile(cred.user);
      await Promise.all([reloadProjects(), reloadNotifications()]);
      showToast('Signed in with Google.');
      redirectAfterAuth(profile.onboardingCompleted ? 'dashboard' : 'onboarding');
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, [hydrateUserProfile, reloadProjects, reloadNotifications, showToast, redirectAfterAuth]);

  const enterDemoWorkspace = useCallback(
    async (targetRoute: RouteId = 'analyzer') => {
      if (demoLock.current) return;
      demoLock.current=true;
      setDemoError('');
      setDemoBusy(true);
      try {
        await auth.authStateReady();
        const account = auth.currentUser ?? (await signInAnonymously(auth)).user;
        await initializeSession(account);
        if (auth.currentUser?.uid !== account.uid) throw Error('Session changed');
        setFirebaseUser(account);
        navigate(targetRoute);
      } catch (err) {
        setDemoError(demoMessage(err));
      } finally {
        demoLock.current=false;
        setDemoBusy(false);
      }
    },
    [initializeSession, navigate]
  );

  const startNewDemoSession = useCallback(async () => {
    abortInFlightAnalysis();
    try {
      await signOut(auth);
      setUser(null);
      setProjects([]);
      setNotifications([]);
      setActiveProjectId(null);
      pendingProjectIdRef.current = null;
      cachedResultRef.current = null;
      persistPendingDraft(null, null);
      setAnalysisState({
        status: 'idle',
        stage: null,
        errorMessage: null,
        errorCode: null,
        pendingInput: null,
        pendingProjectId: null,
        saveStatus: 'unsaved',
        cachedResult: null,
      });
      const cred = await signInAnonymously(auth);
      await initializeSession(cred.user);
      showToast('Started a fresh isolated demo workspace.', 'info');
      navigate('analyzer');
    } catch (err) {
      showToast(mapFirebaseAuthError(err), 'error');
    }
  }, [abortInFlightAnalysis, initializeSession, showToast, navigate]);

  const upgradeDemoWithGoogle = useCallback(async () => {
    const current = auth.currentUser;
    if (!current || !current.isAnonymous) return;
    try {
      const cred = await linkWithPopup(current, googleProvider);
      await hydrateUserProfile(cred.user);
      showToast('Demo workspace upgraded to your permanent Google account!');
    } catch (err) {
      showToast(mapFirebaseAuthError(err), 'error');
    }
  }, [hydrateUserProfile, showToast]);

  const logoutUser = useCallback(async () => {
    abortInFlightAnalysis();
    await signOut(auth);
    setUser(null);
    setProjects([]);
    setNotifications([]);
    setActiveProjectId(null);
    setIntendedRoute(null);
    pendingProjectIdRef.current = null;
    cachedResultRef.current = null;
    persistPendingDraft(null, null);
    setAnalysisState({
      status: 'idle',
      stage: null,
      errorMessage: null,
      errorCode: null,
      pendingInput: null,
      pendingProjectId: null,
      saveStatus: 'unsaved',
      cachedResult: null,
    });
    navigate('landing');
    showToast('You have been signed out securely.', 'info');
  }, [abortInFlightAnalysis, navigate, showToast]);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const verifyResetCode = useCallback(async (oobCode: string) => {
    try {
      return await verifyPasswordResetCode(auth, oobCode);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const completePasswordReset = useCallback(async (oobCode: string, newPassword: string) => {
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email sent. Please check your inbox.');
    } catch (err) {
      showToast(mapFirebaseAuthError(err), 'error');
    }
  }, [showToast]);

  const refreshAuthState = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const fresh = auth.currentUser;
    setFirebaseUser(fresh);
    setUser((prev) => (prev ? { ...prev, emailVerified: fresh.emailVerified } : prev));
    showToast(fresh.emailVerified ? 'Email verified.' : 'Email is still awaiting verification.', 'info');
  }, [showToast]);

  const updateUserProfile = useCallback(
    async (
      patch: Partial<{
        name: string;
        role: UserRole;
        avatarDataUrl: string;
        conflictAlerts: boolean;
        clarificationResponses: boolean;
        onboardingCompleted: boolean;
        themePreference: 'light' | 'dark';
      }>
    ) => {
      const fbUser = auth.currentUser;
      if (!fbUser) return;
      await updateUserProfileDoc(fbUser.uid, patch);
      if (patch.name) {
        await updateProfile(fbUser, { displayName: patch.name.trim() }).catch(() => {});
      }
      if (patch.themePreference) {
        setTheme(patch.themePreference);
      }
      setUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          name: patch.name ?? prev.name,
          role: patch.role ?? prev.role,
          avatarDataUrl: patch.avatarDataUrl ?? prev.avatarDataUrl,
          themePreference: patch.themePreference ?? prev.themePreference,
          onboardingCompleted: patch.onboardingCompleted ?? prev.onboardingCompleted,
          notifications: {
            conflictAlerts: patch.conflictAlerts ?? prev.notifications.conflictAlerts,
            clarificationResponses:
              patch.clarificationResponses ?? prev.notifications.clarificationResponses,
          },
        };
      });
    },
    [setTheme]
  );

  const changeAccountPassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      throw new Error('Password changes require an email/password session.');
    }
    try {
      const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
      await reauthenticateWithCredential(fbUser, cred);
      await updatePassword(fbUser, newPassword);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const requestEmailChange = useCallback(async (currentPassword: string, newEmail: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      throw new Error('Email changes require an email/password session.');
    }
    try {
      const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
      await reauthenticateWithCredential(fbUser, cred);
      await verifyBeforeUpdateEmail(fbUser, newEmail.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const deleteAccountCompletely = useCallback(
    async (currentPassword?: string) => {
      const fbUser = auth.currentUser;
      if (!fbUser) return;
      try {
        if (currentPassword && fbUser.email && fbUser.providerData.some((p) => p.providerId === 'password')) {
          const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
          await reauthenticateWithCredential(fbUser, cred);
        }
        // Never cascade through multiple projects from a stale, paginated UI list.
        const owned = await getDocs(query(collection(db, 'projects'), where('ownerId', '==', fbUser.uid), limit(1)));
        if (!owned.empty) {
          throw new Error('You still own projects. Account deletion is unavailable while those records exist.');
        }
        await deleteDoc(doc(db, 'profiles', fbUser.uid));
        await deleteUser(fbUser);
        setUser(null);
        setProjects([]);
        setNotifications([]);
        navigate('landing');
        showToast('Your account has been deleted.', 'info');
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [projects, navigate, showToast]
  );

  // ─── Legacy Local Drafts Import ────────────────────────────────────────────

  const importLegacyDrafts = useCallback(async (): Promise<number> => {
    const fbUser = auth.currentUser;
    if (!fbUser) return 0;
    const drafts = readLegacyLocalDrafts();
    let imported = 0;
    for (const d of drafts) {
      try {
        await createFullProject(fbUser.uid, user?.name || fbUser.displayName || 'Owner', {
          name: String(d.name || 'Imported Draft'),
          type: (d.type as ProjectType) || 'Website Development',
          senderName: String(d.senderName || 'Client Stakeholder'),
          clientEmail: typeof d.clientEmail === 'string' ? d.clientEmail : '',
          clientMessage: String(d.clientMessage || ''),
          status: 'In Review',
          requirements: Array.isArray(d.requirements) ? (d.requirements as RequirementItem[]) : [],
          clarifications: Array.isArray(d.clarifications) ? (d.clarifications as ClarificationQuestion[]) : [],
          scenarios: Array.isArray(d.scenarios) ? (d.scenarios as IntentScenario[]) : [],
          briefSections: Array.isArray(d.briefSections) ? (d.briefSections as BriefSection[]) : [],
          isDemo: Boolean(fbUser.isAnonymous),
        });
        imported += 1;
      } catch {
        // Continue importing remaining drafts
      }
    }
    if (imported > 0) {
      try {
        localStorage.removeItem(LEGACY_PROJECTS_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setLegacyDraftCount(0);
      await reloadProjects();
      showToast(`Imported ${imported} local draft${imported === 1 ? '' : 's'} into your account.`);
    }
    return imported;
  }, [user?.name, reloadProjects, showToast]);

  const dismissLegacyDrafts = useCallback(() => {
    try {
      localStorage.removeItem(LEGACY_PROJECTS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setLegacyDraftCount(0);
  }, []);

  // ─── Active Project Helper ─────────────────────────────────────────────────

  const activeProject = useMemo<ProjectRecord | null>(() => {
    if (projects.length === 0) return null;
    return projects.find((p) => p.id === activeProjectId) || projects[0] || null;
  }, [projects, activeProjectId]);

  const openProject = useCallback(
    (id: string, targetRoute: RouteId = 'analysis') => {
      setActiveProjectId(id);
      navigate(targetRoute);
    },
    [navigate]
  );

  // Sync derived status quietly when local mutations alter requirements/decisions
  const syncDerivedStatus = useCallback(async (proj: ProjectRecord) => {
    const nextStatus = deriveProjectStatus(proj);
    if (nextStatus !== proj.status) {
      await updateProjectFields(proj.id, { status: nextStatus }).catch(() => {});
    }
  }, []);

  // ─── Gemini Analysis (Two-Phase Draft + Authenticated Server-Side AI) ────

  const runAnalysisRequest = useCallback(
    async (input: PendingAnalysisInput) => {
      const fbUser = await waitForAuthReady();
      if (!fbUser) {
        persistPendingDraft(input, pendingProjectIdRef.current);
        setIntendedRoute('analyzer');
        setAnalysisState((prev) => ({
          ...prev,
          status: 'error',
          stage: null,
          errorCode: 'AUTH_REQUIRED',
          errorMessage: 'Please sign in before analyzing your request.',
          pendingInput: input,
          saveStatus: 'local',
        }));
        navigate('login');
        return;
      }
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const currentRequestId = ++requestIdRef.current;
      let didTimeout = false;

      const sig = inputSignature(input);
      const localSaved = persistPendingDraft(input, pendingProjectIdRef.current);
      let activeDraftId = pendingProjectIdRef.current;
      let draftSaveStatus: 'cloud' | 'local' | 'unsaved' = localSaved ? 'local' : 'unsaved';

      // Clear cached result if input changed
      if (cachedResultRef.current && cachedResultRef.current.signature !== sig) {
        cachedResultRef.current = null;
      }

      const defaultTitle = input.title.trim() || 'Untitled Project Draft';
      const defaultType = (
        input.projectType !== 'auto' ? input.projectType : 'Website Development'
      ) as ProjectType;

      timeoutRef.current = window.setTimeout(() => {
        if (requestIdRef.current === currentRequestId) {
          didTimeout = true;
          controller.abort();
        }
      }, ANALYSIS_TIMEOUT_MS);

      setAnalysisState({
        status: 'processing',
        stage: 'saving_draft',
        errorMessage: null,
        errorCode: null,
        pendingInput: input,
        pendingProjectId: activeDraftId,
        saveStatus: activeDraftId ? 'cloud' : draftSaveStatus,
        cachedResult: cachedResultRef.current?.result || null,
      });
      navigate('processing');

      try {
        // Phase 1: Ensure draft project exists in Firestore so retries reuse the same record.
        if (activeDraftId) {
          try {
            await updateProjectAnalysisState(activeDraftId, {
              name: defaultTitle,
              type: defaultType,
              clientMessage: input.message.trim(),
              analysisStatus: 'analyzing',
              lastErrorCode: '',
            });
            draftSaveStatus = 'cloud';
          } catch (draftErr) {
            const classified = classifyAppError(draftErr, '', OperationType.UPDATE);
            if (classified.code === 'PROJECT_NOT_FOUND') {
              activeDraftId = null;
              pendingProjectIdRef.current = null;
            } else {
              throw draftErr;
            }
          }
        }

        if (!activeDraftId) {
          activeDraftId = await createDraftProject(
            fbUser.uid,
            user?.name || fbUser.displayName || 'Project Owner',
            {
              name: defaultTitle,
              type: defaultType,
              clientMessage: input.message.trim(),
              analysisStatus: 'analyzing',
              isDemo: Boolean(fbUser.isAnonymous),
            }
          );
          pendingProjectIdRef.current = activeDraftId;
          draftSaveStatus = 'cloud';
          persistPendingDraft(input, activeDraftId);
        }

        if (requestIdRef.current !== currentRequestId || controller.signal.aborted) {
          return;
        }

        // Phase 2: Call Gemini backend via authenticatedFetch (reuses cachedResult on save-only retry)
        let r: AnalysisResultPayload | null =
          cachedResultRef.current?.signature === sig ? cachedResultRef.current.result : null;

        if (!r) {
          setAnalysisState((prev) => ({
            ...prev,
            stage: 'analyzing',
            pendingProjectId: activeDraftId,
            saveStatus: draftSaveStatus,
          }));

          const res = await authenticatedFetch(
            `/api/projects/${encodeURIComponent(activeDraftId)}/analyze`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal: controller.signal,
              body: JSON.stringify({
                projectId: activeDraftId,
                title: input.title.trim(),
                projectType: input.projectType,
                message: input.message.trim(),
              }),
            }
          );

          if (requestIdRef.current !== currentRequestId || controller.signal.aborted) {
            return;
          }

          if (!res.ok) {
            throw await parseApiErrorResponse(res, `Analysis request failed (${res.status}).`);
          }

          const data = (await res.json().catch(() => ({}))) as { result?: AnalysisResultPayload };
          if (!data?.result) {
            throw new AppApiError(
              'The analysis service returned an incomplete response. Please retry.',
              502,
              'ANALYSIS_GENERATION_FAILED'
            );
          }

          r = data.result;
          cachedResultRef.current = { signature: sig, result: r };
        }

        if (requestIdRef.current !== currentRequestId || controller.signal.aborted) {
          return;
        }

        // Phase 3: Save structured analysis results atomically with deterministic IDs
        setAnalysisState((prev) => ({
          ...prev,
          stage: 'saving_results',
          pendingProjectId: activeDraftId,
          saveStatus: draftSaveStatus,
          cachedResult: r,
        }));

        const requirements: RequirementItem[] = (Array.isArray(r.requirements) ? r.requirements : []).map(
          (req: Partial<RequirementItem>, idx: number) => ({
            id: `req-${idx}`,
            title: req.title || `Requirement ${idx + 1}`,
            classification: (req.classification || 'unclear') as RequirementClassification,
            category: req.category || 'Features',
            quote: req.quote || '',
            evidenceContext: req.evidenceContext || '',
            explanation: req.explanation || '',
            needsReview: Boolean(req.needsReview),
            sortOrder: idx,
            ...(typeof req.sourceStart === 'number' ? { sourceStart: req.sourceStart } : {}),
            ...(typeof req.sourceEnd === 'number' ? { sourceEnd: req.sourceEnd } : {}),
            origin: 'ai',
            ...(typeof req.domainCategory === 'string' && req.domainCategory
              ? { domainCategory: req.domainCategory }
              : {}),
          })
        );

        const clarifications: ClarificationQuestion[] = (
          Array.isArray(r.clarifications) ? r.clarifications : []
        ).map((q: Partial<ClarificationQuestion>, idx: number) => ({
          id: `q-${idx}`,
          priority: q.priority || 'medium',
          question: q.question || '',
          relatedReq: q.relatedReq || 'General Scope',
          reason: q.reason || '',
          answer: '',
          answered: false,
          selected: false,
          sortOrder: idx,
        }));

        const scenarios: IntentScenario[] = (Array.isArray(r.scenarios) ? r.scenarios : []).map(
          (s: Partial<IntentScenario>, idx: number) => ({
            id: `sc-${idx}`,
            category: s.category || 'Workflow · Alignment',
            quote: s.quote || '',
            question: s.question || '',
            options: Array.isArray(s.options) ? s.options : [],
            scopeImplications: s.scopeImplications || '',
            clientSubmitted: false,
            devSubmitted: false,
            revealed: false,
            clientAnswer: null,
            devAnswer: null,
            sortOrder: idx,
          })
        );

        const briefSections: BriefSection[] = (
          Array.isArray(r.briefSections) ? r.briefSections : []
        ).map((sec: Partial<BriefSection>, idx: number) => ({
          id: `sec-${idx + 1}`,
          title: sec.title || `Section ${idx + 1}`,
          provenance: sec.provenance || 'tbc',
          evidence: sec.evidence || '',
          body: sec.body || '',
          isChecklist: Boolean(sec.isChecklist || (Array.isArray(sec.checklist) && sec.checklist.length > 0)),
          checklist: Array.isArray(sec.checklist)
            ? sec.checklist.map((item, cIdx) => ({
                id: `deliv-${idx}-${cIdx}`,
                text: item.text || `Deliverable ${cIdx + 1}`,
                checked: false,
              }))
            : [],
        }));

        const projectName = input.title.trim() || r.projectName || 'Untitled Project Brief';
        const projectType = (
          input.projectType !== 'auto' ? input.projectType : r.detectedType || 'Website Development'
        ) as ProjectType;

        await saveProjectAnalysisResults(activeDraftId, fbUser.uid, {
          name: projectName,
          type: projectType,
          senderName: r.senderName || 'Client Stakeholder',
          clientMessage: input.message.trim(),
          status: 'In Review',
          requirements,
          clarifications,
          scenarios,
          briefSections,
        });

        await createNotification({
          userId: fbUser.uid,
          projectId: activeDraftId,
          type: 'analysis_complete',
          title: 'Requirement analysis complete',
          message: `"${projectName}" extracted ${requirements.length} requirements and ${clarifications.length} clarification questions.`,
          targetRoute: 'analysis',
        }).catch(() => {});

        if (timeoutRef.current !== null) {
          window.clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        abortControllerRef.current = null;
        inFlightRef.current = false;

        cachedResultRef.current = null;
        pendingProjectIdRef.current = null;
        persistPendingDraft(null, null);

        await Promise.all([reloadProjects(), reloadNotifications()]);
        setActiveProjectId(activeDraftId);
        setAnalysisState({
          status: 'idle',
          stage: null,
          errorMessage: null,
          errorCode: null,
          pendingInput: null,
          pendingProjectId: null,
          saveStatus: 'cloud',
          cachedResult: null,
        });
        showToast('Analysis complete and saved to cloud.');
        navigate('analysis');
      } catch (err: unknown) {
        if (requestIdRef.current !== currentRequestId) return;
        if (timeoutRef.current !== null) {
          window.clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        abortControllerRef.current = null;
        inFlightRef.current = false;

        if (didTimeout) {
          if (activeDraftId) {
            void updateProjectAnalysisState(activeDraftId, {
              analysisStatus: 'failed',
              lastErrorCode: 'NETWORK_ERROR',
            }).catch(() => {});
          }
          setAnalysisState({
            status: 'error',
            stage: null,
            errorCode: 'NETWORK_ERROR',
            errorMessage: 'The analysis request timed out. Your original input is preserved — please retry.',
            pendingInput: input,
            pendingProjectId: activeDraftId,
            saveStatus: activeDraftId ? 'cloud' : draftSaveStatus,
            cachedResult: cachedResultRef.current?.result || null,
          });
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') return;

        const classified = classifyAppError(err, 'Unable to complete AI analysis.');
        logSafeDiagnostic('analysis-workflow-failed', {
          code: classified.code,
          path: activeDraftId ? `projects/${activeDraftId}` : 'projects',
          requestId: classified.requestId,
        });

        if (activeDraftId) {
          void updateProjectAnalysisState(activeDraftId, {
            analysisStatus: 'failed',
            lastErrorCode: classified.code,
          }).catch(() => {});
        }

        const hasCached = Boolean(cachedResultRef.current?.signature === sig && cachedResultRef.current?.result);
        const displayMessage =
          hasCached && classified.code === 'FIRESTORE_WRITE_DENIED'
            ? 'AI analysis finished, but saving results to the database was denied. Your generated results are preserved here — retry saving once permissions are resolved.'
            : classified.message;

        setAnalysisState({
          status: 'error',
          stage: null,
          errorCode: hasCached && classified.code === 'ANALYSIS_GENERATION_FAILED' ? 'ANALYSIS_SAVE_FAILED' : classified.code,
          errorMessage: displayMessage,
          pendingInput: input,
          pendingProjectId: activeDraftId,
          saveStatus: draftSaveStatus,
          cachedResult: hasCached ? cachedResultRef.current!.result : null,
        });
      }
    },
    [navigate, showToast, reloadProjects, reloadNotifications, user?.name]
  );

  const startAnalysis = useCallback(
    async (input: PendingAnalysisInput) => {
      await runAnalysisRequest(input);
    },
    [runAnalysisRequest]
  );

  const retryAnalysis = useCallback(async () => {
    if (inFlightRef.current) return;
    if (analysisState.pendingInput) await runAnalysisRequest(analysisState.pendingInput);
    else navigate('analyzer');
  }, [analysisState.pendingInput, runAnalysisRequest, navigate]);

  const cancelAnalysis = useCallback(() => {
    if (!inFlightRef.current) return;
    abortInFlightAnalysis();
    setAnalysisState((prev) => ({
      ...prev,
      status: 'error',
      stage: null,
      errorCode: null,
      errorMessage: 'Analysis was cancelled. Your original request is preserved below.',
    }));
  }, [abortInFlightAnalysis]);

  const clearAnalysisError = useCallback((resetDraft = false) => {
    if (resetDraft) {
      cachedResultRef.current = null;
      pendingProjectIdRef.current = null;
      persistPendingDraft(null, null);
      setAnalysisState({
        status: 'idle',
        stage: null,
        errorMessage: null,
        errorCode: null,
        pendingInput: null,
        pendingProjectId: null,
        saveStatus: 'unsaved',
        cachedResult: null,
      });
      return;
    }
    setAnalysisState((prev) => ({
      ...prev,
      status: 'idle',
      stage: null,
      errorMessage: null,
      errorCode: null,
    }));
  }, []);

  // ─── Project CRUD ──────────────────────────────────────────────────────────

  const renameProject = useCallback(
    async (projectId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      await updateProjectFields(projectId, { name: trimmed });
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, name: trimmed, updatedAt: Date.now(), updatedLabel: 'Updated just now' } : p
        )
      );
      showToast('Project renamed.');
    },
    [showToast]
  );

  const duplicateProject = useCallback(
    async (projectId: string) => {
      const fbUser = auth.currentUser;
      const source = projects.find((p) => p.id === projectId);
      if (!fbUser || !source) return;
      const newId = await createFullProject(fbUser.uid, user?.name || 'Owner', {
        name: `${source.name} (Copy)`,
        type: source.type,
        senderName: source.senderName,
        clientEmail: source.clientEmail,
        clientMessage: source.clientMessage,
        status: 'In Review',
        requirements: source.requirements,
        clarifications: source.clarifications.map((q) => ({ ...q, answer: '', answered: false })),
        scenarios: source.scenarios.map((s) => ({
          ...s,
          clientSubmitted: false,
          devSubmitted: false,
          revealed: false,
          clientAnswer: null,
          devAnswer: null,
        })),
        briefSections: source.briefSections,
        isDemo: Boolean(fbUser.isAnonymous),
      });
      await reloadProjects();
      setActiveProjectId(newId);
      showToast('Project duplicated.');
    },
    [projects, user?.name, reloadProjects, showToast]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      await deleteProjectTree(projectId);
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId);
        if (activeProjectId === projectId) {
          setActiveProjectId(next[0]?.id || null);
        }
        return next;
      });
      showToast('Project deleted permanently.', 'info');
    },
    [activeProjectId, showToast]
  );

  // ─── Requirements ──────────────────────────────────────────────────────────

  const updateRequirementClassification = useCallback(
    async (reqId: string, classification: RequirementClassification) => {
      if (!activeProject) return;
      const target = activeProject.requirements.find((r) => r.id === reqId);
      if (!target) return;
      if(classification==='confirmed' && target.classification!=='confirmed' && (target.classification==='unclear' || target.classification==='missing' || !target.quote?.trim())){
        showToast('Resolve this decision with an answer in Dependency Map first.','error');return;
      }
      const updated = { ...target, classification };
      await upsertRequirement(activeProject.id, activeProject.ownerId, updated, false);
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          const nextProj = {
            ...p,
            requirements: p.requirements.map((r) => (r.id === reqId ? updated : r)),
            updatedAt: Date.now(),
            updatedLabel: 'Updated just now',
          };
          void syncDerivedStatus(nextProj);
          return { ...nextProj, status: deriveProjectStatus(nextProj) };
        })
      );
      showToast('Requirement updated.');
    },
    [activeProject, syncDerivedStatus, showToast]
  );

  const updateRequirementText = useCallback(
    async (
      reqId: string,
      patch: Partial<Pick<RequirementItem, 'title' | 'explanation' | 'category' | 'needsReview'>>
    ) => {
      if (!activeProject) return;
      const target = activeProject.requirements.find((r) => r.id === reqId);
      if (!target) return;
      const updated = { ...target, ...patch };
      await upsertRequirement(activeProject.id, activeProject.ownerId, updated, false);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, requirements: p.requirements.map((r) => (r.id === reqId ? updated : r)) }
            : p
        )
      );
    },
    [activeProject]
  );

  const addCustomRequirement = useCallback(
    async (req: Omit<RequirementItem, 'id'>) => {
      if (!activeProject) return;
      const newReq: RequirementItem = {
        ...req,
        id: generateSafeId('req'),
        sortOrder: activeProject.requirements.length,
      };
      await upsertRequirement(activeProject.id, activeProject.ownerId, newReq, true);
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          const nextProj = { ...p, requirements: [...p.requirements, newReq] };
          void syncDerivedStatus(nextProj);
          return { ...nextProj, status: deriveProjectStatus(nextProj) };
        })
      );
      showToast('Requirement added.');
    },
    [activeProject, syncDerivedStatus, showToast]
  );

  const deleteRequirement = useCallback(
    async (reqId: string) => {
      if (!activeProject) return;
      await removeRequirement(activeProject.id, reqId);
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          const nextProj = { ...p, requirements: p.requirements.filter((r) => r.id !== reqId) };
          void syncDerivedStatus(nextProj);
          return { ...nextProj, status: deriveProjectStatus(nextProj) };
        })
      );
      showToast('Requirement deleted.', 'info');
    },
    [activeProject, syncDerivedStatus, showToast]
  );

  // ─── Clarifications ────────────────────────────────────────────────────────

  const answerClarification = useCallback(
    async (qId: string, answer: string) => {
      const fbUser = auth.currentUser;
      if (!activeProject || !fbUser) return;
      const trimmed = answer.trim();
      if (!trimmed) return;
      const isOwner = activeProject.ownerId === fbUser.uid;
      if (isOwner) {
        const target = activeProject.clarifications.find((q) => q.id === qId);
        if (!target) return;
        await upsertClarification(
          activeProject.id,
          activeProject.ownerId,
          { ...target, answer: trimmed, answered: true, answeredByUid: fbUser.uid },
          false
        );
      } else {
        await answerClarificationAsMember(activeProject.id, qId, trimmed, true, fbUser.uid);
        await createNotification({
          userId: activeProject.ownerId,
          projectId: activeProject.id,
          type: 'clarification_answered',
          title: 'Clarification question answered',
          message: `A stakeholder answered a question on "${activeProject.name}".`,
          targetRoute: 'clarification',
        }).catch(() => {});
      }
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                clarifications: p.clarifications.map((q) =>
                  q.id === qId ? { ...q, answer: trimmed, answered: true, answeredByUid: fbUser.uid } : q
                ),
              }
            : p
        )
      );
      showToast('Answer saved.');
    },
    [activeProject, showToast]
  );

  const reopenClarification = useCallback(
    async (qId: string) => {
      if (!activeProject) return;
      const target = activeProject.clarifications.find((q) => q.id === qId);
      if (!target) return;
      await upsertClarification(activeProject.id, activeProject.ownerId, { ...target, answered: false }, false);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                clarifications: p.clarifications.map((q) => (q.id === qId ? { ...q, answered: false } : q)),
              }
            : p
        )
      );
      showToast('Question reopened.', 'info');
    },
    [activeProject, showToast]
  );

  const editClarification = useCallback(
    async (
      qId: string,
      patch: Partial<Pick<ClarificationQuestion, 'question' | 'priority' | 'reason' | 'selected'>>
    ) => {
      if (!activeProject) return;
      const target = activeProject.clarifications.find((q) => q.id === qId);
      if (!target) return;
      const updated = { ...target, ...patch };
      await upsertClarification(activeProject.id, activeProject.ownerId, updated, false);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, clarifications: p.clarifications.map((q) => (q.id === qId ? updated : q)) }
            : p
        )
      );
    },
    [activeProject]
  );

  const deleteClarification = useCallback(
    async (qId: string) => {
      if (!activeProject) return;
      await removeClarification(activeProject.id, qId);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, clarifications: p.clarifications.filter((q) => q.id !== qId) }
            : p
        )
      );
      showToast('Clarification question deleted.', 'info');
    },
    [activeProject, showToast]
  );

  const moveClarification = useCallback(
    async (qId: string, dir: -1 | 1) => {
      if (!activeProject) return;
      const list = [...activeProject.clarifications];
      const idx = list.findIndex((q) => q.id === qId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return;
      const [item] = list.splice(idx, 1);
      list.splice(targetIdx, 0, item);
      const reindexed = list.map((q, i) => ({ ...q, sortOrder: i }));
      await Promise.all([
        upsertClarification(activeProject.id, activeProject.ownerId, reindexed[idx], false),
        upsertClarification(activeProject.id, activeProject.ownerId, reindexed[targetIdx], false),
      ]);
      setProjects((prev) =>
        prev.map((p) => (p.id === activeProject.id ? { ...p, clarifications: reindexed } : p))
      );
    },
    [activeProject]
  );

  const addCustomClarification = useCallback(
    async (item: Omit<ClarificationQuestion, 'id' | 'answer' | 'answered'>) => {
      if (!activeProject) return;
      const created: ClarificationQuestion = {
        ...item,
        id: generateSafeId('q'),
        answer: '',
        answered: false,
        answeredByUid: '',
        selected: false,
        sortOrder: 0,
      };
      await upsertClarification(activeProject.id, activeProject.ownerId, created, true);
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, clarifications: [created, ...p.clarifications] } : p
        )
      );
      showToast('Clarification question added.');
    },
    [activeProject, showToast]
  );

  // ─── IntentTwin & Decisions ────────────────────────────────────────────────

  const createScenario = useCallback(
    async (input: {
      category: string;
      quote: string;
      question: string;
      options: IntentScenario['options'];
      scopeImplications: string;
    }) => {
      if (!activeProject) return;
      await createScenarioDoc(activeProject.id, activeProject.ownerId, {
        ...input,
        sortOrder: activeProject.scenarios.length,
      });
      await reloadProjects();
      showToast('IntentTwin scenario created.');
    },
    [activeProject, reloadProjects, showToast]
  );

  const submitScenarioResponse = useCallback(
    async (scenarioId: string, role: 'client' | 'developer', optionId: string, note = '') => {
      const fbUser = auth.currentUser;
      if (!activeProject || !fbUser) return;
      const scenario = activeProject.scenarios.find((s) => s.id === scenarioId);
      if (!scenario) return;
      const otherSubmitted = role === 'client' ? scenario.devSubmitted : scenario.clientSubmitted;
      await submitBlindResponse(
        activeProject.id,
        scenarioId,
        role,
        fbUser.uid,
        optionId,
        note,
        otherSubmitted
      );
      if (otherSubmitted) {
        await createNotification({
          userId: activeProject.ownerId,
          projectId: activeProject.id,
          type: 'response_submitted',
          title: 'IntentTwin comparison revealed',
          message: `Both perspectives are submitted for "${scenario.category}" on ${activeProject.name}.`,
          targetRoute: 'intenttwin',
        }).catch(() => {});
      }
      await reloadProjects();
      await reloadNotifications();
      showToast(
        otherSubmitted
          ? 'Both perspectives submitted — comparison revealed.'
          : 'Your response is sealed until the other stakeholder submits.'
      );
    },
    [activeProject, reloadProjects, reloadNotifications, showToast]
  );

  const saveScenarioDecision = useCallback(
    async (
      scenarioId: string,
      proposal: { proposedDecision: string; givenText: string; whenText: string; thenText: string }
    ): Promise<DecisionRecord | null> => {
      if (!activeProject) return null;
      const scenario = activeProject.scenarios.find((s) => s.id === scenarioId);
      if (!scenario) return null;
      const saved = await saveDecisionProposal(
        activeProject.id,
        activeProject.ownerId,
        scenarioId,
        scenario.decision,
        proposal
      );
      await reloadProjects();
      showToast(
        saved.version > 1
          ? `Resolution updated (v${saved.version}). Both roles must re-approve.`
          : 'Shared resolution saved and awaiting stakeholder approval.'
      );
      return saved;
    },
    [activeProject, reloadProjects, showToast]
  );

  const approveScenarioDecision = useCallback(
    async (scenarioId: string, role: 'client' | 'developer') => {
      const fbUser = auth.currentUser;
      if (!activeProject || !fbUser) return;
      const scenario = activeProject.scenarios.find((s) => s.id === scenarioId);
      if (!scenario?.decision) {
        showToast('Save a proposed resolution before approving.', 'error');
        return;
      }
      await approveDecisionAsRole(activeProject.id, scenario.decision, role, fbUser.uid);
      await createNotification({
        userId: activeProject.ownerId,
        projectId: activeProject.id,
        type: 'decision_approved',
        title: `${role === 'client' ? 'Client' : 'Developer'} approved decision`,
        message: `Approval recorded for v${scenario.decision.version} on "${activeProject.name}".`,
        targetRoute: 'conflicts',
      }).catch(() => {});
      await reloadProjects();
      await reloadNotifications();
      showToast('Approval recorded.');
    },
    [activeProject, reloadProjects, reloadNotifications, showToast]
  );

  // ─── Invitations ───────────────────────────────────────────────────────────

  const loadProjectInvitations = useCallback(async (projectId: string) => {
    const fbUser = auth.currentUser;
    if (!fbUser) return [];
    return fetchOwnerInvitations(fbUser.uid, projectId);
  }, []);

  const createProjectInvite = useCallback(
    async (projectId: string, role: 'client' | 'developer', invitedEmail: string) => {
      const fbUser = auth.currentUser;
      const proj = projects.find((p) => p.id === projectId);
      if (!fbUser || !proj) throw new Error('Project not found.');
      const inv = await createInvitation(projectId, proj.name, fbUser.uid, role, invitedEmail);
      await createNotification({
        userId: fbUser.uid,
        projectId,
        type: 'invite_created',
        title: 'Stakeholder invitation created',
        message: `Created an expiring ${role} invite link for "${proj.name}".`,
        targetRoute: 'intenttwin',
      }).catch(() => {});
      await reloadNotifications();
      return inv;
    },
    [projects, reloadNotifications]
  );

  const revokeProjectInvite = useCallback(
    async (token: string) => {
      await revokeInvitation(token);
      showToast('Invitation link revoked.', 'info');
    },
    [showToast]
  );

  const lookupInvite = useCallback(async (token: string) => {
    return getInvitationByToken(token);
  }, []);

  const acceptProjectInvite = useCallback(
    async (invite: InvitationRecord) => {
      const fbUser = auth.currentUser;
      if (!fbUser) throw new Error('Please sign in first.');
      await acceptInvitation(
        invite,
        fbUser.uid,
        user?.name || fbUser.displayName || fbUser.email || 'Stakeholder'
      );
      await reloadProjects();
      setActiveProjectId(invite.projectId);
      showToast(`Joined "${invite.projectName}" as ${invite.role}.`);
      navigate('intenttwin');
    },
    [user?.name, reloadProjects, navigate, showToast]
  );

  // ─── Brief & Deliverables ──────────────────────────────────────────────────

  const saveBriefChanges = useCallback(
    async (title: string, sections: BriefSection[], label?: string): Promise<boolean> => {
      const fbUser = auth.currentUser;
      if (!activeProject || !fbUser) return false;
      setBriefSaveState('saving');
      setBriefSaveError(null);
      try {
        const nextVersion = (activeProject.briefVersion || 1) + 1;
        await saveBriefDocument(activeProject.id, activeProject.ownerId, fbUser.uid, title, sections, nextVersion);
        if (title.trim() !== activeProject.name) {
          await updateProjectFields(activeProject.id, { name: title.trim() });
        }
        if (label) {
          await saveBriefVersionSnapshot(
            activeProject.id,
            activeProject.ownerId,
            fbUser.uid,
            nextVersion,
            label,
            title,
            sections
          );
        }
        setProjects((prev) =>
          prev.map((p) =>
            p.id === activeProject.id
              ? {
                  ...p,
                  name: title.trim() || p.name,
                  briefSections: sections,
                  briefVersion: nextVersion,
                  briefUpdatedAt: Date.now(),
                  updatedAt: Date.now(),
                  updatedLabel: 'Updated just now',
                }
              : p
          )
        );
        setBriefSaveState('saved');
        return true;
      } catch (err) {
        setBriefSaveState('error');
        setBriefSaveError(parseFriendlyError(err, 'Unable to save brief changes to the database.'));
        return false;
      }
    },
    [activeProject]
  );

  const loadBriefVersions = useCallback(async (projectId: string) => {
    return fetchBriefVersions(projectId);
  }, []);

  const restoreBriefVersion = useCallback(
    async (version: BriefVersionRecord): Promise<boolean> => {
      const ok = await saveBriefChanges(version.title, version.sections, `Restored from v${version.version}`);
      if (ok) showToast(`Brief restored to version ${version.version}.`);
      return ok;
    },
    [saveBriefChanges, showToast]
  );

  const toggleDeliverable = useCallback(
    async (deliverableId: string, checked: boolean) => {
      if (!activeProject) return;
      await toggleDeliverableChecked(activeProject.id, deliverableId, checked);
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          return {
            ...p,
            deliverables: p.deliverables.map((d) => (d.id === deliverableId ? { ...d, checked } : d)),
            briefSections: p.briefSections.map((sec) => ({
              ...sec,
              checklist: (sec.checklist || []).map((item) =>
                item.id === deliverableId ? { ...item, checked } : item
              ),
            })),
          };
        })
      );
    },
    [activeProject]
  );

  const addDeliverable = useCallback(
    async (sectionId: string, text: string) => {
      if (!activeProject || !text.trim()) return;
      const item = await addDeliverableItem(
        activeProject.id,
        activeProject.ownerId,
        sectionId,
        text.trim(),
        activeProject.deliverables.length
      );
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProject.id) return p;
          return {
            ...p,
            deliverables: [...p.deliverables, item],
            briefSections: p.briefSections.map((sec) =>
              sec.id === sectionId
                ? { ...sec, isChecklist: true, checklist: [...(sec.checklist || []), item] }
                : sec
            ),
          };
        })
      );
      showToast('Deliverable added.');
    },
    [activeProject, showToast]
  );

  // ─── Notifications ─────────────────────────────────────────────────────────

  const markNotifRead = useCallback(async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotifsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    await markAllNotificationsRead(unreadIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read.', 'info');
  }, [notifications, showToast]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: AppContextValue = {
    route,
    routeParams,
    navigate,
    requireAuthNavigate,
    intendedRoute,
    authReady,
    firebaseUser,
    user,
    demoBusy, demoError,
    isAuthenticated: Boolean(firebaseUser && user?.uid === firebaseUser.uid),
    isDemoSession: Boolean(firebaseUser?.isAnonymous),
    enterDemoWorkspace,
    startNewDemoSession,
    upgradeDemoWithGoogle,
    loginWithEmail,
    signupWithEmail,
    loginWithGoogle,
    logoutUser,
    requestPasswordReset,
    verifyResetCode,
    completePasswordReset,
    resendVerificationEmail,
    refreshAuthState,
    updateUserProfile,
    changeAccountPassword,
    requestEmailChange,
    deleteAccountCompletely,
    projects,
    projectsLoading,
    projectsError,
    reloadProjects,
    activeProjectId: activeProject?.id || null,
    activeProject,
    activeScenarioId,
    setActiveScenarioId,
    openProject,
    legacyDraftCount,
    importLegacyDrafts,
    dismissLegacyDrafts,
    notifications,
    unreadCount,
    reloadNotifications,
    markNotifRead,
    markAllNotifsRead,
    toast,
    showToast,
    clearToast,
    analysisState,
    startAnalysis,
    retryAnalysis,
    cancelAnalysis,
    clearAnalysisError,
    renameProject,
    duplicateProject,
    deleteProject,
    updateRequirementClassification,
    updateRequirementText,
    addCustomRequirement,
    deleteRequirement,
    answerClarification,
    reopenClarification,
    editClarification,
    deleteClarification,
    moveClarification,
    addCustomClarification,
    createScenario,
    submitScenarioResponse,
    saveScenarioDecision,
    approveScenarioDecision,
    loadProjectInvitations,
    createProjectInvite,
    revokeProjectInvite,
    lookupInvite,
    acceptProjectInvite,
    briefSaveState,
    briefSaveError,
    saveBriefChanges,
    loadBriefVersions,
    restoreBriefVersion,
    toggleDeliverable,
    addDeliverable,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
