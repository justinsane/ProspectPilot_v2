'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';
import { ProspectGauge } from '@/components/prospect/ProspectGauge';
import { ProspectSummary } from '@/components/prospect/ProspectSummary';
import { ProspectDetails } from '@/components/prospect/ProspectDetails';
import { ProspectData } from '@/lib/prospectScore';

type SearchQuery = {
  firm: string;
  city?: string;
  state?: string;
};

type Candidate = {
  crd: number;
  name: string;
  city: string;
  state: string;
  confidence: number;
  websiteUrl?: string;
};

type LookupResult = {
  crd?: number;
  name?: string;
  city?: string;
  state?: string;
  confidence?: number;
  websiteUrl?: string;
  crsUrl?: string;
  brochureUrl?: string | null;
  sha256?: string | null;
  lastChecked?: string;
  error?: string;
  candidates?: Candidate[];
  advProcessed?: boolean;
  advSnippetCount?: number;
  prospectData?: ProspectData;
};

export default function Home() {
  const [query, setQuery] = useState<SearchQuery>({ firm: '' });
  const [result, setResult] = useState<LookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectingCandidate, setSelectingCandidate] = useState<number | null>(
    null
  );
  const [loadingProspect, setLoadingProspect] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFirmResult = async (firmData: any) => {
    setLoading(true);
    setError(null);

    try {
      // First, get brochure data
      const brochureResponse = await fetch(
        `/api/firm/brochure?crd=${firmData.crd}`
      );
      const brochureData = await brochureResponse.json();

      // Then trigger ADV pipeline processing
      let advData = null;
      try {
        const advResponse = await fetch('/api/adv2a/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ crd: firmData.crd }),
        });

        if (advResponse.ok) {
          advData = await advResponse.json();
          console.log(
            `[GUI] ADV pipeline completed for CRD ${firmData.crd}:`,
            advData
          );
        } else {
          console.warn(
            `[GUI] ADV pipeline failed for CRD ${firmData.crd}:`,
            await advResponse.text()
          );
        }
      } catch (advError) {
        console.warn(
          `[GUI] ADV pipeline error for CRD ${firmData.crd}:`,
          advError
        );
        // Don't fail the whole operation if ADV processing fails
      }

      // Set initial result
      setResult({
        crd: firmData.crd,
        name: firmData.name,
        city: firmData.city,
        state: firmData.state,
        confidence: firmData.confidence,
        websiteUrl: firmData.websiteUrl,
        crsUrl: `https://reports.adviserinfo.sec.gov/crs/crs_${firmData.crd}.pdf`,
        brochureUrl: brochureData.brochureUrl,
        sha256: brochureData.sha256,
        lastChecked: brochureData.lastChecked,
        error: brochureData.error,
        advProcessed: advData ? true : false,
        advSnippetCount: advData?.snippetCount || 0,
      });

      // If ADV processing was successful, fetch prospect data
      if (advData) {
        console.log(
          `[PROSPECT] ADV processing completed for CRD ${firmData.crd}, fetching prospect data...`
        );
        setLoadingProspect(true);
        try {
          const prospectResponse = await fetch(
            `/api/adv2a/prospect?crd=${firmData.crd}`
          );
          if (prospectResponse.ok) {
            const prospectData = await prospectResponse.json();
            console.log(
              `[PROSPECT] Successfully fetched prospect data for CRD ${firmData.crd}:`,
              prospectData
            );
            setResult(prev => (prev ? { ...prev, prospectData } : null));
          } else {
            console.warn(
              'Failed to fetch prospect data:',
              await prospectResponse.text()
            );
          }
        } catch (prospectError) {
          console.warn('Error fetching prospect data:', prospectError);
        } finally {
          setLoadingProspect(false);
        }
      } else {
        console.log(
          `[PROSPECT] No ADV data available for CRD ${firmData.crd}, skipping prospect analysis`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to fetch brochure data'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/firm/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(query),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      // If we have a direct result (high confidence), process it like a candidate selection
      if (data.crd && !data.candidates) {
        await processFirmResult(data);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCandidateSelect = async (candidate: Candidate) => {
    setSelectingCandidate(candidate.crd);
    setError(null);

    try {
      // First, get brochure data
      const brochureResponse = await fetch(
        `/api/firm/brochure?crd=${candidate.crd}`
      );
      const brochureData = await brochureResponse.json();

      // Then trigger ADV pipeline processing
      let advData = null;
      try {
        const advResponse = await fetch('/api/adv2a/ingest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ crd: candidate.crd }),
        });

        if (advResponse.ok) {
          advData = await advResponse.json();
          console.log(
            `[GUI] ADV pipeline completed for CRD ${candidate.crd}:`,
            advData
          );
        } else {
          console.warn(
            `[GUI] ADV pipeline failed for CRD ${candidate.crd}:`,
            await advResponse.text()
          );
        }
      } catch (advError) {
        console.warn(
          `[GUI] ADV pipeline error for CRD ${candidate.crd}:`,
          advError
        );
        // Don't fail the whole operation if ADV processing fails
      }

      // Set initial result
      setResult({
        crd: candidate.crd,
        name: candidate.name,
        city: candidate.city,
        state: candidate.state,
        confidence: candidate.confidence,
        websiteUrl: candidate.websiteUrl,
        crsUrl: `https://reports.adviserinfo.sec.gov/crs/crs_${candidate.crd}.pdf`,
        brochureUrl: brochureData.brochureUrl,
        sha256: brochureData.sha256,
        lastChecked: brochureData.lastChecked,
        error: brochureData.error,
        advProcessed: advData ? true : false,
        advSnippetCount: advData?.snippetCount || 0,
      });

      // If ADV processing was successful, fetch prospect data
      if (advData) {
        console.log(
          `[PROSPECT] ADV processing completed for CRD ${candidate.crd}, fetching prospect data...`
        );
        setLoadingProspect(true);
        try {
          const prospectResponse = await fetch(
            `/api/adv2a/prospect?crd=${candidate.crd}`
          );
          if (prospectResponse.ok) {
            const prospectData = await prospectResponse.json();
            console.log(
              `[PROSPECT] Successfully fetched prospect data for CRD ${candidate.crd}:`,
              prospectData
            );
            setResult(prev => (prev ? { ...prev, prospectData } : null));
          } else {
            console.warn(
              'Failed to fetch prospect data:',
              await prospectResponse.text()
            );
          }
        } catch (prospectError) {
          console.warn('Error fetching prospect data:', prospectError);
        } finally {
          setLoadingProspect(false);
        }
      } else {
        console.log(
          `[PROSPECT] No ADV data available for CRD ${candidate.crd}, skipping prospect analysis`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to fetch brochure data'
      );
    } finally {
      setSelectingCandidate(null);
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.9) return 'bg-green-100 text-green-800';
    if (confidence >= 0.7) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const getConfidenceText = (confidence: number) => {
    if (confidence >= 0.9) return 'High';
    if (confidence >= 0.7) return 'Medium';
    return 'Low';
  };

  return (
    <div className='min-h-screen bg-gray-50 py-8'>
      <div className='max-w-4xl mx-auto px-4'>
        <div className='text-center mb-8'>
          <h1 className='text-4xl font-bold text-gray-900 mb-2'>
            ProspectPilot
          </h1>
          <p className='text-lg text-gray-600'>
            RIA Firm Resolver & ADV Part 2A Brochure Extractor
          </p>
        </div>

        <div className='bg-white rounded-lg shadow-md p-6 mb-8'>
          <form onSubmit={handleSearch} className='space-y-4'>
            <div>
              <label
                htmlFor='firm'
                className='block text-sm font-medium text-gray-700 mb-1'
              >
                Firm Name *
              </label>
              <input
                type='text'
                id='firm'
                value={query.firm}
                onChange={e => setQuery({ ...query, firm: e.target.value })}
                className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
                placeholder='Enter firm name (e.g., Vanguard, BlackRock)'
                required
              />
            </div>

            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              <div>
                <label
                  htmlFor='city'
                  className='block text-sm font-medium text-gray-700 mb-1'
                >
                  City (optional)
                </label>
                <input
                  type='text'
                  id='city'
                  value={query.city || ''}
                  onChange={e => setQuery({ ...query, city: e.target.value })}
                  className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
                  placeholder='Enter city'
                />
              </div>

              <div>
                <label
                  htmlFor='state'
                  className='block text-sm font-medium text-gray-700 mb-1'
                >
                  State (optional)
                </label>
                <input
                  type='text'
                  id='state'
                  value={query.state || ''}
                  onChange={e => setQuery({ ...query, state: e.target.value })}
                  className='w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500'
                  placeholder='Enter state'
                />
              </div>
            </div>

            <Button
              type='submit'
              disabled={loading || !query.firm.trim()}
              className='w-full'
              size='lg'
            >
              {loading ? (
                <>
                  <Spinner className='mr-2' />
                  Searching...
                </>
              ) : (
                'Search'
              )}
            </Button>
          </form>
        </div>

        {error && (
          <div className='bg-red-50 border border-red-200 rounded-md p-4 mb-6'>
            <p className='text-red-800'>{error}</p>
          </div>
        )}

        {loading && !result && (
          <div className='bg-white rounded-lg shadow-md p-6'>
            <div className='space-y-4'>
              <Skeleton className='h-6 w-48' />
              <Skeleton className='h-4 w-32' />
              <div className='space-y-3'>
                <Skeleton className='h-16 w-full' />
                <Skeleton className='h-16 w-full' />
                <Skeleton className='h-16 w-full' />
              </div>
            </div>
          </div>
        )}

        {selectingCandidate && !result && (
          <div className='bg-white rounded-lg shadow-md p-6'>
            <div className='flex items-center justify-center py-8'>
              <div className='text-center'>
                <Spinner className='size-8 mx-auto mb-4' />
                <p className='text-gray-600'>Loading firm details...</p>
              </div>
            </div>
          </div>
        )}

        {result && (
          <div className='space-y-6'>
            {result.candidates ? (
              // Low confidence - show candidates
              <div className='bg-white rounded-lg shadow-md p-6'>
                <h2 className='text-xl font-semibold text-gray-900 mb-4'>
                  Multiple matches found. Please select the correct firm:
                </h2>
                <div className='space-y-3'>
                  {result.candidates.length > 0 ? (
                    result.candidates.map(candidate => (
                      <div
                        key={candidate.crd}
                        className={`border border-gray-200 rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition-all ${
                          selectingCandidate === candidate.crd
                            ? 'bg-blue-50 border-blue-200'
                            : ''
                        }`}
                        onClick={() => handleCandidateSelect(candidate)}
                      >
                        <div className='flex justify-between items-start'>
                          <div className='flex-1'>
                            <h3 className='font-medium text-gray-900'>
                              {candidate.name}
                            </h3>
                            <p className='text-sm text-gray-600'>
                              {candidate.city}, {candidate.state} • CRD:{' '}
                              {candidate.crd}
                            </p>
                          </div>
                          <div className='flex items-center gap-2'>
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${getConfidenceColor(
                                candidate.confidence
                              )}`}
                            >
                              {getConfidenceText(candidate.confidence)} (
                              {Math.round(candidate.confidence * 100)}%)
                            </span>
                            {selectingCandidate === candidate.crd && (
                              <Spinner className='size-4' />
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className='text-center py-4 text-gray-500'>
                      No candidates available for selection.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              // High confidence - show prospect results
              <div className='space-y-6'>
                {/* Firm Header */}
                <div className='bg-white rounded-lg shadow-md p-6'>
                  <div className='flex justify-between items-start mb-4'>
                    <div>
                      <h2 className='text-xl font-semibold text-gray-900'>
                        {result.name}
                      </h2>
                      <p className='text-gray-600'>
                        {result.city}, {result.state} • CRD: {result.crd}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium ${getConfidenceColor(
                        result.confidence || 0
                      )}`}
                    >
                      {getConfidenceText(result.confidence || 0)} (
                      {Math.round((result.confidence || 0) * 100)}%)
                    </span>
                  </div>

                  {/* Basic Links */}
                  <div className='space-y-3'>
                    <div>
                      <h3 className='font-medium text-gray-900 mb-2'>
                        Form CRS
                      </h3>
                      <a
                        href={result.crsUrl}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-blue-600 hover:text-blue-800 underline'
                      >
                        {result.crsUrl}
                      </a>
                    </div>

                    {result.advProcessed !== undefined && (
                      <div>
                        <h3 className='font-medium text-gray-900 mb-2'>
                          ADV Processing Status
                        </h3>
                        <div className='flex items-center gap-2'>
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${
                              result.advProcessed
                                ? 'bg-green-100 text-green-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}
                          >
                            {result.advProcessed
                              ? 'Processed'
                              : 'Processing...'}
                          </span>
                          {result.advSnippetCount !== undefined && (
                            <span className='text-sm text-gray-600'>
                              {result.advSnippetCount} snippets extracted
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Prospect Analysis */}
                {loadingProspect ? (
                  <div className='bg-white rounded-lg shadow-md p-6'>
                    <div className='flex items-center justify-center py-8'>
                      <div className='text-center'>
                        <Spinner className='size-8 mx-auto mb-4' />
                        <p className='text-gray-600'>
                          Analyzing prospect data...
                        </p>
                      </div>
                    </div>
                  </div>
                ) : result.prospectData ? (
                  <div className='space-y-6'>
                    {/* Prospect Gauge */}
                    <ProspectGauge
                      score={result.prospectData.score}
                      level={result.prospectData.level}
                    />

                    {/* Prospect Summary */}
                    <ProspectSummary
                      features={result.prospectData.features}
                      brochureUrl={result.prospectData.brochureUrl}
                      websiteUrl={result.prospectData.websiteUrl}
                      lastChecked={result.prospectData.lastChecked}
                    />

                    {/* Prospect Details */}
                    <ProspectDetails
                      snippets={result.prospectData.snippets}
                      features={result.prospectData.features}
                      brochureUrl={result.prospectData.brochureUrl}
                      lastChecked={result.prospectData.lastChecked}
                    />
                  </div>
                ) : result.advProcessed === false ? (
                  <div className='bg-white rounded-lg shadow-md p-6'>
                    <div className='text-center py-8'>
                      <div className='text-gray-400 mb-4'>
                        <svg
                          className='w-12 h-12 mx-auto'
                          fill='none'
                          stroke='currentColor'
                          viewBox='0 0 24 24'
                        >
                          <path
                            strokeLinecap='round'
                            strokeLinejoin='round'
                            strokeWidth={2}
                            d='M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
                          />
                        </svg>
                      </div>
                      <h3 className='text-lg font-medium text-gray-900 mb-2'>
                        ADV Processing Required
                      </h3>
                      <p className='text-gray-600 mb-4'>
                        Prospect analysis requires ADV Part 2A brochure
                        processing.
                      </p>
                      {result.error && (
                        <p className='text-sm text-red-600'>
                          Error: {result.error}
                        </p>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
