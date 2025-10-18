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
  getCurrentBrochureHash,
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
    console.log(`[ADV2A] Starting ingestion for CRD ${crdNumber}`);

    // Step 1: Locate brochure URL
    console.log(`[ADV2A] Step 1: Locating brochure URL for CRD ${crdNumber}`);
    const brochureUrl = await getBrochureUrlFromSecApi(crdNumber);

    if (!brochureUrl) {
      return NextResponse.json(
        { error: 'No brochure URL found for this CRD' },
        { status: 404 }
      );
    }

    // Step 2: Download PDF and compute hash
    console.log(`[ADV2A] Step 2: Downloading PDF for CRD ${crdNumber}`);
    const pdfData = await downloadBrochurePdf(brochureUrl);

    if (!pdfData) {
      return NextResponse.json(
        { error: 'Failed to download brochure PDF' },
        { status: 500 }
      );
    }

    // Step 3: Check if hash already exists (skip if unchanged)
    console.log(`[ADV2A] Step 3: Checking if hash exists for CRD ${crdNumber}`);
    const existingHash = await getCurrentBrochureHash(crdNumber);
    if (existingHash === pdfData.sha256) {
      return NextResponse.json({
        crd: crdNumber,
        hash: pdfData.sha256,
        snippetCount: 0,
        isCurrent: true,
        message: 'Brochure already processed with this hash',
      });
    }

    // Step 4: Extract text
    console.log(`[ADV2A] Step 4: Extracting text for CRD ${crdNumber}`);
    const text = await extractTextFromPdf(pdfData.buffer);

    // Step 5: Segment by Items
    console.log(`[ADV2A] Step 5: Segmenting by Items for CRD ${crdNumber}`);
    const segments = segmentByItems(text);

    // Step 6: Filter pertinent content
    console.log(`[ADV2A] Step 6: Filtering content for CRD ${crdNumber}`);
    const filteredSegments = filterPertinentContent(segments);

    // Step 7: Chunk & normalize
    console.log(`[ADV2A] Step 7: Chunking content for CRD ${crdNumber}`);
    const chunks = chunkSegments(filteredSegments, crdNumber);

    // Step 8: Extract features
    console.log(`[ADV2A] Step 8: Extracting features for CRD ${crdNumber}`);
    const features = extractFeatures(chunks);

    // Step 9: Store PDF + text in Storage (sequential to avoid RLS issues)
    console.log(`[ADV2A] Step 9: Storing files for CRD ${crdNumber}`);
    const pdfUrl = await storeBrochurePdf(
      crdNumber,
      pdfData.sha256,
      pdfData.buffer
    );
    const textUrl = await storeExtractedText(crdNumber, pdfData.sha256, text);

    // Step 10: Store snippets + features in Postgres
    console.log(`[ADV2A] Step 10: Storing data for CRD ${crdNumber}`);

    // First, upsert the brochure version
    await upsertBrochureVersion({
      crd: crdNumber,
      hash: pdfData.sha256,
      brochureUrl,
      lastModified: pdfData.lastModified,
      bytesLen: pdfData.bytesLen,
    });

    // Then insert snippets and features (they depend on the brochure version)
    await Promise.all([
      insertSnippets(chunks, pdfData.sha256),
      upsertFeatures(crdNumber, pdfData.sha256, features),
    ]);

    console.log(`[ADV2A] Completed ingestion for CRD ${crdNumber}`);

    return NextResponse.json({
      crd: crdNumber,
      hash: pdfData.sha256,
      snippetCount: chunks.length,
      isCurrent: true,
      storageUrls: {
        pdf: pdfUrl,
        text: textUrl,
      },
    });
  } catch (error) {
    console.error('[ADV2A] Error in ingest endpoint:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
