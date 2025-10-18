import {
  supabase,
  type BrochureVersion,
  type AdvSnippet,
  type AdvFeature,
} from './supabase';
import { Chunk } from './advChunk';
import { FeaturePayload } from './advFeatures';

/**
 * Upsert brochure version data
 */
export async function upsertBrochureVersion(data: {
  crd: number;
  hash: string;
  brochureUrl: string;
  lastModified?: string;
  bytesLen?: number;
}): Promise<void> {
  try {
    console.log(`[ADV2A DB] Upserting brochure version for CRD ${data.crd}`);

    // First, set all existing versions for this CRD to is_current = false
    const { error: updateError } = await supabase
      .from('adv_brochure_versions')
      .update({ is_current: false })
      .eq('crd', data.crd);

    if (updateError) {
      console.error(
        `[ADV2A DB] Error updating existing versions:`,
        updateError
      );
    }

    // Insert new version with is_current = true
    const { error } = await supabase.from('adv_brochure_versions').upsert({
      crd: data.crd,
      hash: data.hash,
      brochure_url: data.brochureUrl,
      last_modified: data.lastModified,
      bytes_len: data.bytesLen,
      is_current: true,
    });

    if (error) {
      console.error(`[ADV2A DB] Error upserting brochure version:`, error);
      throw new Error(`Failed to upsert brochure version: ${error.message}`);
    }

    console.log(`[ADV2A DB] Brochure version upserted successfully`);
  } catch (error) {
    console.error(
      `Error upserting brochure version for CRD ${data.crd}:`,
      error
    );
    throw error;
  }
}

/**
 * Insert snippets in batch
 */
export async function insertSnippets(
  snippets: Chunk[],
  hash: string
): Promise<void> {
  try {
    console.log(
      `[ADV2A DB] Inserting ${snippets.length} snippets for hash ${hash}`
    );

    const snippetData: Omit<AdvSnippet, 'id'>[] = snippets.map(chunk => ({
      crd: chunk.crd,
      hash: hash, // Use the actual hash from the brochure version
      item: chunk.item,
      page_start: chunk.pageStart,
      page_end: chunk.pageEnd,
      content_md: chunk.contentMd,
    }));

    const { error } = await supabase.from('adv_snippets').insert(snippetData);

    if (error) {
      console.error(`[ADV2A DB] Error inserting snippets:`, error);
      throw new Error(`Failed to insert snippets: ${error.message}`);
    }

    console.log(`[ADV2A DB] Snippets inserted successfully`);
  } catch (error) {
    console.error(`Error inserting snippets:`, error);
    throw error;
  }
}

/**
 * Upsert features data
 */
export async function upsertFeatures(
  crd: number,
  hash: string,
  features: FeaturePayload
): Promise<void> {
  try {
    const { error } = await supabase.from('adv_features').upsert({
      crd,
      hash,
      active_phrase_score: features.activeScore,
      passive_phrase_score: features.passiveScore,
      mentions_sma: features.mentionsSma,
      mentions_active_etf: features.mentionsActiveEtf,
      research_style: features.researchStyle,
      notes: features.notes,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      throw new Error(`Failed to upsert features: ${error.message}`);
    }
  } catch (error) {
    console.error(`Error upserting features for CRD ${crd}:`, error);
    throw error;
  }
}

/**
 * Get current brochure hash for a CRD
 */
export async function getCurrentBrochureHash(
  crd: number
): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from('adv_brochure_versions')
      .select('hash')
      .eq('crd', crd)
      .eq('is_current', true)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No current version found
      }
      throw new Error(`Failed to get current brochure hash: ${error.message}`);
    }

    return data?.hash || null;
  } catch (error) {
    console.error(`Error getting current brochure hash for CRD ${crd}:`, error);
    throw error;
  }
}

/**
 * Get snippets for a CRD
 */
export async function getSnippets(crd: number): Promise<AdvSnippet[]> {
  try {
    // Get current hash first
    const currentHash = await getCurrentBrochureHash(crd);
    if (!currentHash) {
      return [];
    }

    const { data, error } = await supabase
      .from('adv_snippets')
      .select('*')
      .eq('crd', crd)
      .eq('hash', currentHash)
      .order('item', { ascending: true });

    if (error) {
      throw new Error(`Failed to get snippets: ${error.message}`);
    }

    return data || [];
  } catch (error) {
    console.error(`Error getting snippets for CRD ${crd}:`, error);
    throw error;
  }
}

/**
 * Get features for a CRD
 */
export async function getFeatures(crd: number): Promise<AdvFeature | null> {
  try {
    const { data, error } = await supabase
      .from('adv_features')
      .select('*')
      .eq('crd', crd)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // No features found
      }
      throw new Error(`Failed to get features: ${error.message}`);
    }

    return data;
  } catch (error) {
    console.error(`Error getting features for CRD ${crd}:`, error);
    throw error;
  }
}
