import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import {
  calculateProspectScore,
  getProspectLevel,
  ProspectData,
  ProspectFeatures,
  ProspectSnippet,
} from '@/lib/prospectScore';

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

    // Fetch features data
    const { data: features, error: featuresError } = await supabase
      .from('adv_features')
      .select('*')
      .eq('crd', crdNumber)
      .single();

    if (featuresError || !features) {
      return NextResponse.json(
        { error: 'No prospect data found for this CRD' },
        { status: 404 }
      );
    }

    // Fetch snippets data
    const { data: snippets, error: snippetsError } = await supabase
      .from('adv_snippets')
      .select('*')
      .eq('crd', crdNumber)
      .order('id');

    if (snippetsError) {
      console.warn('Error fetching snippets:', snippetsError);
    }

    // Fetch brochure version data
    const { data: brochure, error: brochureError } = await supabase
      .from('adv_brochure_versions')
      .select('*')
      .eq('crd', crdNumber)
      .eq('is_current', true)
      .single();

    if (brochureError) {
      console.warn('Error fetching brochure:', brochureError);
    }

    // Fetch firm data for website URL
    const { data: firm, error: firmError } = await supabase
      .from('ria_firms')
      .select('website_url, last_checked')
      .eq('crd', crdNumber)
      .single();

    if (firmError) {
      console.warn('Error fetching firm data:', firmError);
    }

    // Calculate prospect score
    const score = calculateProspectScore(
      features.active_phrase_score,
      features.passive_phrase_score
    );
    const level = getProspectLevel(score);

    // Transform features data
    const prospectFeatures: ProspectFeatures = {
      activeScore: features.active_phrase_score || 0,
      passiveScore: features.passive_phrase_score || 0,
      mentionsSma: features.mentions_sma || false,
      mentionsActiveEtf: features.mentions_active_etf || false,
      researchStyle: features.research_style || [],
      notes: features.notes || '',
    };

    // Transform snippets data
    const prospectSnippets: ProspectSnippet[] = (snippets || []).map(
      snippet => {
        console.log(
          `[PROSPECT_DEBUG] Snippet ${snippet.id}: pageStart=${snippet.page_start}, pageEnd=${snippet.page_end}`
        );
        return {
          id: snippet.id,
          item: snippet.item,
          contentMd: snippet.content_md,
          pageStart: snippet.page_start,
          pageEnd: snippet.page_end,
        };
      }
    );

    // Build response
    const prospectData: ProspectData = {
      crd: crdNumber,
      score,
      level,
      features: prospectFeatures,
      snippets: prospectSnippets,
      brochureUrl: brochure?.brochure_url,
      websiteUrl: firm?.website_url,
      lastChecked: firm?.last_checked || brochure?.fetched_at,
    };

    return NextResponse.json(prospectData);
  } catch (error) {
    console.error('[PROSPECT] Error in prospect endpoint:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
