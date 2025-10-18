export interface ProspectFeatures {
  activeScore: number;
  passiveScore: number;
  mentionsSma: boolean;
  mentionsActiveEtf: boolean;
  researchStyle: string[];
  notes: string;
}

export interface ProspectSnippet {
  id: number;
  item: string;
  contentMd: string;
  pageStart: number;
  pageEnd: number;
}

export interface ProspectData {
  crd: number;
  score: number;
  level: 'Cold' | 'Warm' | 'Hot';
  features: ProspectFeatures;
  snippets: ProspectSnippet[];
  brochureUrl?: string;
  websiteUrl?: string;
  lastChecked?: string;
}

/**
 * Calculate prospect score using simple formula
 */
export function calculateProspectScore(
  activeScore: number,
  passiveScore: number
): number {
  const total = activeScore + passiveScore;
  if (total === 0) return 0;
  return Math.round((activeScore / total) * 100);
}

/**
 * Get prospect level based on score
 */
export function getProspectLevel(score: number): 'Cold' | 'Warm' | 'Hot' {
  if (score >= 70) return 'Hot';
  if (score >= 40) return 'Warm';
  return 'Cold';
}

/**
 * Get color class for prospect score
 */
export function getProspectColor(score: number): string {
  if (score >= 70) return 'text-green-600';
  if (score >= 40) return 'text-yellow-600';
  return 'text-red-600';
}

/**
 * Get background color class for prospect score
 */
export function getProspectBgColor(score: number): string {
  if (score >= 70) return 'bg-green-50 border-green-200';
  if (score >= 40) return 'bg-yellow-50 border-yellow-200';
  return 'bg-red-50 border-red-200';
}

/**
 * Generate fit explanation based on features
 */
export function generateFitExplanation(features: ProspectFeatures): string[] {
  const explanations: string[] = [];

  if (features.activeScore > 50) {
    explanations.push(
      `High active management score (${features.activeScore}) indicates strong security selection`
    );
  }

  if (features.mentionsSma) {
    explanations.push(
      'Mentions SMAs - potential for separately managed account products'
    );
  }

  if (features.mentionsActiveEtf) {
    explanations.push(
      'References active ETFs - good fit for active ETF strategies'
    );
  }

  if (features.researchStyle.length > 0) {
    explanations.push(
      `Uses ${features.researchStyle.join(
        ' and '
      )} research - sophisticated investment approach`
    );
  }

  if (features.passiveScore > features.activeScore) {
    explanations.push(
      'Higher passive score suggests index-focused approach - may be challenging for active products'
    );
  }

  if (explanations.length === 0) {
    explanations.push('Limited active management indicators found in ADV');
  }

  return explanations.slice(0, 3); // Limit to 3 bullets
}

/**
 * Get flight level metaphor for score
 */
export function getFlightLevel(score: number): string {
  if (score >= 70) return 'FL 350+ (High Altitude)';
  if (score >= 40) return 'FL 200-350 (Cruising)';
  return 'FL 0-200 (Low Altitude)';
}

/**
 * Get aviation-themed description for prospect level
 */
export function getAviationDescription(level: 'Cold' | 'Warm' | 'Hot'): string {
  switch (level) {
    case 'Hot':
      return 'Clear skies ahead - this prospect is ready for takeoff!';
    case 'Warm':
      return 'Some turbulence expected - approach with caution and preparation';
    case 'Cold':
      return 'Stormy weather - this prospect may need significant warming up';
  }
}
