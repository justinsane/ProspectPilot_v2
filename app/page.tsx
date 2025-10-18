'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Skeleton } from '@/components/ui/skeleton';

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
};

export default function Home() {
  const [query, setQuery] = useState<SearchQuery>({ firm: '' });
  const [result, setResult] = useState<LookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectingCandidate, setSelectingCandidate] = useState<number | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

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
      setResult(data);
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
              // High confidence - show results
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

                <div className='space-y-4'>
                  <div>
                    <h3 className='font-medium text-gray-900 mb-2'>Form CRS</h3>
                    <a
                      href={result.crsUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='text-blue-600 hover:text-blue-800 underline'
                    >
                      {result.crsUrl}
                    </a>
                  </div>

                  {result.brochureUrl ? (
                    <div>
                      <h3 className='font-medium text-gray-900 mb-2'>
                        ADV Part 2A Brochure
                      </h3>
                      <a
                        href={result.brochureUrl}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-blue-600 hover:text-blue-800 underline block mb-2'
                      >
                        {result.brochureUrl}
                      </a>
                      {result.sha256 && (
                        <p className='text-sm text-gray-600'>
                          <span className='font-medium'>SHA256:</span>{' '}
                          {result.sha256}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <h3 className='font-medium text-gray-900 mb-2'>
                        ADV Part 2A Brochure
                      </h3>
                      <p className='text-gray-600'>
                        No brochure URL found in CRS
                      </p>
                      {result.error && (
                        <p className='text-sm text-red-600 mt-1'>
                          {result.error}
                        </p>
                      )}
                    </div>
                  )}

                  {result.websiteUrl && (
                    <div>
                      <h3 className='font-medium text-gray-900 mb-2'>
                        Firm Website
                      </h3>
                      <a
                        href={result.websiteUrl}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-blue-600 hover:text-blue-800 underline'
                      >
                        {result.websiteUrl}
                      </a>
                    </div>
                  )}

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
                          {result.advProcessed ? 'Processed' : 'Processing...'}
                        </span>
                        {result.advSnippetCount !== undefined && (
                          <span className='text-sm text-gray-600'>
                            {result.advSnippetCount} snippets extracted
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {result.lastChecked && (
                    <p className='text-sm text-gray-500'>
                      Last checked:{' '}
                      {new Date(result.lastChecked).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
