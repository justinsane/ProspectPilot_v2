import crypto from 'node:crypto';
import pdf from 'pdf-parse';
import * as pdfjsLib from 'pdfjs-dist';
import 'pdfjs-dist/build/pdf.worker.mjs'; // required for Node

const USER_AGENT = 'ProspectPilot/1.0 (contact: justin@example.com)';
const BROCHURE_URL_REGEX =
  /https:\/\/files\.adviserinfo\.sec\.gov\/IAPD\/Content\/Common\/crd_iapd_Brochure\.aspx\?BRCHR_VRSN_ID=\d+/i;

export type CRSResult = {
  crsUrl: string;
  brochureUrl: string | null;
  error?: string;
};

export type BrochureResult = {
  brochureUrl: string;
  sha256: string;
  lastChecked: string;
  error?: string;
};

/**
 * Construct CRS URL for a given CRD number
 */
export function crsUrlFor(crd: number): string {
  return `https://reports.adviserinfo.sec.gov/crs/crs_${crd}.pdf`;
}

/**
 * Fetch CRS PDF and extract brochure URL with retry logic
 * Tries text extraction first, then PDF link annotations as fallback
 */
export async function extractBrochureUrlFromCRS(
  crd: number
): Promise<CRSResult> {
  const crsUrl = crsUrlFor(crd);

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetch(crsUrl, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (!response.ok) {
        if (attempt === 2) {
          return {
            crsUrl,
            brochureUrl: null,
            error: `CRS PDF not found (${response.status}: ${response.statusText})`,
          };
        }
        continue; // Retry on first attempt
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      console.log(
        `[DEBUG] CRD ${crd}: Buffer type: ${buffer.constructor.name}, length: ${buffer.length}`
      );

      // 1) Try text extraction first (fast path)
      const pdfData = await pdf(buffer);
      const text = pdfData.text;
      console.log(
        `[DEBUG] CRD ${crd}: Text extraction found ${text.length} characters`
      );
      const textMatch = text.match(BROCHURE_URL_REGEX);
      if (textMatch) {
        console.log(
          `[DEBUG] CRD ${crd}: Found brochure URL in text: ${textMatch[0]}`
        );
        return {
          crsUrl,
          brochureUrl: textMatch[0],
        };
      }

      // 2) Try PDF link annotations (fallback for embedded links)
      try {
        // Convert Buffer to Uint8Array for PDF.js
        const uint8Array = new Uint8Array(buffer);
        console.log(
          `[DEBUG] CRD ${crd}: Converted to Uint8Array, length: ${uint8Array.length}`
        );
        const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
        const pdfDoc = await loadingTask.promise;

        console.log(
          `[DEBUG] CRD ${crd}: PDF.js loaded successfully, ${pdfDoc.numPages} pages`
        );
        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const annotations = await page.getAnnotations();
          console.log(
            `[DEBUG] CRD ${crd}: Page ${i} has ${annotations.length} annotations`
          );

          for (const annotation of annotations) {
            const uri =
              (annotation as any).url || (annotation as any).dest?.url || null;
            if (uri) {
              console.log(`[DEBUG] CRD ${crd}: Found annotation URL: ${uri}`);
              if (BROCHURE_URL_REGEX.test(uri)) {
                console.log(
                  `[DEBUG] CRD ${crd}: Found brochure URL in annotation: ${uri}`
                );
                await pdfDoc.cleanup();
                await pdfDoc.destroy();
                return {
                  crsUrl,
                  brochureUrl: uri,
                };
              }
            }
          }
        }

        await pdfDoc.cleanup();
        await pdfDoc.destroy();
      } catch (pdfjsError) {
        console.warn(
          `PDF.js annotation extraction failed for CRD ${crd}:`,
          pdfjsError
        );
      }

      // No brochure URL found in text or annotations
      console.log(
        `[DEBUG] CRD ${crd}: No brochure URL found in text or annotations`
      );
      return {
        crsUrl,
        brochureUrl: null,
      };
    } catch (error) {
      if (attempt === 2) {
        return {
          crsUrl,
          brochureUrl: null,
          error: `Failed to fetch or parse CRS PDF: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`,
        };
      }

      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return {
    crsUrl,
    brochureUrl: null,
    error: 'Max retries exceeded',
  };
}

/**
 * Fetch brochure PDF and compute SHA256 hash
 */
export async function hashPdfFromUrl(
  pdfUrl: string
): Promise<{ sha256: string } | null> {
  try {
    const response = await fetch(pdfUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(15000), // 15 second timeout for brochure PDF
    });

    if (!response.ok) {
      return null;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    return { sha256 };
  } catch (error) {
    console.error(`Error hashing PDF from ${pdfUrl}:`, error);
    return null;
  }
}

/**
 * Download brochure PDF and return full metadata
 */
export async function downloadBrochurePdf(
  pdfUrl: string
): Promise<{
  buffer: Buffer;
  sha256: string;
  lastModified?: string;
  bytesLen: number;
} | null> {
  try {
    const response = await fetch(pdfUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(15000), // 15 second timeout for brochure PDF
    });

    if (!response.ok) {
      return null;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const lastModified = response.headers.get('last-modified') || undefined;

    return {
      buffer,
      sha256,
      lastModified,
      bytesLen: buffer.length,
    };
  } catch (error) {
    console.error(`Error downloading PDF from ${pdfUrl}:`, error);
    return null;
  }
}

/**
 * Get brochure URL and hash in one call
 */
export async function getBrochureWithHash(
  crd: number
): Promise<BrochureResult | null> {
  const crsResult = await extractBrochureUrlFromCRS(crd);

  if (!crsResult.brochureUrl) {
    return null;
  }

  const hashResult = await hashPdfFromUrl(crsResult.brochureUrl);

  return {
    brochureUrl: crsResult.brochureUrl,
    sha256: hashResult?.sha256 || '',
    lastChecked: new Date().toISOString(),
    error: crsResult.error,
  };
}
