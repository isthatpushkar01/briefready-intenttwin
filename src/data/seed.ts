import type { ProjectRecord, ProjectType, ReadinessStats, UserProfile } from '../types';

export const DEFAULT_USER: UserProfile = {
  name: 'Maya Lin',
  email: 'maya.lin@studio.dev',
  role: 'Freelancer',
  isGuest: true,
  isAuthenticated: false,
  notifications: {
    conflictAlerts: true,
    clarificationResponses: true,
  },
};

export const EXAMPLE_REQUESTS: Record<ProjectType, { title: string; sender: string; message: string }> = {
  'Appointment Booking': {
    title: 'Northstar Clinic — Patient Booking Portal',
    sender: 'Dr. Elena Vance (Northstar Clinic)',
    message:
      'Hi Maya, thanks for hopping on the intro call earlier. We need to replace our outdated clinic website with a patient appointment booking portal with a 3-step booking flow (specialty, clinician, time slot) and automated confirmation emails.\n\n' +
      'Patients should be able to view upcoming appointments and reschedule up to 24 hours before their visit. For the visual style, we want it to feel clean, trustworthy, and modern like top healthcare apps, using our existing teal and white clinic branding.\n\n' +
      'Our internal team will provide all clinic photos, doctor bios, and service descriptions before development starts. Also, please note that we do not need online insurance claims processing or telehealth video calls in this phase.\n\n' +
      'We are hoping to launch sometime before our spring campaign kicks off, and the site needs to work smoothly on phones and pass basic healthcare privacy checks. Let us know what you need from us to get started!',
  },
  'Website Development': {
    title: 'Veloce Studio — Portfolio & Lead Intake',
    sender: 'Marco Conti (Veloce Studio)',
    message:
      'We want to redesign our architecture studio website so prospective commercial clients can browse completed projects, filter by sector (hospitality, residential, civic), and submit a consultation request form with project location and estimated budget.\n\n' +
      'It needs to look minimalist and editorial, load quickly on mobile devices, and be easy for our marketing coordinator to update project case studies without asking a developer.\n\n' +
      'We already have high-resolution photography ready. We do not need a client login area or multi-language support right now. Hoping to go live next quarter before our design conference.',
  },
  'Mobile Application': {
    title: 'Stride Club — Member Check-In App',
    sender: 'Hannah Cho (Stride Club)',
    message:
      'We need a mobile app for our running club members to RSVP for weekly group runs, view route maps, and track their attendance streaks. Push notifications should remind members two hours before a run starts.\n\n' +
      'The app should feel energetic and friendly. Coaches need a quick way to mark attendance on-site even when park cell reception is spotty. We do not need GPS turn-by-turn navigation or paid subscriptions in version one.\n\n' +
      'Can we launch in time for our autumn marathon training block?',
  },
  'E-commerce Platform': {
    title: 'Greenleaf Market — Local Grocery Storefront',
    sender: 'David Okafor (Greenleaf Market)',
    message:
      'We want an online storefront where local customers can browse seasonal produce, bakery boxes, and pantry staples, add items to a cart, and choose either curbside pickup or next-day local delivery at checkout.\n\n' +
      'Orders should send automatic confirmation emails with pickup windows. Customers should be able to save favorite weekly staples. We are not shipping out of state or handling wholesale accounts in this release.\n\n' +
      'Please make sure inventory stays accurate when items sell out and checkout works smoothly on phones.',
  },
  'Custom Dashboard': {
    title: 'Harbor Logistics — Operations Dashboard',
    sender: 'Priya Nair (Harbor Logistics)',
    message:
      'Our operations team needs a web dashboard to monitor daily shipment exceptions, carrier on-time percentages, and warehouse dock utilization in one view. Dispatchers should be able to filter by hub and export CSV summaries for weekly leadership reviews.\n\n' +
      'Access should be restricted by role so regional managers only see their assigned hubs while executives see all regions. We already have a PostgreSQL warehouse API ready for read-only endpoints. We do not need automated route re-assignment or driver chat in phase one.',
  },
};

export const SEED_PROJECTS: ProjectRecord[] = [
  {
    id: 'proj-northstar',
    name: 'Northstar Clinic — Patient Booking Portal',
    type: 'Appointment Booking',
    senderName: 'Dr. Elena Vance (Northstar Clinic)',
    clientEmail: 'elena.vance@northstarclinic.example',
    clientMessage: EXAMPLE_REQUESTS['Appointment Booking'].message,
    status: 'Conflict Detected',
    createdAt: Date.now() - 1000 * 60 * 60 * 48,
    updatedAt: Date.now() - 1000 * 60 * 15,
    updatedLabel: 'Updated 15 mins ago',
    isSample: true,
    requirements: [
      {
        id: 'req-1',
        title: '3-Step Patient Appointment Booking Flow',
        classification: 'confirmed',
        category: 'Deliverables',
        quote: 'patient appointment booking portal with a 3-step booking flow (specialty, clinician, time slot)',
        evidenceContext: 'Core deliverable explicitly defining all three sequential booking steps.',
        explanation: 'Unambiguous functional scope with clear step structure and automated confirmation email follow-up.',
      },
      {
        id: 'req-2',
        title: 'Self-Service Rescheduling (24-Hour Cutoff)',
        classification: 'confirmed',
        category: 'Features',
        quote: 'view upcoming appointments and reschedule up to 24 hours before their visit',
        evidenceContext: 'Included in the patient portal feature list with a clear 24-hour policy boundary.',
        explanation: 'Clear functional rule specifying both viewing upcoming visits and the 24-hour rescheduling window.',
      },
      {
        id: 'req-4',
        title: 'Client-Supplied Clinic Media & Copy',
        classification: 'confirmed',
        category: 'Responsibilities',
        quote: 'Our internal team will provide all clinic photos, doctor bios, and service descriptions',
        evidenceContext: 'Client explicitly accepts ownership of marketing copy and visual assets.',
        explanation: 'Prevents scope creep around copywriting and photography production.',
      },
      {
        id: 'req-5',
        title: 'Insurance Claims & Telehealth Video Calls',
        classification: 'excluded',
        category: 'Constraints',
        quote: 'we do not need online insurance claims processing or telehealth video calls in this phase',
        evidenceContext: 'Explicit phase-one exclusion protecting schedule and integration scope.',
        explanation: 'Documented out-of-scope boundary to avoid mid-project feature expectations.',
      },
      {
        id: 'req-3',
        title: 'Visual Direction & Branding Interpretation',
        classification: 'unclear',
        category: 'Design',
        quote: 'clean, trustworthy, and modern like top healthcare apps',
        evidenceContext: 'Existing teal/white branding is referenced, but visual tone lacks concrete references.',
        explanation: 'Subjective aesthetic language that needs 1–2 visual benchmarks before design kickoff.',
      },
      {
        id: 'req-6',
        title: 'Target Launch Window ("Before Spring Campaign")',
        classification: 'unclear',
        category: 'Deadline',
        quote: 'launch sometime before our spring campaign kicks off',
        evidenceContext: 'No calendar date, staff UAT window, or campaign kickoff milestone specified.',
        explanation: 'Relative timing cannot anchor sprint milestones or delivery commitments.',
      },
      {
        id: 'req-7',
        title: 'Mobile Support & Healthcare Privacy Scope',
        classification: 'unclear',
        category: 'Constraints',
        quote: 'work smoothly on phones and pass basic healthcare privacy checks',
        evidenceContext: 'Broad compliance statement without naming a governing privacy framework.',
        explanation: 'Ambiguous legal requirement: HIPAA, PIPEDA, or standard SSL + consent carry very different engineering effort.',
      },
      {
        id: 'req-8',
        title: 'Patient Authentication & Guest Booking Policy',
        classification: 'missing',
        category: 'Features',
        quote: '',
        evidenceContext: 'Not mentioned anywhere in the client email.',
        explanation: 'Unclear whether patients must create password accounts or can book as guests via magic link.',
      },
      {
        id: 'req-9',
        title: 'Booking Confirmation vs. Staff Approval Rule',
        classification: 'missing',
        category: 'Features',
        quote: '',
        evidenceContext: 'Email mentions "automated confirmation emails" without defining staff review.',
        explanation: 'Hidden operational conflict: instant slot lock vs. front-desk pending approval workflow.',
      },
      {
        id: 'req-10',
        title: 'Sign-Off & Launch Acceptance Criteria',
        classification: 'missing',
        category: 'Acceptance Criteria',
        quote: '',
        evidenceContext: 'No browser/device matrix or QA sign-off definition supplied.',
        explanation: 'Requires explicit completion criteria before final delivery approval.',
      },
    ],
    clarifications: [
      {
        id: 'q-1',
        priority: 'high',
        question: 'Which specific healthcare privacy standard must the booking portal comply with (e.g., HIPAA, PIPEDA, or standard SSL + consent)?',
        relatedReq: 'Mobile Support & Healthcare Privacy Scope',
        reason: '"Basic healthcare privacy checks" is legally ambiguous and dictates database encryption, audit logging, and hosting architecture.',
        answer: '',
        answered: false,
      },
      {
        id: 'q-2',
        priority: 'high',
        question: 'Should patients be required to create an account to book and reschedule, or should guest booking via email/SMS verification be supported?',
        relatedReq: 'Patient Authentication & Guest Booking Policy',
        reason: 'Significantly affects onboarding friction, security flows, and how patients access their 24-hour rescheduling link.',
        answer: '',
        answered: false,
      },
      {
        id: 'q-3',
        priority: 'high',
        question: 'What is the exact target launch date for the spring campaign, and how many days are needed for clinic staff testing before launch?',
        relatedReq: 'Target Launch Window ("Before Spring Campaign")',
        reason: '"Before our spring campaign kicks off" lacks a calendar milestone for sprint planning and scope sizing.',
        answer: 'Target launch is May 12, with UAT starting May 1.',
        answered: true,
      },
      {
        id: 'q-4',
        priority: 'medium',
        question: 'What format and timeline will your internal team use to deliver clinic photos, doctor bios, and service descriptions?',
        relatedReq: 'Client-Supplied Clinic Media & Copy',
        reason: 'Content handoff delays often block visual polish and QA milestones late in the sprint.',
        answer: '',
        answered: false,
      },
      {
        id: 'q-5',
        priority: 'medium',
        question: 'Will the patient portal need multilingual support at launch (e.g., English and Spanish) or English only for Phase 1?',
        relatedReq: '3-Step Patient Appointment Booking Flow',
        reason: 'Localization affects UI copy layout, automated email templates, and validation messaging.',
        answer: '',
        answered: false,
      },
      {
        id: 'q-6',
        priority: 'medium',
        question: 'Which devices and accessibility standards will your team test for final sign-off on launch?',
        relatedReq: 'Sign-Off & Launch Acceptance Criteria',
        reason: 'Defines objective completion criteria for mobile responsiveness, accessibility, and booking flow QA.',
        answer: 'Must pass Chrome, Safari iOS, and Android Chrome mobile tests plus WCAG AA contrast.',
        answered: true,
      },
      {
        id: 'q-7',
        priority: 'low',
        question: 'Can you share 1–2 examples of healthcare apps or clinic sites whose visual tone matches "clean, trustworthy, and modern"?',
        relatedReq: 'Visual Direction & Branding Interpretation',
        reason: 'Helps align typography, card density, and imagery style with your existing teal and white clinic branding.',
        answer: '',
        answered: false,
      },
      {
        id: 'q-8',
        priority: 'low',
        question: 'What tone or specific cancellation policy wording should appear in the 24-hour reschedule confirmation email?',
        relatedReq: 'Self-Service Rescheduling (24-Hour Cutoff)',
        reason: 'Ensures automated patient emails match Northstar Clinic’s front-desk communication style.',
        answer: '',
        answered: false,
      },
    ],
    scenarios: [
      {
        id: 'sc-1',
        category: 'Deliverables · Booking Flow',
        quote: '“We need a patient appointment booking portal with a 3-step booking flow (specialty, clinician, time slot) and automated confirmation emails.”',
        question: 'A customer books an available appointment at 4 PM. What should the system do?',
        clientAnswer: 'confirm_immediately',
        devAnswer: 'pending_approval',
        revealed: true,
        options: [
          {
            id: 'confirm_immediately',
            label: 'Confirm the booking immediately',
            previewTitle: 'Booking Confirmed · 4:00 PM',
            previewBadge: 'Confirmed',
            previewDesc: 'Slot is locked immediately and confirmation email is sent.',
          },
          {
            id: 'pending_approval',
            label: 'Keep the booking pending until staff approval',
            previewTitle: 'Awaiting Staff Review · 4:00 PM',
            previewBadge: 'Pending Approval',
            previewDesc: 'Slot is held temporarily until front-desk staff approves.',
          },
          {
            id: 'other_discuss',
            label: 'Other / Need to discuss',
            previewTitle: 'Custom Rule · 4:00 PM',
            previewBadge: 'Needs Alignment',
            previewDesc: 'Depends on appointment type or clinician calendar rules.',
          },
        ],
        scopeImplications:
          'Staff-gated approval requires an internal clinic approval queue, pending slot-hold expiration logic, and two-stage email templates. Instant confirmation requires real-time calendar conflict locking and cancellation fallback notifications.',
        resolved: false,
        proposedDecision:
          'Confirm routine checkups immediately upon booking, and hold specialist consultations as pending for up to 2 business hours until front-desk review.',
        givenWhenThen: {
          given: 'A patient completes all 3 booking steps for an open 4:00 PM slot',
          when: 'The visit is a standard clinic appointment',
          then: 'The slot locks immediately and sends an instant confirmation email with a 24-hour reschedule link.',
        },
        clientApproved: false,
        devApproved: false,
      },
      {
        id: 'sc-2',
        category: 'Features · Patient Identity',
        quote: '“Patients should be able to view upcoming appointments and reschedule up to 24 hours before their visit.”',
        question: 'How should a returning patient access and reschedule their appointment?',
        clientAnswer: 'guest_magic_link',
        devAnswer: 'guest_magic_link',
        revealed: true,
        options: [
          {
            id: 'guest_magic_link',
            label: 'Guest booking with secure email/SMS magic link',
            previewTitle: 'Secure Link Sent · Email',
            previewBadge: 'Passwordless',
            previewDesc: 'No account required; patients click a verified link to manage visits.',
          },
          {
            id: 'full_account',
            label: 'Require email + password patient account creation',
            previewTitle: 'Sign In Required',
            previewBadge: 'Account Portal',
            previewDesc: 'Patients register credentials to access full visit history.',
          },
          {
            id: 'other_discuss',
            label: 'Other / Need to discuss',
            previewTitle: 'Hybrid Access',
            previewBadge: 'Needs Alignment',
            previewDesc: 'Support guest checkout with optional account upgrade.',
          },
        ],
        scopeImplications:
          'Passwordless verification minimizes patient drop-off and removes password-reset support overhead, while full accounts add profile dashboards and persistent login session security.',
        resolved: true,
        proposedDecision: 'Support guest booking with secure email/SMS verification links for viewing and rescheduling appointments.',
        givenWhenThen: {
          given: 'A patient books without creating a password account',
          when: 'They open the verification link sent to their email',
          then: 'They can view and reschedule their appointment securely up to 24 hours in advance.',
        },
        clientApproved: true,
        devApproved: true,
      },
      {
        id: 'sc-3',
        category: 'Features · Reschedule Policy',
        quote: '“reschedule up to 24 hours before their visit”',
        question: 'What happens when a patient clicks Reschedule 10 hours before their appointment?',
        clientAnswer: 'block_call_desk',
        devAnswer: null,
        revealed: false,
        options: [
          {
            id: 'block_call_desk',
            label: 'Disable self-service button & display clinic phone number',
            previewTitle: 'Within 24h Window',
            previewBadge: 'Call Front Desk',
            previewDesc: 'Shows clear policy message and one-tap call link.',
          },
          {
            id: 'allow_with_fee',
            label: 'Allow reschedule request with late-change notice',
            previewTitle: 'Late Change Request',
            previewBadge: 'Staff Review',
            previewDesc: 'Submits a manual request to the clinic front desk.',
          },
          {
            id: 'other_discuss',
            label: 'Other / Need to discuss',
            previewTitle: 'Policy Exception',
            previewBadge: 'Needs Alignment',
            previewDesc: 'Varies by clinician specialty or emergency note.',
          },
        ],
        scopeImplications:
          'Disabling late self-reschedules keeps backend rules simple. Accepting late-change requests adds a notification workflow for staff follow-up.',
        resolved: false,
      },
    ],
    briefSections: [
      {
        id: 'sec-overview',
        title: 'Project Overview',
        provenance: 'confirmed',
        evidence: 'Source quote: "replace our outdated clinic website with a patient appointment booking portal"',
        body: 'Redesign and replace Northstar Clinic’s legacy website with a responsive patient appointment booking portal centered on a 3-step booking flow and automated patient notifications.',
      },
      {
        id: 'sec-objectives',
        title: 'Project Objectives',
        provenance: 'confirmed',
        evidence: 'Derived from confirmed booking and self-service rescheduling goals.',
        body: 'Reduce front-desk scheduling calls by enabling patients to book appointments online and self-reschedule up to 24 hours prior to their visit.',
      },
      {
        id: 'sec-deliverables',
        title: 'Confirmed Deliverables',
        provenance: 'confirmed',
        evidence: 'Source quote: "patient appointment booking portal with a 3-step booking flow (specialty, clinician, time slot) and automated confirmation emails."',
        isChecklist: true,
        checklist: [
          { text: 'Responsive Patient Booking Portal (3-step flow: Specialty → Clinician → Time Slot)', checked: true },
          { text: 'Automated Booking Confirmation & 24-Hour Reschedule Emails', checked: true },
          { text: 'Patient Upcoming Appointments & Self-Reschedule View', checked: false },
        ],
        body: 'All deliverables above are backed by explicit client requirements.',
      },
      {
        id: 'sec-features',
        title: 'Confirmed Features',
        provenance: 'confirmed',
        evidence: 'Source quote: "view upcoming appointments and reschedule up to 24 hours before their visit"',
        body: '• 3-step appointment selector (specialty, clinician, available time slot)\n• Automated confirmation email dispatch\n• Self-service rescheduling permitted up to 24 hours before scheduled visit',
      },
      {
        id: 'sec-design',
        title: 'Design Requirements',
        provenance: 'confirmed',
        evidence: 'Source quote: "using our existing teal and white clinic branding"',
        body: 'Apply Northstar Clinic’s existing teal and white brand palette. Visual direction refinements ("clean, trustworthy, and modern") remain pending reference sign-off in Clarification Center.',
      },
      {
        id: 'sec-technical',
        title: 'Technical Requirements',
        provenance: 'approved',
        evidence: 'IntentTwin Scenario 2: Both Client and Developer approved guest booking via secure magic link.',
        body: 'Patients can book and manage visits via secure email/SMS verification links without mandatory password account creation.',
      },
      {
        id: 'sec-client-resp',
        title: 'Client Responsibilities',
        provenance: 'confirmed',
        evidence: 'Source quote: "Our internal team will provide all clinic photos, doctor bios, and service descriptions"',
        body: 'Northstar Clinic’s internal team will supply all clinic photography, clinician biographies, and service descriptions prior to development.',
      },
      {
        id: 'sec-dev-resp',
        title: 'Developer Responsibilities',
        provenance: 'user',
        evidence: 'Added by Maya Lin to clarify build scope boundaries.',
        body: 'Implement responsive frontend, booking flow state management, automated email triggers, and cross-browser QA.',
      },
      {
        id: 'sec-timeline',
        title: 'Timeline',
        provenance: 'approved',
        evidence: 'Clarification Center Q3: Client confirmed target launch May 12, UAT starting May 1.',
        body: 'UAT begins May 1; target public launch is May 12 prior to the clinic’s spring campaign.',
      },
      {
        id: 'sec-constraints',
        title: 'Constraints',
        provenance: 'tbc',
        evidence: 'Source quote: "pass basic healthcare privacy checks" — exact standard not yet named.',
        body: 'Mobile responsiveness required. Specific healthcare privacy standard (HIPAA / PIPEDA / SSL + consent) is To be confirmed.',
      },
      {
        id: 'sec-approved',
        title: 'Approved Decisions',
        provenance: 'approved',
        evidence: 'IntentTwin & Clarification Center mutual approvals.',
        body: '• Guest booking via secure verification link (Mutually Approved)\n• Target launch May 12 with UAT May 1 (Client Confirmed)',
      },
      {
        id: 'sec-acceptance',
        title: 'Acceptance Criteria',
        provenance: 'approved',
        evidence: 'Clarification Center Q6: Chrome, Safari iOS, Android Chrome + WCAG AA contrast.',
        body: 'Must pass Chrome desktop, Safari iOS, and Android Chrome mobile tests with WCAG AA contrast compliance.',
      },
      {
        id: 'sec-exclusions',
        title: 'Explicit Exclusions',
        provenance: 'confirmed',
        evidence: 'Source quote: "we do not need online insurance claims processing or telehealth video calls in this phase"',
        body: '• Online insurance claims processing (Excluded from Phase 1)\n• Telehealth video consultations (Excluded from Phase 1)',
      },
      {
        id: 'sec-tbc',
        title: 'Decisions To Be Confirmed',
        provenance: 'tbc',
        evidence: 'Unresolved items are isolated here and never silently promoted to confirmed scope.',
        body: '• 4:00 PM Booking Status (Instant confirmation vs. Staff approval) — Pending Conflict Resolution\n• Healthcare privacy compliance standard — Pending Clarification Center Q1\n• Multilingual support scope — Pending Clarification Center Q5',
      },
    ],
  },
  {
    id: 'proj-greenleaf',
    name: 'Greenleaf Market — Local Grocery Storefront',
    type: 'E-commerce Platform',
    senderName: 'David Okafor (Greenleaf Market)',
    clientEmail: 'david@greenleafmarket.example',
    clientMessage: EXAMPLE_REQUESTS['E-commerce Platform'].message,
    status: 'Brief Ready',
    createdAt: Date.now() - 1000 * 60 * 60 * 96,
    updatedAt: Date.now() - 1000 * 60 * 60 * 24,
    updatedLabel: 'Updated yesterday',
    isSample: true,
    requirements: [
      {
        id: 'gl-1',
        title: 'Seasonal Produce & Bakery Storefront',
        classification: 'confirmed',
        category: 'Deliverables',
        quote: 'browse seasonal produce, bakery boxes, and pantry staples, add items to a cart',
        evidenceContext: 'Primary storefront catalog and shopping cart scope.',
        explanation: 'Clearly defined product categories and cart interaction.',
      },
      {
        id: 'gl-2',
        title: 'Curbside Pickup & Next-Day Delivery Checkout',
        classification: 'confirmed',
        category: 'Features',
        quote: 'choose either curbside pickup or next-day local delivery at checkout',
        evidenceContext: 'Two explicit fulfillment paths at checkout.',
        explanation: 'Clear fulfillment distinction defining checkout selectors.',
      },
      {
        id: 'gl-3',
        title: 'Automated Order Confirmation Emails',
        classification: 'confirmed',
        category: 'Features',
        quote: 'Orders should send automatic confirmation emails with pickup windows',
        evidenceContext: 'Transactional email requirement tied to order completion.',
        explanation: 'Specifies both email trigger and included pickup window metadata.',
      },
      {
        id: 'gl-4',
        title: 'Out-of-State Shipping & Wholesale Accounts',
        classification: 'excluded',
        category: 'Constraints',
        quote: 'We are not shipping out of state or handling wholesale accounts in this release',
        evidenceContext: 'Explicit phase-one exclusion.',
        explanation: 'Prevents unnecessary carrier rate tables and B2B account tiers.',
      },
    ],
    clarifications: [
      {
        id: 'gl-q1',
        priority: 'high',
        question: 'What is the daily order cutoff hour for next-day local delivery?',
        relatedReq: 'Curbside Pickup & Next-Day Delivery Checkout',
        reason: 'Sets checkout slot availability automatically.',
        answer: '6:00 PM local time for next-day delivery slots.',
        answered: true,
      },
    ],
    scenarios: [
      {
        id: 'gl-sc1',
        category: 'Checkout · Inventory',
        quote: '“make sure inventory stays accurate when items sell out”',
        question: 'If the last bakery box sells out while a shopper is checking out, what should happen?',
        clientAnswer: 'hold_10min',
        devAnswer: 'hold_10min',
        revealed: true,
        options: [
          {
            id: 'hold_10min',
            label: 'Hold stock for 10 minutes during checkout',
            previewTitle: 'Stock Reserved · 10:00',
            previewBadge: 'Reserved',
            previewDesc: 'Prevents double-selling while shoppers complete payment.',
          },
          {
            id: 'check_on_pay',
            label: 'Verify stock only when submitting payment',
            previewTitle: 'Verify at Payment',
            previewBadge: 'Late Check',
            previewDesc: 'Simpler logic, slight risk of sold-out alert at final step.',
          },
          {
            id: 'other_discuss',
            label: 'Other / Need to discuss',
            previewTitle: 'Custom Rule',
            previewBadge: 'Needs Alignment',
            previewDesc: 'Offer automatic substitution options.',
          },
        ],
        scopeImplications: '10-minute holds add reservation timers and release jobs on abandoned carts.',
        resolved: true,
        clientApproved: true,
        devApproved: true,
      },
    ],
    briefSections: [
      {
        id: 'gl-sec-1',
        title: 'Project Overview',
        provenance: 'confirmed',
        evidence: 'Source quote: "online storefront where local customers can browse seasonal produce"',
        body: 'Mobile-friendly grocery storefront supporting curbside pickup, next-day local delivery, and automated pickup window emails.',
      },
      {
        id: 'gl-sec-2',
        title: 'Approved Decisions',
        provenance: 'approved',
        evidence: 'IntentTwin Scenario 1: Mutual approval on 10-minute checkout stock hold.',
        body: '• 10-minute stock reservation during active checkout\n• 6:00 PM order cutoff for next-day delivery',
      },
      {
        id: 'gl-sec-3',
        title: 'Explicit Exclusions',
        provenance: 'confirmed',
        evidence: 'Source quote: "not shipping out of state or handling wholesale accounts"',
        body: '• Out-of-state shipping\n• Wholesale / B2B account portal',
      },
    ],
  },
  {
    id: 'proj-veloce',
    name: 'Veloce Studio — Portfolio & Lead Intake',
    type: 'Website Development',
    senderName: 'Marco Conti (Veloce Studio)',
    clientEmail: 'marco@velocestudio.example',
    clientMessage: EXAMPLE_REQUESTS['Website Development'].message,
    status: 'In Review',
    createdAt: Date.now() - 1000 * 60 * 60 * 120,
    updatedAt: Date.now() - 1000 * 60 * 60 * 48,
    updatedLabel: 'Updated 2 days ago',
    isSample: true,
    requirements: [
      {
        id: 'vl-1',
        title: 'Sector-Filterable Project Archive',
        classification: 'confirmed',
        category: 'Features',
        quote: 'filter by sector (hospitality, residential, civic)',
        evidenceContext: 'Explicit taxonomy specified for project filtering.',
        explanation: 'Clear filter set with three named sectors.',
      },
      {
        id: 'vl-2',
        title: 'Consultation Request Form',
        classification: 'confirmed',
        category: 'Deliverables',
        quote: 'submit a consultation request form with project location and estimated budget',
        evidenceContext: 'Defines core lead-capture fields.',
        explanation: 'Explicit fields listed for consultation intake.',
      },
      {
        id: 'vl-3',
        title: 'Editor-Friendly Case Study CMS',
        classification: 'unclear',
        category: 'Features',
        quote: 'easy for our marketing coordinator to update project case studies without asking a developer',
        evidenceContext: 'Implies CMS requirement without naming platform preference.',
        explanation: 'Confirm whether Sanity, headless CMS, or simple structured markdown editor is expected.',
      },
      {
        id: 'vl-4',
        title: 'Exact Conference Launch Date',
        classification: 'missing',
        category: 'Deadline',
        quote: '',
        evidenceContext: 'Mentions "next quarter before our design conference" without a date.',
        explanation: 'Lock concrete launch deadline for sprint milestones.',
      },
      {
        id: 'vl-5',
        title: 'Client Login & Multi-Language Support',
        classification: 'excluded',
        category: 'Constraints',
        quote: 'We do not need a client login area or multi-language support right now',
        evidenceContext: 'Explicit phase-one exclusion.',
        explanation: 'Keeps initial site static/CMS-driven with fast turnaround.',
      },
    ],
    clarifications: [
      {
        id: 'vl-q1',
        priority: 'high',
        question: 'What exact date is the design conference, and when does the site need to be live beforehand?',
        relatedReq: 'Exact Conference Launch Date',
        reason: 'Establishes a firm delivery deadline.',
        answer: '',
        answered: false,
      },
      {
        id: 'vl-q2',
        priority: 'medium',
        question: 'Does your marketing coordinator already use a preferred CMS (e.g., Contentful, Sanity, or WordPress)?',
        relatedReq: 'Editor-Friendly Case Study CMS',
        reason: 'Determines hosting and editor onboarding scope.',
        answer: '',
        answered: false,
      },
    ],
    scenarios: [
      {
        id: 'vl-sc1',
        category: 'Lead Intake · Workflow',
        quote: '“submit a consultation request form with project location and estimated budget”',
        question: 'Where should new consultation inquiries route immediately after submission?',
        clientAnswer: 'email_and_crm',
        devAnswer: null,
        revealed: false,
        options: [
          {
            id: 'email_and_crm',
            label: 'Send email notification & push to studio CRM',
            previewTitle: 'Email + CRM Sync',
            previewBadge: 'Automated',
            previewDesc: 'Requires CRM API credentials and field mapping.',
          },
          {
            id: 'email_only',
            label: 'Forward structured summary email to studio inbox',
            previewTitle: 'Email Inbox Only',
            previewBadge: 'Lightweight',
            previewDesc: 'Zero third-party CRM setup needed for launch.',
          },
          {
            id: 'other_discuss',
            label: 'Other / Need to discuss',
            previewTitle: 'Custom Routing',
            previewBadge: 'Needs Alignment',
            previewDesc: 'Route regionally by project location.',
          },
        ],
        scopeImplications: 'CRM sync requires webhook error handling and API key setup; inbox routing ships faster.',
        resolved: false,
      },
    ],
    briefSections: [
      {
        id: 'vl-sec-1',
        title: 'Project Overview',
        provenance: 'confirmed',
        evidence: 'Source quote: "redesign our architecture studio website"',
        body: 'Minimalist, editorial architecture portfolio with hospitality, residential, and civic filtering plus consultation lead intake.',
      },
      {
        id: 'vl-sec-2',
        title: 'Decisions To Be Confirmed',
        provenance: 'tbc',
        evidence: 'Pending CMS preference and exact conference date.',
        body: '• Preferred CMS platform for coordinator updates\n• Exact launch date before design conference',
      },
    ],
  },
];

export function computeReadiness(project: ProjectRecord): ReadinessStats {
  const confirmedCount = project.requirements.filter((r) => r.classification === 'confirmed').length;
  const unclearCount = project.requirements.filter((r) => r.classification === 'unclear').length;
  const missingCount = project.requirements.filter((r) => r.classification === 'missing').length;
  const excludedCount = project.requirements.filter((r) => r.classification === 'excluded').length;

  const mutuallyApprovedCount = project.scenarios.filter(
    (s) => s.resolved || (s.clientApproved && s.devApproved)
  ).length;

  const conflictCount = project.scenarios.filter(
    (s) =>
      s.revealed &&
      s.clientAnswer &&
      s.devAnswer &&
      s.clientAnswer !== s.devAnswer &&
      !s.resolved &&
      !(s.clientApproved && s.devApproved)
  ).length;

  const resolvedCount = confirmedCount + mutuallyApprovedCount;
  const unresolvedCount = unclearCount + missingCount + conflictCount;
  const totalIdentified = Math.max(1, resolvedCount + unresolvedCount);
  const percentage = Math.round((resolvedCount / totalIdentified) * 100);

  return {
    confirmedCount,
    mutuallyApprovedCount,
    unclearCount,
    missingCount,
    excludedCount,
    conflictCount,
    resolvedCount,
    unresolvedCount,
    totalIdentified: resolvedCount + unresolvedCount,
    percentage: resolvedCount + unresolvedCount === 0 ? 100 : percentage,
  };
}

export function deriveProjectStatus(project: ProjectRecord): ProjectRecord['status'] {
  const stats = computeReadiness(project);
  if (stats.conflictCount > 0) return 'Conflict Detected';
  if (stats.unresolvedCount > 0) return 'In Review';
  return 'Brief Ready';
}
