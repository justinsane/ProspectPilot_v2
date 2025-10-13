import { NextResponse } from 'next/server';
import { getBrochureData } from '@/lib/cache';
import { loadFirmIndex } from '@/lib/firmIndex';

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
    const result = await getBrochureData(crdNumber);

    // Get website URL from firm data
    const firmData = loadFirmIndex();
    const firm = firmData.find(f => f.crd === crdNumber);
    const websiteUrl = firm?.websiteUrl;

    if (!result) {
      return NextResponse.json({
        crd: crdNumber,
        websiteUrl,
        brochureUrl: null,
        sha256: null,
        lastChecked: new Date().toISOString(),
        error: 'No brochure URL found in CRS',
      });
    }

    return NextResponse.json({
      crd: crdNumber,
      websiteUrl,
      brochureUrl: result.brochureUrl,
      sha256: result.sha256,
      lastChecked: result.lastChecked,
      error: result.error,
    });
  } catch (error) {
    console.error('Error in /api/firm/brochure:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
