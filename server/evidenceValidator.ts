export interface RawExtractedRequirement {
  title?: unknown;
  classification?: unknown;
  category?: unknown;
  quote?: unknown;
  evidenceContext?: unknown;
  explanation?: unknown;
  needsReview?: unknown;
  domainCategory?: unknown;
}

export interface ValidatedRequirement {
  title: string;
  classification: 'confirmed' | 'unclear' | 'missing' | 'excluded';
  category:
    | 'Deliverables'
    | 'Features'
    | 'Design'
    | 'Deadline'
    | 'Content'
    | 'Responsibilities'
    | 'Constraints'
    | 'Acceptance Criteria';
  quote: string;
  evidenceContext: string;
  explanation: string;
  needsReview: boolean;
  sourceStart?: number;
  sourceEnd?: number;
  origin: 'ai';
  domainCategory?: string;
}

const VALID_CATEGORIES = new Set<ValidatedRequirement['category']>([
  'Deliverables',
  'Features',
  'Design',
  'Deadline',
  'Content',
  'Responsibilities',
  'Constraints',
  'Acceptance Criteria',
]);

const VALID_CLASSIFICATIONS = new Set<ValidatedRequirement['classification']>([
  'confirmed',
  'unclear',
  'missing',
  'excluded',
]);

const NEGATION_PATTERNS = [
  /\bdo\s+not\s+(?:need|require|want|include|support)\b/i,
  /\bdon'?t\s+(?:need|require|want|include|support)\b/i,
  /\bnot\s+(?:needed|required|included|necessary|in\s+scope|part\s+of\s+(?:this|the)\s+(?:phase|release|stage|scope))\b/i,
  /\bno\s+(?:online\s+payments?|payments?|login|auth|subscriptions?|shipping|chat|video|telehealth|mobile\s+app)\b/i,
  /\bwithout\s+(?:online\s+payments?|payments?|login|accounts?|backend|integrations?)\b/i,
  /\bout\s+of\s+scope\b/i,
  /\bexclude[sd]?\b/i,
  /\bnot\s+at\s+this\s+stage\b/i,
  /\bnot\s+right\s+now\b/i,
  /\bskip\s+for\s+(?:now|v1|phase\s*1)\b/i,
];

const VAGUE_TERMS = [
  'modern',
  'simple',
  'clean',
  'affordable',
  'quickly',
  'asap',
  'soon',
  'fast',
  'user friendly',
  'user-friendly',
  'premium',
  'highly secure',
  'scalable',
  'effortless',
  'minimalist',
  'trustworthy',
  'flexible',
  'nice',
  'cool',
  'attractive',
];

const FUTURE_POSSIBILITY_PATTERNS = [
  /\bmaybe\s+later\b/i,
  /\bin\s+(?:phase|version)\s*(?:2|two|future)\b/i,
  /\bfuture\s+(?:phase|release|version|stage|update)\b/i,
  /\bpossibly\s+later\b/i,
  /\bmight\s+add\s+later\b/i,
];

function normalizeForDedup(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|a|an|is|are|be|should|must|will|can|able|to|of|for|and|or|in|on|with|by|at)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findVerbatimOffsets(original: string, rawQuote: string): { quote: string; start: number; end: number } | null {
  const trimmed = rawQuote.trim();
  if (trimmed.length < 3) return null;
  const idx = original.toLowerCase().indexOf(trimmed.toLowerCase());
  if (idx === -1) return null;
  return {
    quote: original.slice(idx, idx + trimmed.length),
    start: idx,
    end: idx + trimmed.length,
  };
}

/**
 * Checks whether a quote or surrounding sentence expresses an explicit exclusion/negation
 * for the requirement topic (e.g., "We do not need online payments at this stage.").
 */
export function isNegatedClause(original: string, start: number, end: number): boolean {
  const sentenceStart = Math.max(
    0,
    Math.max(
      original.lastIndexOf('.', Math.max(0, start - 1)),
      original.lastIndexOf('\n', Math.max(0, start - 1))
    ) + 1
  );
  const nextDot = original.indexOf('.', end);
  const nextNl = original.indexOf('\n', end);
  const candidates = [nextDot, nextNl].filter((n) => n !== -1);
  const sentenceEnd = candidates.length ? Math.min(...candidates) + 1 : original.length;
  const sentence = original.slice(sentenceStart, sentenceEnd);
  return NEGATION_PATTERNS.some((re) => re.test(sentence));
}

function extractContradictionTerms(reqs: ValidatedRequirement[]): Set<number> {
  const flagged = new Set<number>();
  const topicGroups: Record<string, { positive: number[]; negative: number[] }> = {};
  const keywords = ['payment', 'deposit', 'login', 'account', 'booking', 'shipping', 'email', 'mobile', 'approval', 'auto'];

  reqs.forEach((r, idx) => {
    const lower = `${r.title} ${r.quote}`.toLowerCase();
    for (const kw of keywords) {
      if (!lower.includes(kw)) continue;
      if (!topicGroups[kw]) topicGroups[kw] = { positive: [], negative: [] };
      if (r.classification === 'excluded') {
        topicGroups[kw].negative.push(idx);
      } else if (r.classification === 'confirmed') {
        topicGroups[kw].positive.push(idx);
      }
    }
  });

  for (const group of Object.values(topicGroups)) {
    if (group.positive.length > 0 && group.negative.length > 0) {
      group.positive.forEach((i) => flagged.add(i));
      group.negative.forEach((i) => flagged.add(i));
    }
  }
  return flagged;
}

/**
 * Deterministic post-processing validation on AI-extracted requirements:
 * - Verifies verbatim supporting quotes and computes character offsets.
 * - Forces missing items to carry an empty quote (no fabricated evidence).
 * - Converts negated/excluded statements mistakenly marked as "confirmed" to "excluded".
 * - Flags future possibilities and vague terms instead of letting them slip in as confirmed.
 * - Deduplicates repeated requirements by normalized title stem.
 * - Detects basic contradictions between confirmed and excluded items on the same topic.
 */
export function validateExtractedRequirements(
  originalMessage: string,
  rawItems: RawExtractedRequirement[]
): {
  requirements: ValidatedRequirement[];
  stats: {
    verifiedQuotes: number;
    rejectedQuotes: number;
    negationsCorrected: number;
    duplicatesRemoved: number;
    contradictionsDetected: number;
  };
} {
  const seenKeys = new Set<string>();
  const validated: ValidatedRequirement[] = [];
  let verifiedQuotes = 0;
  let rejectedQuotes = 0;
  let negationsCorrected = 0;
  let duplicatesRemoved = 0;

  for (const raw of rawItems) {
    const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 240) : '';
    if (!title) continue;

    const dedupKey = normalizeForDedup(title);
    if (dedupKey && seenKeys.has(dedupKey)) {
      duplicatesRemoved += 1;
      continue;
    }
    if (dedupKey) seenKeys.add(dedupKey);

    let classification: ValidatedRequirement['classification'] =
      typeof raw.classification === 'string' && VALID_CLASSIFICATIONS.has(raw.classification as ValidatedRequirement['classification'])
        ? (raw.classification as ValidatedRequirement['classification'])
        : 'unclear';

    const category: ValidatedRequirement['category'] =
      typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category as ValidatedRequirement['category'])
        ? (raw.category as ValidatedRequirement['category'])
        : 'Features';

    const rawQuote = typeof raw.quote === 'string' ? raw.quote.trim() : '';
    let explanation = typeof raw.explanation === 'string' ? raw.explanation.trim().slice(0, 1450) : '';
    let evidenceContext = typeof raw.evidenceContext === 'string' ? raw.evidenceContext.trim().slice(0, 580) : '';
    let needsReview = Boolean(raw.needsReview);
    let sourceStart: number | undefined;
    let sourceEnd: number | undefined;
    let quote = '';

    if (classification === 'missing') {
      // Never allow fabricated quotations for missing information.
      quote = '';
      evidenceContext = 'Not explicitly mentioned in the original client message.';
    } else {
      const match = findVerbatimOffsets(originalMessage, rawQuote);
      if (match) {
        quote = match.quote;
        sourceStart = match.start;
        sourceEnd = match.end;
        verifiedQuotes += 1;
        if (!evidenceContext) {
          evidenceContext = `Verified verbatim excerpt (chars ${match.start}–${match.end}).`;
        }

        // Handle negation: if explicitly negated in its sentence, never confirm it!
        if (classification === 'confirmed' && isNegatedClause(originalMessage, match.start, match.end)) {
          classification = 'excluded';
          needsReview = true;
          negationsCorrected += 1;
          explanation = `${explanation ? `${explanation} ` : ''}Automatically reclassified as excluded because the supporting sentence explicitly negates or defers this item.`;
        } else if (
          classification === 'confirmed' &&
          FUTURE_POSSIBILITY_PATTERNS.some((re) => re.test(match.quote))
        ) {
          classification = 'unclear';
          needsReview = true;
          explanation = `${explanation ? `${explanation} ` : ''}Refers to a possible future phase — confirm whether it is in scope now.`;
        } else if (
          classification === 'confirmed' &&
          VAGUE_TERMS.some((term) => {
            const re = new RegExp(`\\b${term.replace(/[-]/g, '\\-')}\\b`, 'i');
            return re.test(match.quote) && match.quote.split(/\s+/).length <= 5;
          })
        ) {
          classification = 'unclear';
          needsReview = true;
          explanation = `${explanation ? `${explanation} ` : ''}Contains subjective or undefined wording requiring measurable criteria.`;
        }
      } else {
        rejectedQuotes += 1;
        quote = '';
        needsReview = true;
        // Reject unsupported confirmations — downgrade to unclear when no verbatim quote matches
        if (classification === 'confirmed') {
          classification = 'unclear';
          explanation = `${explanation ? `${explanation} ` : ''}Downgraded from confirmed because no exact supporting quote was found in the original client message.`;
        }
        evidenceContext = 'No exact verbatim substring matched — flagged for human review.';
      }
    }

    const domainCategory =
      typeof raw.domainCategory === 'string' && raw.domainCategory.trim()
        ? raw.domainCategory.trim().slice(0, 64)
        : undefined;

    validated.push({
      title,
      classification,
      category,
      quote,
      evidenceContext,
      explanation,
      needsReview,
      ...(sourceStart !== undefined ? { sourceStart, sourceEnd } : {}),
      origin: 'ai',
      ...(domainCategory ? { domainCategory } : {}),
    });
  }

  // Deterministic check for explicit excluded payment/common negated sentences missed by AI
  const negationSentenceRe = /[^.\n]*(?:do\s+not|don'?t)\s+(?:need|require|want|include)\s+([^.\n]{3,80})/gi;
  let m: RegExpExecArray | null;
  while ((m = negationSentenceRe.exec(originalMessage)) !== null) {
    const phrase = m[0].trim();
    const topic = m[1].replace(/\s+(?:at\s+this\s+stage|right\s+now|for\s+now|in\s+this\s+(?:phase|release|version)|yet).*$/i, '').trim();
    if (!topic || topic.length < 3) continue;
    const topicNorm = normalizeForDedup(topic);
    const alreadyPresent = validated.some(
      (r) =>
        r.classification === 'excluded' &&
        (r.quote.toLowerCase().includes(topic.toLowerCase()) || normalizeForDedup(r.title).includes(topicNorm))
    );
    if (!alreadyPresent) {
      validated.push({
        title: `${topic.charAt(0).toUpperCase()}${topic.slice(1)} (Excluded)`,
        classification: 'excluded',
        category: 'Constraints',
        quote: phrase.slice(0, 240),
        evidenceContext: `Verified explicit exclusion (chars ${m.index}–${m.index + phrase.length}).`,
        explanation: 'Explicitly excluded from the current project scope in the client request.',
        needsReview: false,
        sourceStart: m.index,
        sourceEnd: m.index + phrase.length,
        origin: 'ai',
        domainCategory: 'Exclusions',
      });
      verifiedQuotes += 1;
    }
  }

  // Contradiction detection across final validated requirements
  const conflictIndices = extractContradictionTerms(validated);
  for (const idx of conflictIndices) {
    validated[idx].needsReview = true;
    if (!validated[idx].explanation.toLowerCase().includes('contradict')) {
      validated[idx].explanation = `${validated[idx].explanation ? `${validated[idx].explanation} ` : ''}Potential contradiction detected with another requirement on the same topic — confirm which statement governs current scope.`;
    }
  }

  return {
    requirements: validated,
    stats: {
      verifiedQuotes,
      rejectedQuotes,
      negationsCorrected,
      duplicatesRemoved,
      contradictionsDetected: conflictIndices.size,
    },
  };
}
