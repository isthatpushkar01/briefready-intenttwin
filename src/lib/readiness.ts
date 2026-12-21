import type { ProjectRecord, ProjectStatus, ReadinessStats } from '../types';

/**
 * Single authoritative readiness formula:
 *   Readiness % = (Resolved Applicable Decisions / Total Applicable Decisions) × 100
 *
 * Rules:
 * - Excludes `excluded` requirements from numerator and denominator.
 * - Counts confirmed requirements (not duplicated with scenarios) and IntentTwin scenarios
 *   that are mutually approved (or resolved by matching answers).
 * - Never conflates deliverable checkbox completion with requirement readiness.
 * - Returns `percentage: null` and `notAssessed: true` when denominator is 0.
 */
export function computeReadiness(project: ProjectRecord): ReadinessStats {
  const requirements = project.requirements || [];
  const scenarios = project.scenarios || [];
  const clarifications = project.clarifications || [];

  const confirmedCount = requirements.filter((r) => r.classification === 'confirmed').length;
  const unclearCount = requirements.filter((r) => r.classification === 'unclear').length;
  const missingCount = requirements.filter((r) => r.classification === 'missing').length;
  const excludedCount = requirements.filter((r) => r.classification === 'excluded').length;

  let mutuallyApprovedCount = 0;
  let conflictCount = 0;

  for (const s of scenarios) {
    const decision = s.decision;
    const currentVersion = decision?.version ?? 1;
    const bothApprovedCurrentVersion = Boolean(
      decision &&
        decision.status === 'approved' &&
        decision.clientApprovedBy &&
        decision.devApprovedBy &&
        decision.clientApprovedBy !== decision.devApprovedBy &&
        decision.clientApprovedVersion === currentVersion &&
        decision.devApprovedVersion === currentVersion
    );
    const matchingRevealed = Boolean(
      s.revealed &&
        s.clientSubmitted &&
        s.devSubmitted &&
        s.clientAnswer &&
        s.devAnswer &&
        s.clientAnswer === s.devAnswer
    );

    if (bothApprovedCurrentVersion || matchingRevealed) {
      mutuallyApprovedCount += 1;
    } else if (
      s.revealed &&
      s.clientSubmitted &&
      s.devSubmitted &&
      s.clientAnswer &&
      s.devAnswer &&
      s.clientAnswer !== s.devAnswer
    ) {
      conflictCount += 1;
    }
  }

  const pendingClarificationCount = clarifications.filter((q) => !q.answered).length;
  const resolvedCount = confirmedCount + mutuallyApprovedCount;
  const unresolvedCount = unclearCount + missingCount + conflictCount;
  const totalIdentified = resolvedCount + unresolvedCount;

  if (totalIdentified === 0) {
    return {
      confirmedCount,
      mutuallyApprovedCount,
      unclearCount,
      missingCount,
      excludedCount,
      conflictCount,
      pendingClarificationCount,
      resolvedCount: 0,
      unresolvedCount: 0,
      totalIdentified: 0,
      percentage: null,
      notAssessed: true,
    };
  }

  const percentage = Math.round((resolvedCount / totalIdentified) * 100);

  return {
    confirmedCount,
    mutuallyApprovedCount,
    unclearCount,
    missingCount,
    excludedCount,
    conflictCount,
    pendingClarificationCount,
    resolvedCount,
    unresolvedCount,
    totalIdentified,
    percentage,
    notAssessed: false,
  };
}

export function deriveProjectStatus(project: ProjectRecord): ProjectStatus {
  const stats = computeReadiness(project);
  if (stats.conflictCount > 0) return 'Conflict Detected';
  if (stats.notAssessed || stats.unresolvedCount > 0) return 'In Review';
  return 'Brief Ready';
}

export function formatRelativeTime(timestampMs: number): string {
  if (!timestampMs || Number.isNaN(timestampMs)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Updated just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin} min${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Updated ${diffHr} hr${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `Updated ${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
  return `Updated ${new Date(timestampMs).toLocaleDateString()}`;
}

export function generateSafeId(prefix = 'id'): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${prefix}-${hex}`;
}

export function generateInviteToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(bytes)
    .map((b) => chars[b % chars.length])
    .join('');
}
