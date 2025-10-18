import { NextResponse } from 'next/server';
import { getBrochureUrlFromSecApi } from '@/lib/secApi';
import { downloadBrochurePdf } from '@/lib/sec';
import { extractTextFromPdf } from '@/lib/advExtract';
import { segmentByItems } from '@/lib/advSegment';
import { filterPertinentContent } from '@/lib/advFilter';
import { chunkSegments } from '@/lib/advChunk';
import { extractFeatures } from '@/lib/advFeatures';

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
    console.log(`[ADV2A Debug] Starting debug for CRD ${crdNumber}`);

    // Step 1: Get brochure URL
    const brochureUrl = await getBrochureUrlFromSecApi(crdNumber);
    if (!brochureUrl) {
      return NextResponse.json({ error: 'No brochure URL found' });
    }

    // Step 2: Download PDF
    const pdfData = await downloadBrochurePdf(brochureUrl);
    if (!pdfData) {
      return NextResponse.json({ error: 'Failed to download PDF' });
    }

    // Step 3: Extract text
    const text = await extractTextFromPdf(pdfData.buffer);
    const textPreview = text.substring(0, 2000); // First 2000 chars

    // Step 4: Test segmentation
    const segments = segmentByItems(text);
    console.log(`[ADV2A Debug] Found ${segments.length} segments`);

    // Step 5: Test filtering
    const filteredSegments = filterPertinentContent(segments);
    console.log(
      `[ADV2A Debug] Found ${filteredSegments.length} filtered segments`
    );

    // Step 6: Test chunking
    const chunks = chunkSegments(filteredSegments, crdNumber);
    console.log(`[ADV2A Debug] Created ${chunks.length} chunks`);

    // Step 7: Test features
    const features = extractFeatures(chunks);

    return NextResponse.json({
      crd: crdNumber,
      brochureUrl,
      hash: pdfData.sha256,
      textPreview,
      textLength: text.length,
      segments: segments.map(s => ({
        item: s.item,
        contentLength: s.content.length,
        pageStart: s.pageStart,
        pageEnd: s.pageEnd,
        contentPreview: s.content.substring(0, 200),
      })),
      filteredSegments: filteredSegments.length,
      chunks: chunks.length,
      features,
    });
  } catch (error) {
    console.error('[ADV2A Debug] Error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
