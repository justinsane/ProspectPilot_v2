import { NextResponse } from 'next/server';
import { getBrochureData } from '@/lib/cache';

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

    if (!result) {
      return NextResponse.json({
        crd: crdNumber,
        brochureUrl: null,
        sha256: null,
        lastChecked: new Date().toISOString(),
        error: 'No brochure URL found in CRS',
      });
    }

    return NextResponse.json({
      crd: crdNumber,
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
