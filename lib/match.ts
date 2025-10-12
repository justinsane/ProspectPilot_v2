import Fuse from 'fuse.js';
import { loadFirmIndex, type FirmRow } from './firmIndex';
import { normalizeFirmName, normalizeLocation } from './normalize';

export type FirmMatch = FirmRow & {
  confidence: number;
  score: number;
};

export type SearchQuery = {
  firm: string;
  city?: string;
  state?: string;
};

export function resolveFirm(query: SearchQuery): FirmMatch[] {
  const data = loadFirmIndex();

  // Configure Fuse.js for fuzzy matching
  const fuse = new Fuse(data, {
    keys: ['name'],
    threshold: 0.2, // Lower threshold = more strict matching
    ignoreLocation: true,
    includeScore: true,
    shouldSort: true,
    findAllMatches: false,
    minMatchCharLength: 2,
  });

  // Search for firm name matches
  const searchResults = fuse.search(query.firm);

  // Convert to match objects with confidence scores
  const matches = searchResults.map(hit => ({
    ...hit.item,
    score: hit.score ?? 0,
    confidence: Math.max(0, 1 - (hit.score ?? 0)), // Convert Fuse score to confidence
  }));

  // Filter and boost by location if provided
  let filteredMatches = matches;

  if (query.state || query.city) {
    filteredMatches = matches.filter(match => {
      const stateMatch =
        !query.state ||
        match.state?.toLowerCase() === query.state.toLowerCase();
      const cityMatch =
        !query.city || match.city?.toLowerCase() === query.city.toLowerCase();
      return stateMatch && cityMatch;
    });

    // If no location-filtered matches, fall back to all matches
    if (filteredMatches.length === 0) {
      filteredMatches = matches;
    }
  }

  // Boost confidence for exact location matches
  const boostedMatches = filteredMatches.map(match => {
    let confidence = match.confidence;

    if (
      query.state &&
      match.state?.toLowerCase() === query.state.toLowerCase()
    ) {
      confidence += 0.1; // Boost for state match
    }

    if (query.city && match.city?.toLowerCase() === query.city.toLowerCase()) {
      confidence += 0.1; // Boost for city match
    }

    // Cap confidence at 1.0
    confidence = Math.min(1.0, confidence);

    return {
      ...match,
      confidence,
    };
  });

  // Sort by confidence (highest first) and return top 5
  return boostedMatches.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
}

export function getTopMatch(query: SearchQuery): FirmMatch | null {
  const matches = resolveFirm(query);
  return matches.length > 0 ? matches[0] : null;
}
