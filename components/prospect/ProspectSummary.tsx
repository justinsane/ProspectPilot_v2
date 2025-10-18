'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ExternalLink, Building2, FileText } from 'lucide-react';
import { ProspectFeatures } from '@/lib/prospectScore';

interface ProspectSummaryProps {
  features: ProspectFeatures;
  brochureUrl?: string;
  websiteUrl?: string;
  lastChecked?: string;
  className?: string;
}

export function ProspectSummary({
  features,
  brochureUrl,
  websiteUrl,
  lastChecked,
  className = '',
}: ProspectSummaryProps) {
  // Sanitize website URL to handle malformed URLs
  const sanitizeUrl = (url: string): string => {
    console.log('[URL_DEBUG] Original URL:', url);

    // Remove any existing malformed prefixes
    let cleanUrl = url.replace(/^https?:\/\/https?:\/\//, '');
    cleanUrl = cleanUrl.replace(/^https?:\/\/http:\/\//, '');
    cleanUrl = cleanUrl.replace(/^https?:\/\/http\/\//, '');

    // Ensure it has a proper protocol
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    console.log('[URL_DEBUG] Sanitized URL:', cleanUrl);
    return cleanUrl;
  };
  const explanations = [
    features.activeScore > 50
      ? `High active management score (${features.activeScore}) indicates strong security selection`
      : `Active score of ${features.activeScore} suggests limited active management`,

    features.mentionsSma
      ? 'Mentions SMAs - potential for separately managed account products'
      : 'No SMA mentions found',

    features.mentionsActiveEtf
      ? 'References active ETFs - good fit for active ETF strategies'
      : 'No active ETF mentions found',

    features.researchStyle.length > 0
      ? `Uses ${features.researchStyle.join(
          ' and '
        )} research - sophisticated investment approach`
      : 'Limited research methodology details',
  ].slice(0, 3);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Key Metrics */}
      <Card className='p-4'>
        <h3 className='text-lg font-semibold text-gray-900 mb-4'>
          Investment Profile
        </h3>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          <div className='space-y-2'>
            <div className='flex justify-between items-center'>
              <span className='text-sm font-medium text-gray-600'>
                Active Score
              </span>
              <Badge variant='outline' className='bg-blue-50 text-blue-700'>
                {features.activeScore}
              </Badge>
            </div>
            <div className='flex justify-between items-center'>
              <span className='text-sm font-medium text-gray-600'>
                Passive Score
              </span>
              <Badge variant='outline' className='bg-gray-50 text-gray-700'>
                {features.passiveScore}
              </Badge>
            </div>
          </div>

          <div className='space-y-2'>
            <div className='flex justify-between items-center'>
              <span className='text-sm font-medium text-gray-600'>
                Research Style
              </span>
              <div className='flex gap-1 flex-wrap'>
                {features.researchStyle.length > 0 ? (
                  features.researchStyle.map(style => (
                    <Badge key={style} variant='secondary' className='text-xs'>
                      {style}
                    </Badge>
                  ))
                ) : (
                  <Badge variant='outline' className='text-xs text-gray-500'>
                    Not specified
                  </Badge>
                )}
              </div>
            </div>

            <div className='flex justify-between items-center'>
              <span className='text-sm font-medium text-gray-600'>
                Product Mentions
              </span>
              <div className='flex gap-1'>
                {features.mentionsSma && (
                  <Badge
                    variant='default'
                    className='text-xs bg-green-100 text-green-800'
                  >
                    SMA
                  </Badge>
                )}
                {features.mentionsActiveEtf && (
                  <Badge
                    variant='default'
                    className='text-xs bg-blue-100 text-blue-800'
                  >
                    Active ETF
                  </Badge>
                )}
                {!features.mentionsSma && !features.mentionsActiveEtf && (
                  <Badge variant='outline' className='text-xs text-gray-500'>
                    None
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Fit Analysis */}
      <Card className='p-4'>
        <h3 className='text-lg font-semibold text-gray-900 mb-3'>
          Prospect Fit Analysis
        </h3>
        <ul className='space-y-2'>
          {explanations.map((explanation, index) => (
            <li key={index} className='flex items-start gap-2'>
              <div className='w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0' />
              <span className='text-sm text-gray-700'>{explanation}</span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Document Links */}
      <Card className='p-4'>
        <h3 className='text-lg font-semibold text-gray-900 mb-3'>
          Source Documents
        </h3>
        <div className='space-y-3'>
          {brochureUrl && (
            <a
              href={brochureUrl}
              target='_blank'
              rel='noopener noreferrer'
              className='flex items-center gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors'
            >
              <FileText className='w-5 h-5 text-blue-600' />
              <div className='flex-1'>
                <div className='font-medium text-gray-900'>
                  ADV Part 2A Brochure
                </div>
                <div className='text-sm text-gray-600'>
                  Investment advisor disclosure document
                </div>
              </div>
              <ExternalLink className='w-4 h-4 text-gray-400' />
            </a>
          )}

          {websiteUrl && (
            <a
              href={sanitizeUrl(websiteUrl)}
              target='_blank'
              rel='noopener noreferrer'
              className='flex items-center gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors'
            >
              <Building2 className='w-5 h-5 text-green-600' />
              <div className='flex-1'>
                <div className='font-medium text-gray-900'>Firm Website</div>
                <div className='text-sm text-gray-600'>
                  Company information and services
                </div>
              </div>
              <ExternalLink className='w-4 h-4 text-gray-400' />
            </a>
          )}

          {lastChecked && (
            <div className='text-xs text-gray-500 pt-2 border-t'>
              Last updated: {new Date(lastChecked).toLocaleString()}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
