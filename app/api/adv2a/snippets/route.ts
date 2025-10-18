import { NextResponse } from 'next/server';
import { getSnippets, getCurrentBrochureHash } from '@/lib/advDb';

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
    console.log(`[ADV2A] Getting snippets for CRD ${crdNumber}`);

    // Get current hash
    const currentHash = await getCurrentBrochureHash(crdNumber);
    if (!currentHash) {
      return NextResponse.json({
        crd: crdNumber,
        hash: null,
        snippets: [],
        message: 'No brochure data found for this CRD',
      });
    }

    // Get snippets
    const snippets = await getSnippets(crdNumber);

    return NextResponse.json({
      crd: crdNumber,
      hash: currentHash,
      snippets: snippets.map(snippet => ({
        item: snippet.item,
        pageStart: snippet.page_start,
        pageEnd: snippet.page_end,
        contentMd: snippet.content_md,
      })),
    });
  } catch (error) {
    console.error('[ADV2A] Error in snippets endpoint:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
