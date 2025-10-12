const USER_AGENT = 'ProspectPilot/1.0 (contact: justin@example.com)';

type BrochureDetail = {
  brochureVersionID: number;
  brochureName: string;
  dateSubmitted: string;
};

type SecApiResponse = {
  hits: {
    total: number;
    hits: Array<{
      _source: {
        iacontent: string;
      };
    }>;
  };
};

/**
 * Get brochure URL from SEC's official API
 * This is the most reliable method as it directly queries the SEC database
 */
export async function getBrochureUrlFromSecApi(
  crd: number
): Promise<string | null> {
  try {
    const apiUrl = `https://api.adviserinfo.sec.gov/search/firm/${crd}?hl=true&nrows=12&r=25&sort=score+desc&wt=json`;
    console.log(
      `[DEBUG] SEC API: Fetching brochure data for CRD ${crd}: ${apiUrl}`
    );

    const response = await fetch(apiUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      console.log(
        `[DEBUG] SEC API: API request failed for CRD ${crd}: ${response.status}`
      );
      return null;
    }

    const data: SecApiResponse = await response.json();
    console.log(
      `[DEBUG] SEC API: API response received for CRD ${crd}, total hits: ${data.hits.total}`
    );

    if (
      data.hits.total === 0 ||
      !data.hits.hits ||
      data.hits.hits.length === 0
    ) {
      console.log(`[DEBUG] SEC API: No data found for CRD ${crd}`);
      return null;
    }

    const iaContent = JSON.parse(data.hits.hits[0]._source.iacontent);
    console.log(`[DEBUG] SEC API: Parsed iacontent for CRD ${crd}`);

    if (!iaContent.brochures || !iaContent.brochures.brochuredetails) {
      console.log(`[DEBUG] SEC API: No brochure data found for CRD ${crd}`);
      return null;
    }

    const brochureDetails: BrochureDetail[] =
      iaContent.brochures.brochuredetails;

    if (brochureDetails.length === 0) {
      console.log(`[DEBUG] SEC API: No brochure details found for CRD ${crd}`);
      return null;
    }

    // Get the most recent brochure (first in the array)
    const latestBrochure = brochureDetails[0];
    const brochureVersionID = latestBrochure.brochureVersionID;

    console.log(
      `[DEBUG] SEC API: Found brochure version ID ${brochureVersionID} for CRD ${crd} (${latestBrochure.brochureName}, submitted ${latestBrochure.dateSubmitted})`
    );

    const brochureUrl = `https://files.adviserinfo.sec.gov/IAPD/Content/Common/crd_iapd_Brochure.aspx?BRCHR_VRSN_ID=${brochureVersionID}`;
    return brochureUrl;
  } catch (error) {
    console.error(
      `[DEBUG] SEC API: Error fetching brochure data for CRD ${crd}:`,
      error
    );
    return null;
  }
}
