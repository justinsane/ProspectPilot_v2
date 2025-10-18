import { NextResponse } from 'next/server';
import { getBrochureUrlFromSecApi } from '@/lib/secApi';
import { downloadBrochurePdf } from '@/lib/sec';
import { extractTextFromPdf } from '@/lib/advExtract';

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
    console.log(`[ADV2A Debug] Starting text analysis for CRD ${crdNumber}`);

    // Get brochure URL
    const brochureUrl = await getBrochureUrlFromSecApi(crdNumber);
    if (!brochureUrl) {
      return NextResponse.json({ error: 'No brochure URL found' });
    }

    // Download PDF
    const pdfData = await downloadBrochurePdf(brochureUrl);
    if (!pdfData) {
      return NextResponse.json({ error: 'Failed to download PDF' });
    }

    // Extract text
    const text = await extractTextFromPdf(pdfData.buffer);

    // Look for Item patterns in the text
    const itemMatches = [];
    const patterns = [
      /ITEM\s+4[:\s]*Advisory\s+Business/gi,
      /ITEM\s+7[:\s]*Types\s+of\s+Clients/gi,
      /ITEM\s+8[:\s]*Methods\s+of\s+Analysis[,\s]*Investment\s+Strategies\s+and\s+Risk/gi,
      /ITEM\s+10[:\s]*Other\s+Financial\s+Industry\s+Activities\s+and\s+Affiliations/gi,
      /ITEM\s+12[:\s]*Brokerage\s+Practices/gi,
      /ITEM\s+17[:\s]*Voting\s+Client\s+Securities/gi,
    ];

    for (let i = 0; i < patterns.length; i++) {
      const pattern = patterns[i];
      const matches = [...text.matchAll(pattern)];
      itemMatches.push({
        pattern: pattern.toString(),
        matches: matches.map(m => ({
          match: m[0],
          index: m.index,
          context: text.substring(Math.max(0, m.index! - 50), m.index! + 100),
        })),
      });
    }

    // Also look for any "ITEM" patterns
    const allItemMatches = [...text.matchAll(/ITEM\s+\d+/gi)];
    const itemNumbers = allItemMatches.map(m => ({
      match: m[0],
      index: m.index,
      context: text.substring(Math.max(0, m.index! - 30), m.index! + 50),
    }));

    return NextResponse.json({
      crd: crdNumber,
      textLength: text.length,
      itemMatches,
      allItems: itemNumbers,
      textSample: text.substring(0, 5000), // First 5000 chars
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
