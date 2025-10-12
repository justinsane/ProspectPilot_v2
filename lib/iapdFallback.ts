const USER_AGENT = 'ProspectPilot/1.0 (contact: justin@example.com)';
const BROCHURE_ID_REGEX = /crd_iapd_Brochure\.aspx\?BRCHR_VRSN_ID=(\d+)/i;

/**
 * Extract brochure URL from firm summary HTML page
 * This is a fallback when CRS PDF doesn't contain the brochure link
 */
export async function brochureFromFirmSummary(
  crd: number
): Promise<string | null> {
  try {
    const url = `https://adviserinfo.sec.gov/firm/summary/${crd}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });

    if (!response.ok) {
      return null;
    }

    const html = await response.text();
    const match = html.match(BROCHURE_ID_REGEX);

    if (!match || !match[1]) {
      return null;
    }

    return `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${match[1]}`;
  } catch (error) {
    console.error(`Error fetching firm summary for CRD ${crd}:`, error);
    return null;
  }
}
