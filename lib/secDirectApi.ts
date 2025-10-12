const USER_AGENT = 'ProspectPilot/1.0 (contact: justin@example.com)';

/**
 * Try to get brochure URL using SEC's direct API endpoints
 * This is a more direct approach than scraping HTML
 */
export async function getBrochureUrlFromSecApi(
  crd: number
): Promise<string | null> {
  try {
    // Try the SEC's IAPD API endpoint
    const iapdUrl = `https://adviserinfo.sec.gov/IAPD/IAPDFirmSummary.aspx?ORG_PK=${crd}`;
    console.log(
      `[DEBUG] SEC Direct API: Trying IAPD API for CRD ${crd}: ${iapdUrl}`
    );

    const response = await fetch(iapdUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.log(
        `[DEBUG] SEC Direct API: IAPD API not available for CRD ${crd}: ${response.status}`
      );
      return null;
    }

    const html = await response.text();
    console.log(
      `[DEBUG] SEC Direct API: IAPD API HTML length for CRD ${crd}: ${html.length}`
    );

    // Look for brochure URL patterns
    const brochureMatch = html.match(
      /crd_iapd_Brochure\.aspx\?BRCHR_VRSN_ID=(\d+)/i
    );
    if (brochureMatch && brochureMatch[1]) {
      console.log(
        `[DEBUG] SEC Direct API: Found brochure ID in IAPD API for CRD ${crd}: ${brochureMatch[1]}`
      );
      return `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${brochureMatch[1]}`;
    }

    return null;
  } catch (error) {
    console.error(
      `[DEBUG] SEC Direct API: Error fetching IAPD API for CRD ${crd}:`,
      error
    );
    return null;
  }
}

/**
 * Try to get brochure URL using SEC's firm summary endpoint with different parameters
 */
export async function getBrochureUrlFromFirmSummary(
  crd: number
): Promise<string | null> {
  try {
    // Try different firm summary endpoints
    const endpoints = [
      `https://adviserinfo.sec.gov/firm/summary/${crd}`,
      `https://adviserinfo.sec.gov/IAPD/IAPDFirmSummary.aspx?ORG_PK=${crd}`,
      `https://adviserinfo.sec.gov/IAPD/IAPDFirmSummary.aspx?CRD=${crd}`,
    ];

    for (const url of endpoints) {
      console.log(`[DEBUG] SEC Direct API: Trying endpoint: ${url}`);

      const response = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        console.log(
          `[DEBUG] SEC Direct API: Endpoint not available: ${url} (${response.status})`
        );
        continue;
      }

      const html = await response.text();
      console.log(
        `[DEBUG] SEC Direct API: HTML length from ${url}: ${html.length}`
      );

      // Look for brochure URL patterns
      const brochureMatch = html.match(
        /crd_iapd_Brochure\.aspx\?BRCHR_VRSN_ID=(\d+)/i
      );
      if (brochureMatch && brochureMatch[1]) {
        console.log(
          `[DEBUG] SEC Direct API: Found brochure ID from ${url}: ${brochureMatch[1]}`
        );
        return `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${brochureMatch[1]}`;
      }
    }

    return null;
  } catch (error) {
    console.error(
      `[DEBUG] SEC Direct API: Error fetching firm summary for CRD ${crd}:`,
      error
    );
    return null;
  }
}

/**
 * Try to get brochure URL using multiple SEC endpoints
 */
export async function getBrochureUrlWithFallbacks(
  crd: number
): Promise<string | null> {
  console.log(`[DEBUG] SEC Direct API: Starting fallback chain for CRD ${crd}`);

  // Try IAPD API first
  let result = await getBrochureUrlFromSecApi(crd);
  if (result) {
    console.log(
      `[DEBUG] SEC Direct API: Found brochure URL via IAPD API for CRD ${crd}: ${result}`
    );
    return result;
  }

  // Try firm summary endpoints
  result = await getBrochureUrlFromFirmSummary(crd);
  if (result) {
    console.log(
      `[DEBUG] SEC Direct API: Found brochure URL via firm summary for CRD ${crd}: ${result}`
    );
    return result;
  }

  console.log(`[DEBUG] SEC Direct API: No brochure URL found for CRD ${crd}`);
  return null;
}
