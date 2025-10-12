import { LRUCache } from 'lru-cache';
import {
  extractBrochureUrlFromCRS,
  hashPdfFromUrl,
  type CRSResult,
  type BrochureResult,
} from './sec';
import { brochureFromFirmSummary } from './iapdFallback';
import { getBrochureUrlWithFallbacks } from './secDirectApi';
import { getBrochureUrlFromSecApi } from './secApi';

export type CachedFirm = {
  crsUrl: string;
  brochureUrl: string | null;
  sha256: string | null;
  lastChecked: string;
  error?: string;
  isNotFound?: boolean; // Flag for negative results
};

// LRU Cache with fixed TTL
const cache = new LRUCache<number, CachedFirm>({
  max: 5000,
  ttl: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
});

/**
 * Get cached firm data by CRD
 */
export function getCachedFirm(crd: number): CachedFirm | undefined {
  return cache.get(crd);
}

/**
 * Set cached firm data
 */
export function setCachedFirm(crd: number, data: CachedFirm): void {
  cache.set(crd, data);
}

/**
 * Get or fetch CRS data with caching
 */
export async function getCRSData(crd: number): Promise<CRSResult> {
  const cached = getCachedFirm(crd);

  if (cached) {
    return {
      crsUrl: cached.crsUrl,
      brochureUrl: cached.brochureUrl,
      error: cached.error,
    };
  }

  // Fetch fresh data
  const result = await extractBrochureUrlFromCRS(crd);

  // Cache the result
  setCachedFirm(crd, {
    crsUrl: result.crsUrl,
    brochureUrl: result.brochureUrl,
    sha256: null, // Will be filled when brochure is fetched
    lastChecked: new Date().toISOString(),
    error: result.error,
  });

  return result;
}

/**
 * Get or fetch brochure data with caching
 * Includes fallback to firm summary HTML when CRS extraction fails
 */
export async function getBrochureData(
  crd: number
): Promise<BrochureResult | null> {
  const cached = getCachedFirm(crd);

  // If we have cached data with brochure URL and hash, return it
  if (cached && cached.brochureUrl && cached.sha256) {
    return {
      brochureUrl: cached.brochureUrl,
      sha256: cached.sha256,
      lastChecked: cached.lastChecked,
      error: cached.error,
    };
  }

  // If we have cached CRS data but no brochure hash, fetch the hash
  if (cached && cached.brochureUrl && !cached.sha256) {
    const hashResult = await hashPdfFromUrl(cached.brochureUrl);

    if (hashResult) {
      const updatedData: CachedFirm = {
        ...cached,
        sha256: hashResult.sha256,
        lastChecked: new Date().toISOString(),
      };
      setCachedFirm(crd, updatedData);

      return {
        brochureUrl: cached.brochureUrl,
        sha256: hashResult.sha256,
        lastChecked: updatedData.lastChecked,
        error: cached.error,
      };
    }
  }

  // Fetch everything fresh
  console.log(`[DEBUG] Cache: Fetching fresh brochure data for CRD ${crd}`);
  const crsResult = await extractBrochureUrlFromCRS(crd);
  let brochureUrl = crsResult.brochureUrl;
  console.log(`[DEBUG] Cache: CRS result for CRD ${crd}:`, {
    brochureUrl: crsResult.brochureUrl,
    error: crsResult.error,
  });

  // If CRS extraction failed, try multiple fallback methods
  if (!brochureUrl) {
    console.log(
      `[DEBUG] Cache: CRS extraction failed for CRD ${crd}, trying fallback methods`
    );

    // Try the SEC API first (most reliable)
    brochureUrl = await getBrochureUrlFromSecApi(crd);
    console.log(`[DEBUG] Cache: SEC API result for CRD ${crd}:`, brochureUrl);

    // If still no URL, try the direct API endpoints
    if (!brochureUrl) {
      console.log(`[DEBUG] Cache: SEC API failed, trying direct API endpoints`);
      brochureUrl = await getBrochureUrlWithFallbacks(crd);
      console.log(
        `[DEBUG] Cache: Direct API fallback result for CRD ${crd}:`,
        brochureUrl
      );
    }

    // If still no URL, try the original firm summary fallback
    if (!brochureUrl) {
      console.log(
        `[DEBUG] Cache: SPA scraper failed, trying firm summary fallback`
      );
      brochureUrl = await brochureFromFirmSummary(crd);
      console.log(
        `[DEBUG] Cache: Firm summary fallback result for CRD ${crd}:`,
        brochureUrl
      );
    }
  }

  if (!brochureUrl) {
    const notFoundData: CachedFirm = {
      crsUrl: crsResult.crsUrl,
      brochureUrl: null,
      sha256: null,
      lastChecked: new Date().toISOString(),
      error: 'No brochure URL found via CRS or firm summary',
      isNotFound: true,
    };
    setCachedFirm(crd, notFoundData);

    return null;
  }

  const hashResult = await hashPdfFromUrl(brochureUrl);

  const cachedData: CachedFirm = {
    crsUrl: crsResult.crsUrl,
    brochureUrl: brochureUrl,
    sha256: hashResult?.sha256 || null,
    lastChecked: new Date().toISOString(),
    error: crsResult.error,
    isNotFound: false,
  };

  setCachedFirm(crd, cachedData);

  return {
    brochureUrl: brochureUrl,
    sha256: hashResult?.sha256 || '',
    lastChecked: cachedData.lastChecked,
    error: crsResult.error,
  };
}

/**
 * Clear cache (useful for testing or manual refresh)
 */
export function clearCache(): void {
  cache.clear();
}

/**
 * Get cache stats
 */
export function getCacheStats() {
  return {
    size: cache.size,
    max: cache.max,
    ttl: cache.ttl,
  };
}
