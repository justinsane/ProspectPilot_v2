import { NextResponse } from 'next/server';
import { getBrochureUrlFromSecApi } from '@/lib/secApi';
import { downloadBrochurePdf } from '@/lib/sec';
import { extractTextFromPdf } from '@/lib/advExtract';
import { segmentByItems } from '@/lib/advSegment';
import { filterPertinentContent } from '@/lib/advFilter';
import { chunkSegments } from '@/lib/advChunk';
import { extractFeatures } from '@/lib/advFeatures';
import { storeBrochurePdf, storeExtractedText } from '@/lib/advStorage';
import {
  upsertBrochureVersion,
  insertSnippets,
  upsertFeatures,
} from '@/lib/advDb';

export async function POST(req: Request) {
  try {
    const { crd } = await req.json();

    if (!crd || isNaN(Number(crd))) {
      return NextResponse.json(
        { error: 'Valid CRD number is required' },
        { status: 400 }
      );
    }

    const crdNumber = Number(crd);
    console.log(
      `[ADV2A Test] Starting forced re-processing for CRD ${crdNumber}`
    );

    // Step 1: Locate brochure URL
    const brochureUrl = await getBrochureUrlFromSecApi(crdNumber);
    if (!brochureUrl) {
      return NextResponse.json(
        { error: 'No brochure URL found for this CRD' },
        { status: 404 }
      );
    }

    // Step 2: Download PDF and compute hash
    const pdfData = await downloadBrochurePdf(brochureUrl);
    if (!pdfData) {
      return NextResponse.json(
        { error: 'Failed to download brochure PDF' },
        { status: 500 }
      );
    }

    // Step 3: Extract text
    const text = await extractTextFromPdf(pdfData.buffer);

    // Step 4: Segment by Items
    const segments = segmentByItems(text);
    console.log(`[ADV2A Test] Found ${segments.length} segments`);

    // Step 5: Filter pertinent content
    const filteredSegments = filterPertinentContent(segments);
    console.log(
      `[ADV2A Test] Found ${filteredSegments.length} filtered segments`
    );

    // Step 6: Chunk & normalize
    const chunks = chunkSegments(filteredSegments, crdNumber);
    console.log(`[ADV2A Test] Created ${chunks.length} chunks`);

    // Step 7: Extract features
    const features = extractFeatures(chunks);

    // Step 8: Store PDF + text in Storage
    const pdfUrl = await storeBrochurePdf(
      crdNumber,
      pdfData.sha256,
      pdfData.buffer
    );
    const textUrl = await storeExtractedText(crdNumber, pdfData.sha256, text);

    // Step 9: Store snippets + features in Postgres
    await upsertBrochureVersion({
      crd: crdNumber,
      hash: pdfData.sha256,
      brochureUrl,
      lastModified: pdfData.lastModified,
      bytesLen: pdfData.bytesLen,
    });

    await Promise.all([
      insertSnippets(chunks, pdfData.sha256),
      upsertFeatures(crdNumber, pdfData.sha256, features),
    ]);

    console.log(
      `[ADV2A Test] Completed forced re-processing for CRD ${crdNumber}`
    );

    return NextResponse.json({
      crd: crdNumber,
      hash: pdfData.sha256,
      snippetCount: chunks.length,
      isCurrent: true,
      storageUrls: {
        pdf: pdfUrl,
        text: textUrl,
      },
      segments: segments.length,
      filteredSegments: filteredSegments.length,
      chunks: chunks.length,
      features,
    });
  } catch (error) {
    console.error('[ADV2A Test] Error in test endpoint:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
