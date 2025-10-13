import { NextResponse } from 'next/server';
import { resolveFirm, getTopMatch, type SearchQuery } from '@/lib/match';
import { getBrochureData } from '@/lib/cache';

export async function POST(req: Request) {
  try {
    const body: SearchQuery = await req.json();

    if (!body.firm || typeof body.firm !== 'string') {
      return NextResponse.json(
        { error: 'Firm name is required' },
        { status: 400 }
      );
    }

    const candidates = resolveFirm(body);

    if (candidates.length === 0) {
      return NextResponse.json({
        candidates: [],
      });
    }

    const topMatch = candidates[0];

    // If confidence is below 0.95 OR there are multiple high-confidence matches, return candidates for selection
    const hasMultipleHighConfidence =
      candidates.length > 1 && candidates[1].confidence > 0.8;
    if (topMatch.confidence < 0.95 || hasMultipleHighConfidence) {
      const candidateResults = candidates.slice(0, 3).map(c => ({
        crd: c.crd,
        name: c.name,
        city: c.city,
        state: c.state,
        confidence: c.confidence,
        websiteUrl: c.websiteUrl,
      }));
      return NextResponse.json({
        candidates: candidateResults,
      });
    }

    // High confidence match - fetch brochure data
    const brochureData = await getBrochureData(topMatch.crd);

    return NextResponse.json({
      crd: topMatch.crd,
      name: topMatch.name,
      city: topMatch.city,
      state: topMatch.state,
      confidence: topMatch.confidence,
      websiteUrl: topMatch.websiteUrl,
      crsUrl: `https://reports.adviserinfo.sec.gov/crs/crs_${topMatch.crd}.pdf`,
      brochureUrl: brochureData?.brochureUrl || null,
      sha256: brochureData?.sha256 || null,
      lastChecked: brochureData?.lastChecked || new Date().toISOString(),
      error: brochureData?.error,
    });
  } catch (error) {
    console.error('Error in /api/firm/lookup:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
