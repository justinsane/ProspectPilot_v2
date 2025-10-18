export type ItemSegment = {
  item: string; // e.g., "Item 8"
  content: string;
  pageStart: number;
  pageEnd: number;
  // Optional debug/citation fields (won't break existing code that ignores them)
  title?: string; // detected heading title text
  startIndex?: number; // character index start in full text
  endIndex?: number; // character index end in full text
};

/**
 * ADV Part 2A segmenter (resilient to layout differences)
 *
 * Improvements over the original:
 * 1) Detects headings like "Item X [Title]" with flexible punctuation/spaces and ROMAN numerals.
 * 2) Fuzzy‑maps headings to target items (4,7,8,10,12,17) using title similarity.
 * 3) De‑duplicates repeated headers/footers.
 * 4) Falls back to keyword search when a target Item heading is missing.
 * 5) Computes page numbers via form‑feed markers (\f) or heuristics.
 */
export function segmentByItems(text: string): ItemSegment[] {
  const TARGET_ITEMS = new Map<
    number,
    { key: string; variants: string[]; keywords: string[] }
  >([
    [
      4,
      {
        key: 'Item 4',
        variants: ['advisory business', 'advisory services', 'firm overview'],
        keywords: [
          'advisory business',
          'assets under management',
          'aum',
          'discretionary',
          'investment supervisory',
          'separately managed',
          'service model',
          'investment managers',
        ],
      },
    ],
    [
      8,
      {
        key: 'Item 8',
        variants: [
          'methods of analysis',
          'investment strategies',
          'risk of loss',
          'investment strategy and risks',
          'investment approach',
        ],
        keywords: [
          'security selection',
          'fundamental',
          'quantitative',
          'active',
          'tactical',
          'portfolio management',
          'investment strategy',
          'methods of analysis',
          'proprietary',
          'research',
          'analysis',
        ],
      },
    ],
    [
      10,
      {
        key: 'Item 10',
        variants: [
          'other financial industry activities',
          'affiliations',
          'broker‑dealer affiliations',
          'related persons',
        ],
        keywords: [
          'affiliation',
          'broker‑dealer',
          'related person',
          'proprietary',
          'distribution',
          'conflict',
          'material relationships',
        ],
      },
    ],
    [
      12,
      {
        key: 'Item 12',
        variants: [
          'brokerage practices',
          'soft dollar',
          'best execution',
          'trade aggregation',
          'custody',
        ],
        keywords: [
          'brokerage',
          'soft dollar',
          'best execution',
          'trade aggregation',
          'research services',
          'custodial',
          'execution',
        ],
      },
    ],
  ]);

  // Generic heading detector: "Item X: [Title...]" with punctuation variety and ROMAN numerals
  const ITEM_HEADING_RE =
    /Item\s*(\d+|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX)\s*[\.\)\-–—:]?\s*([^\n\f]{0,160})/gi;

  type HeadingHit = {
    raw: string;
    itemNumber: number;
    title: string;
    index: number;
    mappedKey?: string;
    confidence: number;
  };

  const headings: HeadingHit[] = [];
  let m: RegExpExecArray | null;
  while ((m = ITEM_HEADING_RE.exec(text)) !== null) {
    const rawNum = (m[1] ?? '').trim();
    const num = toArabic(rawNum);
    if (!Number.isFinite(num)) continue;
    const title = (m[2] ?? '').trim();
    const map = mapHeadingToTarget(num as number, title, TARGET_ITEMS);
    headings.push({
      raw: m[0],
      itemNumber: num as number,
      title,
      index: m.index,
      mappedKey: map.mappedKey,
      confidence: map.confidence,
    });
  }

  // Sort and de‑dup close repeats (headers/footers)
  headings.sort((a, b) => a.index - b.index);
  const dedup: HeadingHit[] = [];
  const MIN_GAP = 200; // chars
  for (const h of headings) {
    const last = dedup[dedup.length - 1];
    if (
      last &&
      h.itemNumber === last.itemNumber &&
      h.index - last.index < MIN_GAP
    ) {
      // keep the one with better mapping confidence (or longer raw)
      const keep = h.confidence > last.confidence ? h : last;
      if (keep === h) dedup[dedup.length - 1] = h;
      continue;
    }
    dedup.push(h);
  }

  // Build raw segments between ANY consecutive headings
  const segmentsRaw: { start: number; end: number; heading: HeadingHit }[] = [];
  for (let i = 0; i < dedup.length; i++) {
    const h = dedup[i];
    const next = dedup[i + 1];
    const end = next ? next.index : text.length;
    segmentsRaw.push({ start: h.index, end, heading: h });
  }

  // Map to our target items by number with keyword fallback if missing
  const byItem = new Map<
    number,
    { start: number; end: number; heading?: HeadingHit }
  >();

  for (const seg of segmentsRaw) {
    if (!TARGET_ITEMS.has(seg.heading.itemNumber)) continue;
    if (seg.heading.mappedKey) {
      byItem.set(seg.heading.itemNumber, {
        start: seg.start,
        end: seg.end,
        heading: seg.heading,
      });
    }
  }

  // Keyword fallback: if a target item is missing, try to locate it by keywords
  for (const [num, def] of Array.from(TARGET_ITEMS.entries())) {
    if (byItem.has(num)) continue;
    const approx = keywordFallback(text, def.keywords);
    if (approx !== null) {
      const next = dedup.find(h => h.index > approx);
      const end = next ? next.index : text.length;
      byItem.set(num, { start: approx, end, heading: undefined });
    }
  }

  // Materialize final segments
  const results: ItemSegment[] = [];
  for (const [num, range] of Array.from(byItem.entries())) {
    const def = TARGET_ITEMS.get(num)!;
    const content = text.slice(range.start, range.end).trim();
    if (content.length < 150) continue; // skip tiny fragments

    const pageStart = estimatePage(text, range.start);
    const pageEnd = estimatePage(text, Math.max(range.end - 1, 0));

    console.log(
      `[SEGMENT_DEBUG] Item ${def.key}: start=${range.start}, end=${range.end}, pageStart=${pageStart}, pageEnd=${pageEnd}`
    );

    results.push({
      item: def.key,
      content,
      pageStart,
      pageEnd,
      title: range.heading?.title?.trim(),
      startIndex: range.start,
      endIndex: range.end,
    });
  }

  // Sort by document order
  results.sort((a, b) => (a.startIndex ?? 0) - (b.startIndex ?? 0));
  return results;
}

/* ---------------- helpers ---------------- */

function toArabic(s: string): number | null {
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const map: Record<string, number> = {
    i: 1,
    v: 5,
    x: 10,
    l: 50,
    c: 100,
    d: 500,
    m: 1000,
  };
  const str = s.toLowerCase();
  if (!/^[ivxlcdm]+$/.test(str)) return null;
  let res = 0,
    prev = 0;
  for (let i = str.length - 1; i >= 0; i--) {
    const val = map[str[i]];
    if (!val) return null;
    if (val < prev) res -= val;
    else {
      res += val;
      prev = val;
    }
  }
  return res;
}

function normalizeTitle(t: string) {
  return t
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapHeadingToTarget(
  num: number,
  title: string,
  targets: Map<number, { key: string; variants: string[] }>
) {
  if (!targets.has(num))
    return { mappedKey: undefined as string | undefined, confidence: 0 };
  const t = targets.get(num)!;
  const n = normalizeTitle(title);
  let best = 0;
  for (const v of t.variants) {
    best = Math.max(best, jaccard(n, normalizeTitle(v)));
  }
  return { mappedKey: t.key, confidence: best };
}

function jaccard(a: string, b: string) {
  const A = new Set(a.split(' ').filter(Boolean));
  const B = new Set(b.split(' ').filter(Boolean));
  const inter = Array.from(A).filter(x => B.has(x)).length;
  const union = new Set([...Array.from(A), ...Array.from(B)]).size;
  return union ? inter / union : 0;
}

function keywordFallback(text: string, keywords: string[]): number | null {
  let best = -1;
  const low = text.toLowerCase();
  for (const kw of keywords) {
    const i = low.indexOf(kw.toLowerCase());
    if (i !== -1) best = best === -1 ? i : Math.min(best, i);
  }
  if (best === -1) return null;
  // Skip early TOC hits
  if (best < 200) return null;
  return best;
}

function estimatePage(text: string, pos: number): number {
  // Primary: form feed count (\f). Secondary: breadcrumb occurrences of "Page XX" before pos.
  const before = text.slice(0, pos);
  const ff = (before.match(/\f/g) || []).length;
  if (ff > 0) {
    console.log(
      `[PAGE_DEBUG] Found ${ff} form feeds, returning page ${ff + 1}`
    );
    return ff + 1;
  }

  // Try multiple page markers
  const pageMarks = before.match(/page\s+\d{1,3}/gi);
  if (pageMarks?.length) {
    const pageNum = Math.max(1, pageMarks.length);
    console.log(
      `[PAGE_DEBUG] Found ${pageMarks.length} page markers, returning page ${pageNum}`
    );
    return pageNum;
  }

  // Try item heading markers as page indicators
  const itemHeadings = before.match(/^Item\s+\d+:/gm);
  if (itemHeadings?.length) {
    const pageNum = Math.max(1, itemHeadings.length);
    console.log(
      `[PAGE_DEBUG] Found ${itemHeadings.length} item headings, returning page ${pageNum}`
    );
    return pageNum;
  }

  // Enhanced fallback: try to estimate based on content length and position
  const totalLength = text.length;
  const relativePosition = pos / totalLength;
  const estimatedPage = Math.max(1, Math.ceil(relativePosition * 10)); // Assume ~10 pages max

  console.log(
    `[PAGE_DEBUG] No markers found, using position-based estimate: pos=${pos}, total=${totalLength}, relative=${relativePosition.toFixed(
      2
    )}, estimated page=${estimatedPage}`
  );
  return estimatedPage;
}
