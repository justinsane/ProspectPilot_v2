import { NextResponse } from 'next/server';
import { getCRSData } from '@/lib/cache';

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
    const result = await getCRSData(crdNumber);

    return NextResponse.json({
      crd: crdNumber,
      crsUrl: result.crsUrl,
      brochureUrl: result.brochureUrl,
      error: result.error,
    });
  } catch (error) {
    console.error('Error in /api/firm/crs:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
