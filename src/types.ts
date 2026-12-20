export type RouteId =
  | 'landing'
  | 'login'
  | 'signup'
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
  | 'history'
  | 'project-details'
  | 'settings';

export type ProjectType =
  | 'Website Development'
  | 'Mobile Application'
  | 'E-commerce Platform'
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
  title: string;
  classification: RequirementClassification;
  category: RequirementCategory;
  quote: string;
  evidenceContext: string;
  explanation: string;
}

export type ClarificationPriority = 'high' | 'medium' | 'low';

export interface ClarificationQuestion {
  id: string;
  priority: ClarificationPriority;
  question: string;
  relatedReq: string;
  reason: string;
  answer: string;
  answered: boolean;
  selected?: boolean;
}

export interface ScenarioOption {
  id: string;
  label: string;
  previewTitle: string;
  previewBadge: string;
  previewDesc: string;
}

export interface IntentScenario {
  id: string;
  category: string;
  quote: string;
  question: string;
  options: ScenarioOption[];
  clientAnswer: string | null;
  devAnswer: string | null;
  revealed: boolean;
  scopeImplications: string;
  // Conflict resolution state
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
  text: string;
  checked: boolean;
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

export type ProjectStatus = 'Conflict Detected' | 'In Review' | 'Brief Ready';

export interface ProjectRecord {
  id: string;
  name: string;
  type: ProjectType;
  senderName: string;
  clientEmail?: string;
  clientMessage: string;
  status: ProjectStatus;
  createdAt: number;
  updatedAt: number;
  updatedLabel: string;
  isSample?: boolean;
  requirements: RequirementItem[];
  clarifications: ClarificationQuestion[];
  scenarios: IntentScenario[];
  briefSections: BriefSection[];
}

export type UserRole =
  | 'Freelancer'
  | 'Developer'
  | 'Client'
  | 'Agency'
  | 'Student'
  | 'Project Manager';

export interface UserProfile {
  name: string;
  email: string;
  role: UserRole;
  isGuest: boolean;
  isAuthenticated: boolean;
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

export interface ReadinessStats {
  confirmedCount: number;
  mutuallyApprovedCount: number;
  unclearCount: number;
  missingCount: number;
  excludedCount: number;
  conflictCount: number;
  resolvedCount: number;
  unresolvedCount: number;
  totalIdentified: number;
  percentage: number;
}
