import { NextResponse } from 'next/server';
import { getCurrentBrochureHash, getSnippets, getFeatures } from '@/lib/advDb';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const crd = searchParams.get('crd');

    if (!crd || isNaN(Number(crd))) {
      return NextResponse.json(
        { error: 'Valid CRD number is required' },
        { status: 400 }
      );
    }

    const crdNumber = Number(crd);
    console.log(`[ADV2A] Getting status for CRD ${crdNumber}`);

    // Get current hash
    const currentHash = await getCurrentBrochureHash(crdNumber);
    if (!currentHash) {
      return NextResponse.json({
        crd: crdNumber,
        hasData: false,
        currentHash: null,
        fetchedAt: null,
        snippetCount: 0,
        features: null,
      });
    }

    // Get snippets and features
    const [snippets, features] = await Promise.all([
      getSnippets(crdNumber),
      getFeatures(crdNumber),
    ]);

    return NextResponse.json({
      crd: crdNumber,
      hasData: true,
      currentHash,
      snippetCount: snippets.length,
      features: features
        ? {
            activeScore: features.active_phrase_score,
            passiveScore: features.passive_phrase_score,
            mentionsSma: features.mentions_sma,
            mentionsActiveEtf: features.mentions_active_etf,
            researchStyle: features.research_style,
            notes: features.notes,
            updatedAt: features.updated_at,
          }
        : null,
    });
  } catch (error) {
    console.error('[ADV2A] Error in status endpoint:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
