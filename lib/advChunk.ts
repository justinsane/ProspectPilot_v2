import { FilteredSegment } from './advFilter';

export type Chunk = {
  crd: number;
  item: string;
  pageStart: number;
  pageEnd: number;
  contentMd: string;
  metadata: {
    activeScore: number;
    passiveScore: number;
    chunkIndex: number;
    totalChunks: number;
  };
};

/**
 * Chunk filtered segments into 400-800 token chunks with overlap
 */
export function chunkSegments(
  filtered: FilteredSegment[],
  crd: number
): Chunk[] {
  const chunks: Chunk[] = [];

  for (const segment of filtered) {
    const segmentChunks = chunkSegment(segment, crd);
    chunks.push(...segmentChunks);
  }

  return chunks;
}

/**
 * Chunk a single segment
 */
function chunkSegment(segment: FilteredSegment, crd: number): Chunk[] {
  const chunks: Chunk[] = [];
  const content = segment.content;

  // Split into paragraphs first
  const paragraphs = content.split(/\n\s*\n/).filter(p => p.trim().length > 0);

  let currentChunk = '';
  let chunkIndex = 0;

  for (let i = 0; i < paragraphs.length; i++) {
    const paragraph = paragraphs[i].trim();
    const testChunk = currentChunk + (currentChunk ? '\n\n' : '') + paragraph;

    // Estimate tokens (rough approximation: 1 token ≈ 4 characters)
    const estimatedTokens = testChunk.length / 4;

    if (estimatedTokens > 800 && currentChunk) {
      // Create chunk from current content
      const chunk = createChunk(
        crd,
        segment,
        currentChunk,
        chunkIndex,
        chunks.length
      );
      chunks.push(chunk);

      // Start new chunk with overlap (last 20% of previous chunk)
      const overlapSize = Math.floor(currentChunk.length * 0.2);
      currentChunk = currentChunk.slice(-overlapSize) + '\n\n' + paragraph;
      chunkIndex++;
    } else {
      currentChunk = testChunk;
    }
  }

  // Add final chunk if there's content
  if (currentChunk.trim()) {
    const chunk = createChunk(
      crd,
      segment,
      currentChunk,
      chunkIndex,
      chunks.length
    );
    chunks.push(chunk);
  }

  return chunks;
}

/**
 * Create a chunk with metadata
 */
function createChunk(
  crd: number,
  segment: FilteredSegment,
  content: string,
  chunkIndex: number,
  totalChunks: number
): Chunk {
  // Convert to Markdown with section headers
  const contentMd = `## ${segment.item}\n\n${content}\n\n*Pages ${segment.pageStart}-${segment.pageEnd}*`;

  return {
    crd,
    item: segment.item,
    pageStart: segment.pageStart,
    pageEnd: segment.pageEnd,
    contentMd,
    metadata: {
      activeScore: segment.activeScore,
      passiveScore: segment.passiveScore,
      chunkIndex,
      totalChunks,
    },
  };
}
