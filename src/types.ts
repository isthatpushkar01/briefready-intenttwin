export type RouteId =
  | 'landing'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'reset-password'
  | 'onboarding'
  | 'dashboard'
  | 'analyzer'
  | 'processing'
  | 'analysis'
  | 'clarification'
  | 'intenttwin'
  | 'conflicts'
  | 'brief'
  | 'readiness'
  | 'requirement-map'
  | 'history'
  | 'project-details'
  | 'notifications'
  | 'help'
  | 'invite'
  | 'settings'
  | 'scope-intelligence'
  | 'acceptance-testing'
  | 'dependency-map';

export type ProjectType =
  | 'Website Development'
  | 'Mobile Application'
  | 'E-commerce Platform'
  | 'UI/UX Design'
  | 'Appointment Booking'
  | 'Custom Dashboard';

export type RequirementClassification = 'confirmed' | 'unclear' | 'missing' | 'excluded';

export type RequirementCategory =
  | 'Deliverables'
  | 'Features'
  | 'Design'
  | 'Deadline'
  | 'Content'
  | 'Responsibilities'
  | 'Constraints'
  | 'Acceptance Criteria';

export interface RequirementItem {
  id: string;
  projectId?: string;
  ownerId?: string;
  title: string;
  classification: RequirementClassification;
  category: RequirementCategory;
  quote: string;
  evidenceContext: string;
  explanation: string;
  needsReview?: boolean;
  sortOrder?: number;
  sourceStart?: number;
  sourceEnd?: number;
  origin?: 'ai' | 'user' | 'clarification' | 'scope-change';
  domainCategory?: string;
}

export type ClarificationPriority = 'high' | 'medium' | 'low';

export interface ClarificationQuestion {
  id: string;
  projectId?: string;
  ownerId?: string;
  relatedReqId?: string;
  priority: ClarificationPriority;
  question: string;
  relatedReq: string;
  reason: string;
  answer: string;
  answered: boolean;
  answeredByUid?: string;
  selected?: boolean;
  sortOrder?: number;
}

export interface ScenarioOption {
  id: string;
  label: string;
  previewTitle: string;
  previewBadge: string;
  previewDesc: string;
}

export interface StakeholderResponseRecord {
  id: 'client' | 'developer';
  projectId: string;
  scenarioId: string;
  role: 'client' | 'developer';
  authorUid: string;
  optionId: string;
  note: string;
  submittedAt: number;
  updatedAt: number;
}

export interface DecisionRecord {
  id: string;
  projectId: string;
  ownerId: string;
  scenarioId: string;
  proposedDecision: string;
  givenText: string;
  whenText: string;
  thenText: string;
  version: number;
  status: 'pending' | 'approved';
  clientApprovedBy: string;
  devApprovedBy: string;
  clientApprovedVersion: number;
  devApprovedVersion: number;
  updatedAt: number;
}

export interface IntentScenario {
  id: string;
  projectId?: string;
  ownerId?: string;
  category: string;
  quote: string;
  question: string;
  options: ScenarioOption[];
  scopeImplications: string;
  clientSubmitted: boolean;
  devSubmitted: boolean;
  revealed: boolean;
  sortOrder?: number;
  // Hydrated from isolated responses subcollection (null when sealed/unsubmitted)
  clientAnswer: string | null;
  devAnswer: string | null;
  clientResponseUid?: string | null;
  devResponseUid?: string | null;
  // Hydrated from linked Decision record
  decision?: DecisionRecord | null;
  resolved?: boolean;
  proposedDecision?: string;
  givenWhenThen?: {
    given: string;
    when: string;
    then: string;
  };
  clientApproved?: boolean;
  devApproved?: boolean;
}

export type BriefProvenance = 'confirmed' | 'approved' | 'user' | 'tbc';

export interface BriefChecklistItem {
  id: string;
  sectionId?: string;
  text: string;
  checked: boolean;
  sortOrder?: number;
}

export interface BriefSection {
  id: string;
  title: string;
  provenance: BriefProvenance;
  evidence: string;
  body: string;
  isChecklist?: boolean;
  checklist?: BriefChecklistItem[];
}

export interface BriefVersionRecord {
  id: string;
  projectId: string;
  version: number;
  label: string;
  title: string;
  sections: BriefSection[];
  createdByUid: string;
  createdAt: number;
}

export interface ProjectMemberRecord {
  uid: string;
  projectId: string;
  role: 'owner' | 'client' | 'developer' | 'collaborator';
  displayName: string;
  inviteToken: string;
  joinedAt: number;
}

export interface InvitationRecord {
  token: string;
  projectId: string;
  projectName: string;
  ownerId: string;
  role: 'client' | 'developer';
  invitedEmail: string;
  status: 'active' | 'accepted' | 'revoked';
  acceptedByUid: string;
  expiresAt: number;
  createdAt: number;
  updatedAt: number;
}

export type NotificationType =
  | 'analysis_complete'
  | 'clarification_answered'
  | 'invite_created'
  | 'invite_accepted'
  | 'response_submitted'
  | 'conflict_detected'
  | 'decision_approved'
  | 'brief_saved';

export interface NotificationRecord {
  id: string;
  userId: string;
  projectId: string;
  type: NotificationType;
  title: string;
  message: string;
  targetRoute: string;
  read: boolean;
  createdAt: number;
}

export type ProjectStatus = 'Conflict Detected' | 'In Review' | 'Brief Ready';

export type AnalysisStatus = 'draft' | 'analyzing' | 'completed' | 'failed';

export type AppErrorCode =
  | 'AUTH_REQUIRED'
  | 'TOKEN_EXPIRED'
  | 'PROJECT_ACCESS_DENIED'
  | 'PROJECT_NOT_FOUND'
  | 'FIRESTORE_WRITE_DENIED'
  | 'FIRESTORE_READ_DENIED'
  | 'FIREBASE_CONFIGURATION_ERROR'
  | 'SERVER_IAM_ERROR'
  | 'GEMINI_CONFIGURATION_ERROR'
  | 'GEMINI_QUOTA_EXCEEDED'
  | 'ANALYSIS_GENERATION_FAILED'
  | 'ANALYSIS_SAVE_FAILED'
  | 'NETWORK_ERROR';

export interface ProjectRecord {
  id: string;
  ownerId: string;
  name: string;
  type: ProjectType;
  senderName: string;
  clientEmail?: string;
  clientMessage: string;
  status: ProjectStatus;
  analysisStatus?: AnalysisStatus;
  lastErrorCode?: string;
  memberUids: string[];
  createdAt: number;
  updatedAt: number;
  updatedLabel: string;
  // Hydrated subcollections
  members: ProjectMemberRecord[];
  requirements: RequirementItem[];
  clarifications: ClarificationQuestion[];
  scenarios: IntentScenario[];
  briefSections: BriefSection[];
  briefVersion: number;
  briefUpdatedAt?: number;
  deliverables: BriefChecklistItem[];
  currentVersion?: number;
  isDemo?: boolean;
}

export type UserRole =
  | 'Freelancer'
  | 'Developer'
  | 'Client'
  | 'Agency'
  | 'Student'
  | 'Project Manager';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  avatarDataUrl?: string;
  themePreference: 'light' | 'dark';
  emailVerified: boolean;
  providerIds: string[];
  onboardingCompleted: boolean;
  isAnonymous?: boolean;
  notifications: {
    conflictAlerts: boolean;
    clarificationResponses: boolean;
  };
}

export interface PendingAnalysisInput {
  title: string;
  projectType: ProjectType | 'auto';
  message: string;
}

export interface AnalysisResultPayload {
  projectName?: string;
  detectedType?: ProjectType;
  senderName?: string;
  requirements?: Partial<RequirementItem>[];
  clarifications?: Partial<ClarificationQuestion>[];
  scenarios?: Partial<IntentScenario>[];
  briefSections?: Partial<BriefSection>[];
}

export interface ReadinessStats {
  confirmedCount: number;
  mutuallyApprovedCount: number;
  unclearCount: number;
  missingCount: number;
  excludedCount: number;
  conflictCount: number;
  pendingClarificationCount: number;
  resolvedCount: number;
  unresolvedCount: number;
  totalIdentified: number;
  percentage: number | null;
  notAssessed: boolean;
}

// ─── Clara Voice Types (Gemini + Browser Speech + Optional ElevenLabs) ───────

export type ClaraState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'paused'
  | 'success'
  | 'error';

export type VoiceLanguage = 'en' | 'hi' | 'hinglish';

export type SpeechRecognitionLocale = 'en-IN' | 'en-US' | 'hi-IN';

export type VoiceSessionMode = 'assistant' | 'clarification' | 'readback' | 'intenttwin';

export type ActiveVoiceProvider = 'gemini-browser' | 'elevenlabs' | 'text-only';

export interface BrowserVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
  isDefault: boolean;
}

export interface VoiceOption {
  voiceId: string;
  name: string;
  category: string;
  description?: string;
  previewUrl?: string;
  labels?: Record<string, string>;
}

export interface VoicePreferences {
  uid: string;
  voiceId: string;
  voiceName: string;
  ttsVoiceUri?: string;
  speechLang?: SpeechRecognitionLocale;
  language: VoiceLanguage;
  playbackSpeed: number;
  pitch: number;
  volume: number;
  enableAssistant: boolean;
  enableSpokenClarification: boolean;
  showLiveTranscript: boolean;
  retainAudio: boolean;
  updatedAt?: number;
}

export interface SpeakerSegment {
  speaker: string;
  roleLabel: 'Unassigned' | 'Client' | 'Developer' | 'Project Manager' | 'Stakeholder';
  text: string;
  startSec?: number;
  endSec?: number;
}

export interface VoiceTranscriptRecord {
  id: string;
  userId: string;
  projectId: string;
  source: 'recording' | 'upload' | 'live';
  language: string;
  originalTranscript: string;
  editedTranscript: string;
  translation: string;
  fileName: string;
  mimeType: string;
  durationSec: number;
  speakers: SpeakerSegment[];
  createdAt: number;
  updatedAt: number;
}

export interface VoiceSessionRecord {
  id: string;
  userId: string;
  projectId: string;
  mode: VoiceSessionMode;
  language: VoiceLanguage;
  status: 'active' | 'ended' | 'error';
  startedAt: number;
  endedAt?: number;
}

export interface VoiceMessageRecord {
  id: string;
  sessionId: string;
  userId: string;
  projectId: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  language: string;
  relatedReqId: string;
  proposedDecision: string;
  confirmed: boolean;
  createdAt: number;
}

export interface AudioSummaryRecord {
  id: string;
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
  outdated: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VoiceHealthStatus {
  geminiConfigured: boolean;
  geminiTranscriptionAvailable: boolean;
  geminiConversationAvailable: boolean;
  geminiSummaryAvailable: boolean;
  elevenLabsConfigured: boolean;
  agentConfigured: boolean;
  defaultVoiceConfigured: boolean;
  defaultPipeline: string;
  sttProvider: 'gemini' | 'elevenlabs' | 'browser-only' | 'none';
  ttsDefaultProvider: 'browser' | 'elevenlabs';
}

// ─── Round 3: Scope Intelligence & Version History ───────────────────────────

export type ScopeComparisonMode = 'additional' | 'replacement';

export type ScopeChangeType =
  | 'added'
  | 'modified'
  | 'removed'
  | 'unchanged'
  | 'conflict'
  | 'needs_clarification';

export type ScopeImpactLevel = 'Low' | 'Medium' | 'High' | 'Requires assessment';

export type ScopeDecisionStatus = 'pending' | 'accepted' | 'rejected' | 'clarification_requested';

export interface ScopeChangeItem {
  id: string;
  originalReqId?: string;
  originalTitle: string;
  updatedTitle: string;
  originalClassification?: RequirementClassification;
  proposedClassification: RequirementClassification;
  category: RequirementCategory;
  changeType: ScopeChangeType;
  evidenceQuote: string;
  affectedDeliverables: string[];
  relatedRequirements: string[];
  implementationImpact: string;
  dependencies: string[];
  risks: string[];
  suggestedQuestion: string;
  impactLevel: ScopeImpactLevel;
  impactReasoning: string;
  userEstimate?: string;
  decision: ScopeDecisionStatus;
  source: 'deterministic' | 'ai-semantic' | 'user';
}

export interface ScopeComparisonRecord {
  id: string;
  projectId: string;
  ownerId: string;
  baseVersion: number;
  mode: ScopeComparisonMode;
  newRequestText: string;
  summary: string;
  changes: ScopeChangeItem[];
  status: 'draft' | 'approved';
  createdAt: number;
  updatedAt: number;
}

export interface ProjectVersionRecord {
  id: string;
  projectId: string;
  ownerId: string;
  version: number;
  previousVersionId: string;
  label: string;
  changeSummary: string;
  authorUid: string;
  authorName: string;
  approvedRequirements: RequirementItem[];
  unresolvedDecisions: ClarificationQuestion[];
  acceptedChanges: ScopeChangeItem[];
  rejectedChanges: ScopeChangeItem[];
  comparisonMode?: ScopeComparisonMode;
  restoredFromVersion?: number;
  createdAt: number;
}

// ─── Round 3: Acceptance Criteria & Test Cases ───────────────────────────────

export type CriterionApprovalStatus = 'proposed' | 'approved' | 'rejected' | 'needs_review';

export interface AcceptanceCriterionRecord {
  title?: string;
  id: string;
  projectId: string;
  ownerId: string;
  reqId: string;
  reqTitle: string;
  givenText: string;
  whenText: string;
  thenText: string;
  evidenceQuote: string;
  approvalStatus: CriterionApprovalStatus;
  verificationStatus: 'unverified' | 'verified' | 'failed';
  assumptionsRequiringApproval: string;
  source: 'ai' | 'user';
  needsReview: boolean;
  createdAt: number;
  updatedAt: number;
}

export type TestCaseType =
  | 'functional'
  | 'negative'
  | 'boundary'
  | 'validation'
  | 'error_handling'
  | 'duplicate_action'
  | 'accessibility';

export type TestExecutionStatus = 'Not Run' | 'Passed' | 'Failed' | 'Blocked' | 'Needs Review';

export type TestPriority = 'high' | 'medium' | 'low';

export interface TestCaseRecord {
  id: string;
  projectId: string;
  ownerId: string;
  reqId: string;
  reqTitle: string;
  criterionId: string;
  title: string;
  preconditions: string;
  steps: string[];
  expectedResult: string;
  actualResult: string;
  priority: TestPriority;
  testType: TestCaseType;
  status: TestExecutionStatus;
  testerNotes: string;
  needsReview: boolean;
  source: 'ai' | 'user';
  createdAt: number;
  updatedAt: number;
}

export interface TestingProgressMetrics {
  totalConfirmedRequirements: number;
  approvedCriteriaCount: number;
  requirementsWithApprovedCriteria: number;
  totalTestCases: number;
  passedCount: number;
  failedCount: number;
  blockedCount: number;
  needsReviewCount: number;
  notRunCount: number;
  requirementCoveragePct: number | null;
  testExecutionProgressPct: number | null;
  testPassRatePct: number | null;
}

// ─── Round 3: Requirement Dependency Map & Blockers ──────────────────────────

export type DependencyNodeType =
  | 'project'
  | 'requirement'
  | 'deliverable'
  | 'decision'
  | 'technical'
  | 'missing_info'
  | 'integration';

export type DependencyNodeStatus =
  | 'confirmed'
  | 'unclear'
  | 'missing'
  | 'blocked'
  | 'proposed'
  | 'excluded';

export type DependencyEdgeType =
  | 'requires'
  | 'depends_on'
  | 'affects'
  | 'conflicts_with'
  | 'blocks';

export interface DependencyNodeRecord {
  id: string;
  projectId: string;
  ownerId: string;
  refId: string;
  label: string;
  description: string;
  nodeType: DependencyNodeType;
  status: DependencyNodeStatus;
  quote: string;
  clarificationQuestion: string;
  x: number;
  y: number;
  source: 'project' | 'deterministic' | 'ai-suggested' | 'user';
  updatedAt: number;
}

export interface DependencyEdgeRecord {
  id: string;
  projectId: string;
  ownerId: string;
  sourceId: string;
  targetId: string;
  edgeType: DependencyEdgeType;
  label: string;
  origin: 'deterministic' | 'ai-suggested' | 'user';
  confirmed: boolean;
  updatedAt: number;
}

export interface DependencyAnalysisResult {
  directBlockers: Record<string, string[]>;
  indirectBlockers: Record<string, string[]>;
  affectedBy: Record<string, string[]>;
  possibleBlockers: Record<string, string[]>;
  cycles: string[][];
  blockedNodeIds: string[];
  unresolvedDecisionIds: string[];
  missingPrerequisiteIds: string[];
}

// ─── Round 3: Activity History ───────────────────────────────────────────────

export interface ActivityHistoryRecord {
  id: string;
  projectId: string;
  ownerId: string;
  actorUid: string;
  actorName: string;
  action: string;
  details: string;
  module: 'analyzer' | 'clarification' | 'intenttwin' | 'scope' | 'acceptance' | 'dependency' | 'brief';
  createdAt: number;
}



