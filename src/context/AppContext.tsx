import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_USER, SEED_PROJECTS, deriveProjectStatus } from '../data/seed';
import type {
  BriefSection,
  ClarificationQuestion,
  IntentScenario,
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

const STORAGE_PROJECTS_KEY = 'briefready_projects_v1';
const STORAGE_USER_KEY = 'briefready_user_v1';
const STORAGE_ACTIVE_PROJECT_KEY = 'briefready_active_project_v1';

const VALID_ROUTES: RouteId[] = [
  'landing',
  'login',
  'signup',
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
  'history',
  'project-details',
  'settings',
];

function getInitialRoute(): RouteId {
  const hash = window.location.hash.replace(/^#\/?/, '').trim() as RouteId;
  return VALID_ROUTES.includes(hash) ? hash : 'landing';
}

function loadProjects(): ProjectRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (!raw) return SEED_PROJECTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return SEED_PROJECTS;
  } catch {
    return SEED_PROJECTS;
  }
}

function loadUser(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (!raw) return DEFAULT_USER;
    return { ...DEFAULT_USER, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_USER;
  }
}

interface AnalysisState {
  status: 'idle' | 'processing' | 'error';
  errorMessage: string | null;
  pendingInput: PendingAnalysisInput | null;
}

interface AppContextValue {
  route: RouteId;
  navigate: (next: RouteId) => void;
  user: UserProfile;
  projects: ProjectRecord[];
  activeProjectId: string;
  activeProject: ProjectRecord;
  activeScenarioId: string | null;
  setActiveScenarioId: (id: string | null) => void;
  setActiveProjectId: (id: string) => void;
  openProject: (id: string, targetRoute?: RouteId) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  clearToast: () => void;

  // Auth & User
  loginUser: (email: string) => void;
  signupUser: (name: string, email: string) => void;
  continueAsGuest: () => void;
  logoutUser: () => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  setUserRole: (role: UserRole) => void;
  deleteAccountAndReset: () => void;

  // Analysis
  analysisState: AnalysisState;
  startAnalysis: (input: PendingAnalysisInput) => Promise<void>;
  retryAnalysis: () => Promise<void>;
  clearAnalysisError: () => void;

  // Project mutations
  updateProject: (projectId: string, updater: (prev: ProjectRecord) => ProjectRecord) => void;
  renameProject: (projectId: string, newName: string) => void;
  duplicateProject: (projectId: string) => void;
  deleteProject: (projectId: string) => void;
  resetDemoProjects: () => void;

  // Requirement / Clarification / IntentTwin / Brief helpers
  updateRequirementClassification: (reqId: string, classification: RequirementClassification) => void;
  addCustomRequirement: (req: Omit<RequirementItem, 'id'>) => void;
  answerClarification: (qId: string, answer: string) => void;
  reopenClarification: (qId: string) => void;
  toggleClarificationSelect: (qId: string) => void;
  addCustomClarification: (item: Omit<ClarificationQuestion, 'id' | 'answer' | 'answered'>) => void;
  submitScenarioTurn: (scenarioId: string, role: 'client' | 'dev', optionId: string) => void;
  revealScenario: (scenarioId: string) => void;
  resetScenario: (scenarioId: string) => void;
  updateScenarioResolution: (scenarioId: string, patch: Partial<IntentScenario>) => void;
  updateBriefSections: (sections: BriefSection[]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<RouteId>(getInitialRoute);
  const [projects, setProjects] = useState<ProjectRecord[]>(loadProjects);
  const [user, setUser] = useState<UserProfile>(loadUser);
  const [activeProjectId, setActiveProjectIdState] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_ACTIVE_PROJECT_KEY);
    return saved || SEED_PROJECTS[0].id;
  });
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [analysisState, setAnalysisState] = useState<AnalysisState>({
    status: 'idle',
    errorMessage: null,
    pendingInput: null,
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_ACTIVE_PROJECT_KEY, activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(getInitialRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 4000);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const navigate = useCallback((next: RouteId) => {
    setRoute(next);
    const nextHash = next === 'landing' ? '#/' : `#/${next}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0] || SEED_PROJECTS[0];
  }, [projects, activeProjectId]);

  const setActiveProjectId = useCallback((id: string) => {
    setActiveProjectIdState(id);
  }, []);

  const openProject = useCallback(
    (id: string, targetRoute: RouteId = 'analysis') => {
      setActiveProjectIdState(id);
      navigate(targetRoute);
    },
    [navigate]
  );

  const updateProject = useCallback((projectId: string, updater: (prev: ProjectRecord) => ProjectRecord) => {
    setProjects((prevList) =>
      prevList.map((p) => {
        if (p.id !== projectId) return p;
        const next = updater(p);
        return {
          ...next,
          status: deriveProjectStatus(next),
          updatedAt: Date.now(),
          updatedLabel: 'Updated just now',
        };
      })
    );
  }, []);

  const loginUser = useCallback((email: string) => {
    setUser((prev) => ({
      ...prev,
      email,
      name: prev.name === 'Maya Lin' ? prev.name : email.split('@')[0].replace(/[._]/g, ' '),
      isGuest: false,
      isAuthenticated: true,
    }));
  }, []);

  const signupUser = useCallback((name: string, email: string) => {
    setUser((prev) => ({
      ...prev,
      name,
      email,
      isGuest: false,
      isAuthenticated: true,
    }));
  }, []);

  const continueAsGuest = useCallback(() => {
    setUser((prev) => ({ ...prev, isGuest: true, isAuthenticated: false }));
  }, []);

  const logoutUser = useCallback(() => {
    setUser((prev) => ({ ...prev, isGuest: true, isAuthenticated: false }));
    navigate('landing');
    showToast('Signed out. Your session projects remain available in Guest Mode.', 'info');
  }, [navigate, showToast]);

  const updateUserProfile = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => ({ ...prev, ...patch }));
  }, []);

  const setUserRole = useCallback((role: UserRole) => {
    setUser((prev) => ({ ...prev, role }));
  }, []);

  const deleteAccountAndReset = useCallback(() => {
    localStorage.removeItem(STORAGE_PROJECTS_KEY);
    localStorage.removeItem(STORAGE_USER_KEY);
    localStorage.removeItem(STORAGE_ACTIVE_PROJECT_KEY);
    setProjects(SEED_PROJECTS);
    setUser(DEFAULT_USER);
    setActiveProjectIdState(SEED_PROJECTS[0].id);
    navigate('landing');
    showToast('Account data removed and workspace reset to default samples.', 'info');
  }, [navigate, showToast]);

  const runAnalysisRequest = useCallback(
    async (input: PendingAnalysisInput) => {
      setAnalysisState({ status: 'processing', errorMessage: null, pendingInput: input });
      navigate('processing');

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: input.title.trim(),
            projectType: input.projectType,
            message: input.message.trim(),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.result) {
          throw new Error(data?.error || `Analysis request failed (${res.status}).`);
        }

        const r = data.result;
        const now = Date.now();
        const projectId = `proj-${now}`;

        const newProject: ProjectRecord = {
          id: projectId,
          name: input.title.trim() || r.projectName || 'Untitled Project Brief',
          type: (input.projectType !== 'auto' ? input.projectType : r.detectedType || 'Website Development') as ProjectType,
          senderName: r.senderName || 'Client Stakeholder',
          clientMessage: input.message.trim(),
          status: 'In Review',
          createdAt: now,
          updatedAt: now,
          updatedLabel: 'Analyzed just now',
          isSample: false,
          requirements: (Array.isArray(r.requirements) ? r.requirements : []).map((req: Partial<RequirementItem>, idx: number) => ({
            id: `req-${now}-${idx}`,
            title: req.title || `Requirement ${idx + 1}`,
            classification: (req.classification || 'unclear') as RequirementClassification,
            category: req.category || 'Features',
            quote: req.quote || '',
            evidenceContext: req.evidenceContext || '',
            explanation: req.explanation || '',
          })),
          clarifications: (Array.isArray(r.clarifications) ? r.clarifications : []).map(
            (q: Partial<ClarificationQuestion>, idx: number) => ({
              id: `q-${now}-${idx}`,
              priority: q.priority || 'medium',
              question: q.question || '',
              relatedReq: q.relatedReq || 'General Scope',
              reason: q.reason || '',
              answer: '',
              answered: false,
              selected: false,
            })
          ),
          scenarios: (Array.isArray(r.scenarios) ? r.scenarios : []).map((s: Partial<IntentScenario>, idx: number) => ({
            id: `sc-${now}-${idx}`,
            category: s.category || 'Workflow · Alignment',
            quote: s.quote || '',
            question: s.question || '',
            options: Array.isArray(s.options) && s.options.length > 0 ? s.options : [],
            clientAnswer: null,
            devAnswer: null,
            revealed: false,
            scopeImplications: s.scopeImplications || '',
            resolved: false,
            clientApproved: false,
            devApproved: false,
          })),
          briefSections: (Array.isArray(r.briefSections) ? r.briefSections : []).map(
            (sec: Partial<BriefSection>, idx: number) => ({
              id: `sec-${now}-${idx}`,
              title: sec.title || `Section ${idx + 1}`,
              provenance: sec.provenance || 'tbc',
              evidence: sec.evidence || '',
              body: sec.body || '',
            })
          ),
        };

        newProject.status = deriveProjectStatus(newProject);
        setProjects((prev) => [newProject, ...prev]);
        setActiveProjectIdState(projectId);
        setAnalysisState({ status: 'idle', errorMessage: null, pendingInput: null });
        showToast('Analysis complete — review your evidence-backed requirements.');
        navigate('analysis');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to reach the analysis service.';
        setAnalysisState({ status: 'error', errorMessage: msg, pendingInput: input });
      }
    },
    [navigate, showToast]
  );

  const startAnalysis = useCallback(
    async (input: PendingAnalysisInput) => {
      await runAnalysisRequest(input);
    },
    [runAnalysisRequest]
  );

  const retryAnalysis = useCallback(async () => {
    if (analysisState.pendingInput) {
      await runAnalysisRequest(analysisState.pendingInput);
    } else {
      navigate('analyzer');
    }
  }, [analysisState.pendingInput, runAnalysisRequest, navigate]);

  const clearAnalysisError = useCallback(() => {
    setAnalysisState((prev) => ({ ...prev, status: 'idle', errorMessage: null }));
  }, []);

  const renameProject = useCallback(
    (projectId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      updateProject(projectId, (p) => ({ ...p, name: trimmed }));
      showToast('Project renamed.');
    },
    [updateProject, showToast]
  );

  const duplicateProject = useCallback(
    (projectId: string) => {
      const source = projects.find((p) => p.id === projectId);
      if (!source) return;
      const copy: ProjectRecord = {
        ...JSON.parse(JSON.stringify(source)),
        id: `proj-${Date.now()}`,
        name: `${source.name} (Copy)`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        updatedLabel: 'Duplicated just now',
        isSample: false,
      };
      setProjects((prev) => [copy, ...prev]);
      showToast('Project duplicated.');
    },
    [projects, showToast]
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      setProjects((prev) => {
        const remaining = prev.filter((p) => p.id !== projectId);
        if (remaining.length > 0 && activeProjectId === projectId) {
          setActiveProjectIdState(remaining[0].id);
        }
        return remaining;
      });
      showToast('Project deleted from session history.', 'info');
    },
    [activeProjectId, showToast]
  );

  const resetDemoProjects = useCallback(() => {
    setProjects(SEED_PROJECTS);
    setActiveProjectIdState(SEED_PROJECTS[0].id);
    showToast('Illustrative sample projects restored.');
  }, [showToast]);

  const updateRequirementClassification = useCallback(
    (reqId: string, classification: RequirementClassification) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        requirements: p.requirements.map((r) => (r.id === reqId ? { ...r, classification } : r)),
      }));
      showToast('Requirement classification updated.');
    },
    [activeProject.id, updateProject, showToast]
  );

  const addCustomRequirement = useCallback(
    (req: Omit<RequirementItem, 'id'>) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        requirements: [...p.requirements, { ...req, id: `req-${Date.now()}` }],
      }));
      showToast('Custom requirement added.');
    },
    [activeProject.id, updateProject, showToast]
  );

  const answerClarification = useCallback(
    (qId: string, answer: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        clarifications: p.clarifications.map((q) =>
          q.id === qId ? { ...q, answer: answer.trim(), answered: true } : q
        ),
      }));
      showToast('Clarification answer saved.');
    },
    [activeProject.id, updateProject, showToast]
  );

  const reopenClarification = useCallback(
    (qId: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        clarifications: p.clarifications.map((q) => (q.id === qId ? { ...q, answered: false } : q)),
      }));
      showToast('Question reopened as pending.', 'info');
    },
    [activeProject.id, updateProject, showToast]
  );

  const toggleClarificationSelect = useCallback(
    (qId: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        clarifications: p.clarifications.map((q) => (q.id === qId ? { ...q, selected: !q.selected } : q)),
      }));
    },
    [activeProject.id, updateProject]
  );

  const addCustomClarification = useCallback(
    (item: Omit<ClarificationQuestion, 'id' | 'answer' | 'answered'>) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        clarifications: [
          { ...item, id: `q-${Date.now()}`, answer: '', answered: false, selected: false },
          ...p.clarifications,
        ],
      }));
      showToast('Custom clarification question added.');
    },
    [activeProject.id, updateProject, showToast]
  );

  const submitScenarioTurn = useCallback(
    (scenarioId: string, role: 'client' | 'dev', optionId: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        scenarios: p.scenarios.map((s) => {
          if (s.id !== scenarioId) return s;
          if (role === 'client') return { ...s, clientAnswer: optionId };
          return { ...s, devAnswer: optionId };
        }),
      }));
      showToast(role === 'client' ? 'Client response sealed.' : 'Developer response sealed.');
    },
    [activeProject.id, updateProject, showToast]
  );

  const revealScenario = useCallback(
    (scenarioId: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        scenarios: p.scenarios.map((s) => {
          if (s.id !== scenarioId) return s;
          const matching = s.clientAnswer && s.devAnswer && s.clientAnswer === s.devAnswer;
          return {
            ...s,
            revealed: true,
            resolved: matching ? true : s.resolved,
            clientApproved: matching ? true : s.clientApproved,
            devApproved: matching ? true : s.devApproved,
          };
        }),
      }));
    },
    [activeProject.id, updateProject]
  );

  const resetScenario = useCallback(
    (scenarioId: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        scenarios: p.scenarios.map((s) =>
          s.id === scenarioId
            ? {
                ...s,
                clientAnswer: null,
                devAnswer: null,
                revealed: false,
                resolved: false,
                clientApproved: false,
                devApproved: false,
              }
            : s
        ),
      }));
      showToast('Scenario reset for a fresh blind review.', 'info');
    },
    [activeProject.id, updateProject, showToast]
  );

  const updateScenarioResolution = useCallback(
    (scenarioId: string, patch: Partial<IntentScenario>) => {
      updateProject(activeProject.id, (p) => {
        const scenarios = p.scenarios.map((s) => {
          if (s.id !== scenarioId) return s;
          const merged = { ...s, ...patch };
          const bothApproved = Boolean(merged.clientApproved && merged.devApproved);
          return { ...merged, resolved: bothApproved ? true : Boolean(patch.resolved) };
        });

        // If scenario just became mutually approved, reflect in brief's Approved Decisions section
        const resolvedScenario = scenarios.find((s) => s.id === scenarioId);
        let briefSections = p.briefSections;
        if (resolvedScenario && resolvedScenario.resolved && resolvedScenario.proposedDecision) {
          const exists = briefSections.some((sec) => sec.id === 'sec-approved');
          if (exists) {
            briefSections = briefSections.map((sec) => {
              if (sec.id !== 'sec-approved') return sec;
              if (sec.body.includes(resolvedScenario.proposedDecision!)) return sec;
              return {
                ...sec,
                provenance: 'approved',
                body: `${sec.body}\n• ${resolvedScenario.proposedDecision} (Mutually Approved via IntentTwin)`,
              };
            });
          }
        }
        return { ...p, scenarios, briefSections };
      });
    },
    [activeProject.id, updateProject]
  );

  const updateBriefSections = useCallback(
    (sections: BriefSection[]) => {
      updateProject(activeProject.id, (p) => ({ ...p, briefSections: sections }));
    },
    [activeProject.id, updateProject]
  );

  const value: AppContextValue = {
    route,
    navigate,
    user,
    projects,
    activeProjectId: activeProject.id,
    activeProject,
    activeScenarioId,
    setActiveScenarioId,
    setActiveProjectId,
    openProject,
    toast,
    showToast,
    clearToast,
    loginUser,
    signupUser,
    continueAsGuest,
    logoutUser,
    updateUserProfile,
    setUserRole,
    deleteAccountAndReset,
    analysisState,
    startAnalysis,
    retryAnalysis,
    clearAnalysisError,
    updateProject,
    renameProject,
    duplicateProject,
    deleteProject,
    resetDemoProjects,
    updateRequirementClassification,
    addCustomRequirement,
    answerClarification,
    reopenClarification,
    toggleClarificationSelect,
    addCustomClarification,
    submitScenarioTurn,
    revealScenario,
    resetScenario,
    updateScenarioResolution,
    updateBriefSections,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
