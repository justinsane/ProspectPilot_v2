const USER_AGENT = 'ProspectPilot/1.0 (contact: justin@example.com)';
const BROCHURE_ID_REGEX = /crd_iapd_Brochure\.aspx\?BRCHR_VRSN_ID=(\d+)/i;

/**
 * Extract brochure URL from firm summary HTML page
 * This is a fallback when CRS PDF doesn't contain the brochure link
 * Uses multiple strategies to handle SPA and dynamic content
 */
export async function brochureFromFirmSummary(
  crd: number
): Promise<string | null> {
  try {
    const url = `https://adviserinfo.sec.gov/firm/summary/${crd}`;
    console.log(
      `[DEBUG] IAPD Fallback: Fetching firm summary for CRD ${crd}: ${url}`
    );

    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
        Connection: 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
      signal: AbortSignal.timeout(15000), // 15 second timeout for SPA
    });

    if (!response.ok) {
      console.log(
        `[DEBUG] IAPD Fallback: Response not OK for CRD ${crd}: ${response.status}`
      );
      return null;
    }

    const html = await response.text();
    console.log(
      `[DEBUG] IAPD Fallback: HTML length for CRD ${crd}: ${html.length}`
    );

    // Strategy 1: Look for the exact pattern in HTML
    let match = html.match(BROCHURE_ID_REGEX);
    if (match && match[1]) {
      console.log(
        `[DEBUG] IAPD Fallback: Found brochure ID in HTML for CRD ${crd}: ${match[1]}`
      );
      return `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${match[1]}`;
    }

    // Strategy 2: Look for any BRCHR_VRSN_ID pattern (case insensitive)
    const brchrMatch = html.match(/BRCHR_VRSN_ID[=:](\d+)/i);
    if (brchrMatch && brchrMatch[1]) {
      console.log(
        `[DEBUG] IAPD Fallback: Found BRCHR_VRSN_ID in HTML for CRD ${crd}: ${brchrMatch[1]}`
      );
      return `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${brchrMatch[1]}`;
    }

    // Strategy 3: Look for any numeric ID that might be a brochure version
    const numericIdMatch = html.match(/BRCHR_VRSN_ID[=:]\s*(\d{6,})/i);
    if (numericIdMatch && numericIdMatch[1]) {
      console.log(
        `[DEBUG] IAPD Fallback: Found numeric ID in HTML for CRD ${crd}: ${numericIdMatch[1]}`
      );
      return `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${numericIdMatch[1]}`;
    }

    // Strategy 4: Look for any files.adviserinfo.sec.gov URL
    const filesMatch = html.match(
      /https:\/\/files\.adviserinfo\.sec\.gov\/[^"'\s]+/i
    );
    if (filesMatch && filesMatch[0]) {
      console.log(
        `[DEBUG] IAPD Fallback: Found files.adviserinfo.sec.gov URL for CRD ${crd}: ${filesMatch[0]}`
      );
      return filesMatch[0];
    }

    console.log(`[DEBUG] IAPD Fallback: No brochure URL found for CRD ${crd}`);
    return null;
  } catch (error) {
    console.error(
      `[DEBUG] IAPD Fallback: Error fetching firm summary for CRD ${crd}:`,
      error
    );
    return null;
  }
}
