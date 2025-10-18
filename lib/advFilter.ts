import { ItemSegment } from './advSegment';

/**
 * Scored excerpt returned to the UI / storage. Each excerpt is small (1–3 sentences),
 * carries context, and explains *why* it was kept.
 */
export type ManagerType = 'direct' | 'selector' | 'hybrid' | 'unknown';

export type FilteredExcerpt = {
  item: string; // e.g., "Item 8"
  content: string; // excerpt (trimmed)
  pageStart: number;
  pageEnd: number;
  startIndex?: number;
  endIndex?: number;
  activeScore: number; // 0..∞
  passiveScore: number; // 0..∞
  netScore: number; // activeScore - passiveScore (+ proximity/negation)
  reasons: string[]; // human-friendly explanations ("mentions security selection", etc.)
  managerType?: ManagerType; // NEW: How they manage money
  aumContext?: string; // NEW: Firm AUM if mentioned nearby
};

/**
 * Tunables for filtering. Adjust thresholds to widen/narrow recall.
 */
export type FilterOptions = {
  // excerpting
  maxExcerptChars?: number;
  // scoring thresholds
  minKeepNetScore?: number; // keep excerpt if netScore >= this
  minActiveOrPassiveScore?: number; // OR keep if either score exceeds this (so we also keep passive indicators)
  // item weights
  itemWeights?: Record<string, number>;
  // sentence split pattern (keep simple, robust to OCR)
  sentenceSplitRe?: RegExp;
};

const DEFAULTS: Required<FilterOptions> = {
  maxExcerptChars: 900,
  minKeepNetScore: 3,
  minActiveOrPassiveScore: 4,
  itemWeights: {
    'Item 8': 1.8, // Methods of Analysis - HIGHEST (most explicit about approach)
    'Item 4': 1.4, // Advisory Business (service model, AUM)
    'Item 10': 1.2, // Affiliations (proprietary products / conflicts)
    'Item 12': 1.0, // Brokerage Practices (soft dollars, trade aggregation)
    // Removed Item 7 and Item 17 - low value
  },
  sentenceSplitRe: /(?<=[\.\!\?])\s+(?=[A-Z(])/,
};

/**
 * Phrase dictionaries (weights are per-hit). Keep concise but expressive.
 * Use lowercase matching on normalized text.
 */
const ACTIVE_PHRASES: Array<[RegExp, number, string]> = [
  // Tier 1: Strong direct management signals (weight: 3-4)
  [
    /\b(proprietary|internally developed) (models?|strategies|research)\b/g,
    4,
    'proprietary models',
  ],
  [
    /\bportfolio manager(s)? (conduct|perform|utilize)\b/g,
    3,
    'active portfolio management',
  ],
  [
    /\binvestment committee (reviews?|selects?|determines?)\b/g,
    3,
    'investment committee decisions',
  ],
  [/\bdirect(ly)? manage(s|d)?\b/g, 3, 'direct management'],
  [/\bactive (management|strategy|selection)\b/g, 3, 'active management'],
  [/\bsecurity selection\b/g, 3, 'security selection'],

  // Tier 2: Active approach signals (weight: 2-3)
  [
    /\b(individual|direct) (stock|equity|bond) (selection|picking)\b/g,
    2,
    'individual security selection',
  ],
  [/\bvalue (investing|strategy|approach)\b/g, 2, 'value investing'],
  [/\bgrowth (investing|strategy|approach)\b/g, 2, 'growth investing'],
  [
    /\b(top.down|bottom.up) (analysis|approach)\b/g,
    2,
    'active analysis approach',
  ],
  [/\bfundamental (analysis|research)\b/g, 2, 'fundamental research'],
  [
    /\bquant(itative)? (analysis|research|models?)\b/g,
    2,
    'quantitative research',
  ],
  [/\b(separately managed accounts?|sma)s?\b/g, 2, 'SMAs'],
  [/\btactical (allocation|tilts?)\b/g, 2, 'tactical allocation'],

  // Tier 3: Supporting signals (weight: 1-2)
  [/\bportfolio manager(s)?\b/g, 1, 'portfolio manager'],
  [/\bstock selection\b/g, 1, 'stock selection'],
  [/\bbond selection\b/g, 1, 'bond selection'],
  [/\bsector rotation\b/g, 1, 'sector rotation'],
  [
    /\b(thematic|opportunistic) (investing|allocation)\b/g,
    1,
    'thematic/opportunistic',
  ],
  [
    /\b(security|issuer|company) (research|due diligence)\b/g,
    1,
    'issuer research',
  ],
  [/\b(alternative investments?|hedge funds?)\b/g, 1, 'alternatives'],
  [/\bmodel (portfolios?|sleeves?)\b/g, 1, 'model portfolios (can be active)'],
  [/\bseparate account manager(s)?\b/g, 1, 'separate account managers'],
];

const MANAGER_SELECTOR_PHRASES: Array<[RegExp, number, string]> = [
  // Manager selector signals (weight: 1.5, tagged differently)
  [
    /\b(select|evaluate|screen|monitor) (investment )?managers?\b/g,
    1.5,
    'manager selection (selector)',
  ],
  [
    /\bthird.party (manager|advisor|investment)\b/g,
    1.5,
    'third-party managers (selector)',
  ],
  [
    /\bmanager (search|due diligence|evaluation)\b/g,
    1.5,
    'manager research (selector)',
  ],
  [/\boutside manager(s)?\b/g, 1.5, 'outside managers (selector)'],
  [/\bsub.advisor(s)?\b/g, 1.5, 'sub-advisors (selector)'],
  [/\binvestment manager(s)?\b/g, 1.5, 'investment managers (selector)'],
  [/\bmanager selection\b/g, 1.5, 'manager selection (selector)'],
  [/\bmanager due diligence\b/g, 1.5, 'manager due diligence (selector)'],
  [/\bmanager evaluation\b/g, 1.5, 'manager evaluation (selector)'],
  [/\bmanager search\b/g, 1.5, 'manager search (selector)'],
  [/\bmanager monitoring\b/g, 1.5, 'manager monitoring (selector)'],
  [/\bmanager oversight\b/g, 1.5, 'manager oversight (selector)'],
  [/\bmanager review\b/g, 1.5, 'manager review (selector)'],
  [/\bmanager assessment\b/g, 1.5, 'manager assessment (selector)'],
  [/\bmanager analysis\b/g, 1.5, 'manager analysis (selector)'],
];

const PASSIVE_PHRASES: Array<[RegExp, number, string]> = [
  // Strong passive (weight: 3)
  [/\bindex (tracking|replication|fund strategy)\b/g, 3, 'index tracking'],
  [
    /\bpassive (investment|indexing|approach|management)\b/g,
    3,
    'passive management',
  ],
  [
    /\b(index|indexed) (tracking|replication|exposure)\b/g,
    3,
    'index tracking/replication',
  ],
  [/\b(cap\-?weighted|market\-?cap) (index|etf)s?\b/g, 2, 'cap-weighted index'],
  [/\bbroad (market|beta) (index|exposure)\b/g, 2, 'broad market beta'],
  [/\brobo(advisor| advice)?\b/g, 2, 'robo-advisor'],

  // Weak passive - common but not definitive (weight: 1)
  [/\bETF (portfolios?|allocations?|based)\b/g, 1, 'ETF usage (may be active)'],
  [/\bindex fund(s)?\b/g, 1, 'index fund usage'],
  [/\betf (models?|allocations?)\b/g, 1, 'ETF models (passive leaning)'],
  [/\bindex (funds?|etfs?)\b/g, 1, 'index funds/ETFs'],
  [/\b(low|lower) cost index\b/g, 1, 'low-cost index'],
];

/**
 * Negation / qualifier patterns reduce or invert an otherwise passive signal.
 * Example: "we do not track an index" or "not an index tracking strategy" should not penalize.
 */
const NEGATION_WINDOW = 40; // characters around a hit to look for negators
const NEGATORS = /\b(no|not|never|without|avoid|minimi[sz]e|rather than)\b/i;

/**
 * Near‑proximity boosters / dampeners: if "ETF" is near "active" or "factor" then treat
 * as potentially active (avoid blanket passive classification).
 */
const NEAR_WINDOW = 30;
const ACTIVE_NEAR_ETF = /\b(etf|exchange\-traded fund)\b/i;
const ACTIVE_COMPANIONS =
  /\b(active|factor|smart beta|concentrated|security selection|fundamental|tactical)\b/i;

/**
 * Top-level filtering: return compact, high-signal excerpts, not whole segments.
 */
export function filterPertinentContent(
  segments: ItemSegment[],
  opts: FilterOptions = {}
): FilteredExcerpt[] {
  const O = { ...DEFAULTS, ...opts };
  const results: FilteredExcerpt[] = [];

  for (const seg of segments) {
    const weight = O.itemWeights[seg.item] ?? 1.0;
    const sentences = splitIntoSentences(seg.content, O.sentenceSplitRe);

    for (const sent of sentences) {
      // Build 1–3 sentence excerpt around the current sentence if it’s short
      const excerpt = growExcerpt(sent, sentences, O.maxExcerptChars);

      const {
        activeScore,
        passiveScore,
        selectorScore,
        reasons,
        netScore,
        managerType,
      } = scoreExcerpt(excerpt, weight);

      const keep =
        netScore >= O.minKeepNetScore ||
        activeScore >= O.minActiveOrPassiveScore ||
        passiveScore >= O.minActiveOrPassiveScore;

      if (!keep) continue;

      // Extract AUM context if available
      const aumContext =
        seg.startIndex !== undefined
          ? extractAUMContext(seg.content, seg.startIndex)
          : undefined;

      results.push({
        item: seg.item,
        content: excerpt.trim(),
        pageStart: seg.pageStart,
        pageEnd: seg.pageEnd,
        startIndex: seg.startIndex,
        endIndex: seg.endIndex,
        activeScore,
        passiveScore,
        netScore,
        reasons,
        managerType,
        aumContext,
      });
    }
  }

  // Deduplicate similar excerpts and sort by (netScore desc, item weight desc, pageStart asc)
  return dedupeAndSort(results);
}

/* ----------------------- helpers ----------------------- */

function splitIntoSentences(text: string, re: RegExp): string[] {
  // Guard against PDFs with hard line breaks: collapse multiple spaces/newlines
  const norm = text
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = norm
    .split(re)
    .map(s => s.trim())
    .filter(Boolean);
  // If the splitter failed (no caps), fall back to period split
  if (parts.length <= 1) {
    return norm
      .split('. ')
      .map(s => s.trim())
      .filter(Boolean);
  }
  return parts;
}

function growExcerpt(seed: string, pool: string[], maxChars: number): string {
  if (seed.length >= maxChars) return seed.slice(0, maxChars);
  // Try to attach next sentence if it adds context and still within limit
  let out = seed;
  const idx = pool.indexOf(seed);
  if (idx !== -1 && idx + 1 < pool.length) {
    const next = pool[idx + 1];
    if (out.length + 1 + next.length <= maxChars) out += ' ' + next;
  }
  // Also try one sentence back if still room
  if (idx > 0) {
    const prev = pool[idx - 1];
    if (prev.length + 1 + out.length <= maxChars) out = prev + ' ' + out;
  }
  return out;
}

function proximityBoost(text: string, base: number): number {
  // If "ETF" is near an active companion phrase, boost the active interpretation
  const idx = text.search(ACTIVE_NEAR_ETF);
  if (idx < 0) return base;
  const start = Math.max(0, idx - NEAR_WINDOW);
  const end = Math.min(text.length, idx + NEAR_WINDOW);
  const window = text.slice(start, end);
  if (ACTIVE_COMPANIONS.test(window)) return base + 1.5;
  return base;
}

function detectActiveProximity(text: string): boolean {
  // Check if "ETF" is near active companion phrases
  const idx = text.search(ACTIVE_NEAR_ETF);
  if (idx < 0) return false;
  const start = Math.max(0, idx - NEAR_WINDOW);
  const end = Math.min(text.length, idx + NEAR_WINDOW);
  const window = text.slice(start, end);
  return ACTIVE_COMPANIONS.test(window);
}

function applyNegation(
  text: string,
  hitIndex: number,
  scoreDelta: number
): number {
  const start = Math.max(0, hitIndex - NEGATION_WINDOW);
  const end = Math.min(text.length, hitIndex + NEGATION_WINDOW);
  const window = text.slice(start, end);
  if (NEGATORS.test(window)) return -Math.abs(scoreDelta); // invert if negated
  return scoreDelta;
}

function scanWeighted(text: string, dict: Array<[RegExp, number, string]>) {
  let score = 0;
  const reasons: string[] = [];
  for (const [re, weight, label] of dict) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      let delta = weight;
      // capture index for negation / proximity
      const idx = m.index;
      if (label.toLowerCase().includes('etf')) {
        delta = proximityBoost(text, delta);
      }
      // negation check
      delta = applyNegation(text, idx, delta);
      score += Math.max(0, delta);
      reasons.push(label);
      // avoid infinite loops on zero-width
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  }
  return { score, reasons };
}

function scoreExcerpt(raw: string, itemWeight: number) {
  const text = raw.toLowerCase();

  // Scan for all phrase types
  const active = scanWeighted(text, ACTIVE_PHRASES);
  const passive = scanWeighted(text, PASSIVE_PHRASES);
  const selector = scanWeighted(text, MANAGER_SELECTOR_PHRASES);

  // Base scores
  let activeScore = active.score * itemWeight;
  let passiveScore = passive.score * itemWeight;
  let selectorScore = selector.score * itemWeight;

  // Proximity bonuses for active product contexts
  const hasProximityBoost = detectActiveProximity(text); // e.g., "active ETF strategies"
  if (hasProximityBoost) activeScore += 2;

  // Manager type classification
  const managerType = classifyManagerType(activeScore, selectorScore);

  // Net score: favor direct managers, but keep selectors positive
  let netScore = 0;
  if (managerType === 'direct') {
    netScore = Math.max(0, activeScore - passiveScore);
  } else if (managerType === 'selector') {
    netScore = Math.max(0, selectorScore * 0.7 - passiveScore); // 30% discount for selectors
  } else if (managerType === 'hybrid') {
    netScore = Math.max(0, activeScore + selectorScore * 0.5 - passiveScore);
  } else {
    // Unknown type - use original logic
    const balancePenalty = activeScore > 0 && passiveScore > 0 ? 0.5 : 0;
    netScore = Math.max(0, activeScore - passiveScore - balancePenalty);
  }

  // Consolidate reasons (dedupe, cap length)
  const reasons = Array.from(
    new Set([...active.reasons, ...selector.reasons, ...passive.reasons])
  ).slice(0, 6);

  return {
    activeScore,
    passiveScore,
    selectorScore,
    netScore,
    managerType,
    reasons,
  };
}

function dedupeAndSort(items: FilteredExcerpt[]): FilteredExcerpt[] {
  const key = (e: FilteredExcerpt) =>
    `${e.item}|${normalizeWhitespace(e.content).slice(0, 160)}`;

  const seen = new Set<string>();
  const out: FilteredExcerpt[] = [];

  for (const e of items) {
    const k = key(e);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }

  return out.sort((a, b) => {
    if (b.netScore !== a.netScore) return b.netScore - a.netScore;
    // prefer items with higher weights implicitly reflected in netScore; then page order
    if (a.pageStart !== b.pageStart) return a.pageStart - b.pageStart;
    return a.item.localeCompare(b.item);
  });
}

function normalizeWhitespace(s: string) {
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Extract AUM context from text around an excerpt
 */
function extractAUMContext(
  text: string,
  excerptIndex: number
): string | undefined {
  const AUM_PATTERN =
    /\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(million|billion|trillion|M|B|T)\s*(in\s*)?(assets\s*under\s*management|AUM|under\s*management)/gi;

  // Look for AUM mentions within +/- 500 chars of excerpt
  const start = Math.max(0, excerptIndex - 500);
  const end = Math.min(text.length, excerptIndex + 500);
  const context = text.slice(start, end);

  const match = AUM_PATTERN.exec(context);
  if (match) {
    const amount = match[1];
    const unit = match[2];
    return `$${amount}${unit.charAt(0).toUpperCase()}`;
  }

  return undefined;
}

/**
 * Classify manager type based on phrase patterns
 */
function classifyManagerType(
  activeScore: number,
  selectorScore: number
): ManagerType {
  if (activeScore > 8 && selectorScore < 3) return 'direct';
  if (selectorScore > 5 && activeScore < 3) return 'selector';
  if (activeScore > 3 && selectorScore > 3) return 'hybrid';
  return 'unknown';
}
