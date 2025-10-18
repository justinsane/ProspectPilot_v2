import { Chunk } from './advChunk';

export type FeaturePayload = {
  activeScore: number;
  passiveScore: number;
  mentionsSma: boolean;
  mentionsActiveEtf: boolean;
  researchStyle: string[];
  notes: string;
};

/**
 * Extract features from chunks for active management analysis
 */
export function extractFeatures(chunks: Chunk[]): FeaturePayload {
  let totalActiveScore = 0;
  let totalPassiveScore = 0;
  let mentionsSma = false;
  let mentionsActiveEtf = false;
  const researchStyles = new Set<string>();
  const notes: string[] = [];

  for (const chunk of chunks) {
    // Aggregate scores
    totalActiveScore += chunk.metadata.activeScore;
    totalPassiveScore += chunk.metadata.passiveScore;

    // Check for specific mentions
    const content = chunk.contentMd.toLowerCase();

    if (content.includes('sma') || content.includes('separately managed')) {
      mentionsSma = true;
    }

    if (
      content.includes('active etf') ||
      content.includes('actively managed etf')
    ) {
      mentionsActiveEtf = true;
    }

    // Detect research styles
    if (
      content.includes('fundamental research') ||
      content.includes('fundamental analysis')
    ) {
      researchStyles.add('fundamental');
    }

    if (
      content.includes('quantitative research') ||
      content.includes('quantitative analysis')
    ) {
      researchStyles.add('quantitative');
    }

    if (
      content.includes('technical analysis') ||
      content.includes('chart analysis')
    ) {
      researchStyles.add('technical');
    }

    // Extract notable phrases for notes
    if (chunk.metadata.activeScore > 5) {
      notes.push(
        `High active score in ${chunk.item}: ${chunk.metadata.activeScore}`
      );
    }

    if (chunk.metadata.passiveScore > 5) {
      notes.push(
        `High passive score in ${chunk.item}: ${chunk.metadata.passiveScore}`
      );
    }
  }

  // Normalize scores (0-100 scale)
  const maxPossibleScore = chunks.length * 10; // Assuming max 10 points per chunk
  const normalizedActiveScore = Math.min(
    100,
    (totalActiveScore / maxPossibleScore) * 100
  );
  const normalizedPassiveScore = Math.min(
    100,
    (totalPassiveScore / maxPossibleScore) * 100
  );

  return {
    activeScore: Math.round(normalizedActiveScore * 100) / 100,
    passiveScore: Math.round(normalizedPassiveScore * 100) / 100,
    mentionsSma,
    mentionsActiveEtf,
    researchStyle: Array.from(researchStyles),
    notes: notes.join('; '),
  };
}
