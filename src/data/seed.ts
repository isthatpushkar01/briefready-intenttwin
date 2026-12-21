import type { ProjectType } from '../types';

export { computeReadiness, deriveProjectStatus } from '../lib/readiness';

/**
 * Optional illustrative request templates strictly for user-initiated testing
 * in the Request Analyzer input box. Never auto-loaded or seeded into any user account.
 */
export const EXAMPLE_REQUESTS: Record<ProjectType, { title: string; message: string }> = {
  'Appointment Booking': {
    title: 'Sample Clinic Booking Request',
    message:
      'We need to replace our outdated clinic website with a patient appointment booking portal with a 3-step booking flow (specialty, clinician, time slot) and automated confirmation emails.\n\n' +
      'Patients should be able to view upcoming appointments and reschedule up to 24 hours before their visit. For the visual style, we want it to feel clean, trustworthy, and modern using our existing teal and white clinic branding.\n\n' +
      'Our internal team will provide all clinic photos, doctor bios, and service descriptions before development starts. We do not need online insurance claims processing or telehealth video calls in this phase.\n\n' +
      'We are hoping to launch sometime before our spring campaign kicks off, and the site needs to work smoothly on phones and pass basic healthcare privacy checks.',
  },
  'Website Development': {
    title: 'Sample Studio Portfolio Request',
    message:
      'We want to redesign our studio website so prospective commercial clients can browse completed projects, filter by sector (hospitality, residential, civic), and submit a consultation request form with project location and estimated budget.\n\n' +
      'It needs to look minimalist and editorial, load quickly on mobile devices, and be easy for our marketing coordinator to update project case studies without asking a developer.\n\n' +
      'We already have high-resolution photography ready. We do not need a client login area or multi-language support right now. Hoping to go live next quarter before our design conference.',
  },
  'Mobile Application': {
    title: 'Sample Community Club App Request',
    message:
      'We need a mobile app for our running club members to RSVP for weekly group runs, view route maps, and track their attendance streaks. Push notifications should remind members two hours before a run starts.\n\n' +
      'The app should feel energetic and friendly. Coaches need a quick way to mark attendance on-site even when park cell reception is spotty. We do not need GPS turn-by-turn navigation or paid subscriptions in version one.\n\n' +
      'Can we launch in time for our autumn training block?',
  },
  'E-commerce Platform': {
    title: 'Sample Local Storefront Request',
    message:
      'We want an online storefront where local customers can browse seasonal produce, bakery boxes, and pantry staples, add items to a cart, and choose either curbside pickup or next-day local delivery at checkout.\n\n' +
      'Orders should send automatic confirmation emails with pickup windows. Customers should be able to save favorite weekly staples. We are not shipping out of state or handling wholesale accounts in this release.\n\n' +
      'Please make sure inventory stays accurate when items sell out and checkout works smoothly on phones.',
  },
  'UI/UX Design': {
    title: 'Sample Design System Request',
    message:
      'We need a complete UI/UX redesign of our onboarding flow and a reusable Figma component library covering buttons, form controls, cards, and accessible alert states.\n\n' +
      'The new experience should feel calm, modern, and effortless for first-time mobile users. Our advisor will review copy drafts and provide final disclaimers. We do not need frontend code or backend integration in this engagement — Figma handoff only.\n\n' +
      'We want to share clickable prototypes with stakeholders before the end of next month.',
  },
  'Custom Dashboard': {
    title: 'Sample Operations Dashboard Request',
    message:
      'Our operations team needs a web dashboard to monitor daily shipment exceptions, carrier on-time percentages, and warehouse dock utilization in one view. Dispatchers should be able to filter by hub and export CSV summaries for weekly leadership reviews.\n\n' +
      'Access should be restricted by role so regional managers only see their assigned hubs while executives see all regions. We already have a read-only warehouse API ready. We do not need automated route re-assignment or driver chat in phase one.',
  },
};
