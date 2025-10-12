import { NextResponse } from 'next/server';
import { resolveFirm, type SearchQuery } from '@/lib/match';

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

    return NextResponse.json({
      candidates: candidates.map(c => ({
        crd: c.crd,
        name: c.name,
        city: c.city,
        state: c.state,
        confidence: c.confidence,
      })),
    });
  } catch (error) {
    console.error('Error in /api/firm/resolve:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
