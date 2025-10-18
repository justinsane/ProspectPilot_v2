import pdf from 'pdf-parse';

/**
 * Extract text from PDF buffer with page tracking
 */
export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  try {
    const pdfData = await pdf(buffer);
    return pdfData.text;
  } catch (error) {
    console.error('Error extracting text from PDF:', error);
    throw new Error(
      `Failed to extract text from PDF: ${
        error instanceof Error ? error.message : 'Unknown error'
      }`
    );
  }
}

/**
 * Extract brochure version ID from URL
 */
export function extractBrochureVersionId(url: string): string | null {
  const match = url.match(/BRCHR_VRSN_ID=(\d+)/);
  return match ? match[1] : null;
}

/**
 * Count pages in extracted text using form feed characters
 */
export function countPages(text: string): number {
  return (text.match(/\f/g) || []).length + 1;
}

/**
 * Get page number for a given position in text
 */
export function getPageNumber(text: string, position: number): number {
  const beforePosition = text.substring(0, position);
  return (beforePosition.match(/\f/g) || []).length + 1;
}

/**
 * Extract text with page markers preserved
 */
export async function extractTextWithPageMarkers(buffer: Buffer): Promise<{
  text: string;
  pageCount: number;
}> {
  const text = await extractTextFromPdf(buffer);
  const pageCount = countPages(text);

  return { text, pageCount };
}
