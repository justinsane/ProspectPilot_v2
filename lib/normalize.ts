/**
 * String normalization utilities for firm matching
 */

export function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ') // Collapse multiple spaces
    .replace(/[^\w\s]/g, '') // Remove punctuation
    .replace(
      /\b(inc|llc|ltd|corp|corporation|company|co|lp|llp|llc|inc)\b/g,
      ''
    ) // Remove common suffixes
    .trim();
}

export function normalizeFirmName(name: string): string {
  return normalizeString(name)
    .replace(
      /\b(advisors?|advisory|investment|management|group|partners?|capital|wealth|financial)\b/g,
      ''
    ) // Remove common business words
    .trim();
}

export function normalizeLocation(city: string, state: string): string {
  const normalizedCity = normalizeString(city);
  const normalizedState = normalizeString(state);
  return `${normalizedCity} ${normalizedState}`.trim();
}
