'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Separator } from '@/components/ui/separator';
import { FileText, BarChart3, Info } from 'lucide-react';
import { ProspectSnippet, ProspectFeatures } from '@/lib/prospectScore';

interface ProspectDetailsProps {
  snippets: ProspectSnippet[];
  features: ProspectFeatures;
  brochureUrl?: string;
  lastChecked?: string;
  className?: string;
}

export function ProspectDetails({
  snippets,
  features,
  brochureUrl,
  lastChecked,
  className = '',
}: ProspectDetailsProps) {
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className={className}>
      <Accordion type='multiple' className='w-full'>
        {/* Investment Strategy Snippets */}
        <AccordionItem value='snippets'>
          <AccordionTrigger className='text-left'>
            <div className='flex items-center gap-2'>
              <FileText className='w-5 h-5 text-blue-600' />
              <span className='font-medium'>Investment Strategy Snippets</span>
              <Badge variant='outline' className='ml-2'>
                {snippets.length} excerpts
              </Badge>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className='space-y-4 pt-4'>
              {snippets.length > 0 ? (
                snippets.map((snippet, index) => (
                  <Card key={snippet.id} className='p-4'>
                    <div className='flex items-start justify-between mb-2'>
                      <Badge variant='secondary' className='text-xs'>
                        {snippet.item}
                      </Badge>
                      <span className='text-xs text-gray-500'>
                        Pages {snippet.pageStart}-{snippet.pageEnd}
                      </span>
                    </div>
                    <div className='prose prose-sm max-w-none'>
                      <div
                        className='text-sm text-gray-700 leading-relaxed'
                        dangerouslySetInnerHTML={{
                          __html: snippet.contentMd.replace(/\n/g, '<br />'),
                        }}
                      />
                    </div>
                  </Card>
                ))
              ) : (
                <div className='text-center py-8 text-gray-500'>
                  <FileText className='w-12 h-12 mx-auto mb-3 text-gray-300' />
                  <p>No investment strategy snippets found</p>
                </div>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Scoring Breakdown */}
        <AccordionItem value='scoring'>
          <AccordionTrigger className='text-left'>
            <div className='flex items-center gap-2'>
              <BarChart3 className='w-5 h-5 text-green-600' />
              <span className='font-medium'>Scoring Breakdown</span>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className='space-y-4 pt-4'>
              <Card className='p-4'>
                <h4 className='font-medium text-gray-900 mb-3'>
                  Active Management Indicators
                </h4>
                <div className='space-y-2'>
                  <div className='flex justify-between items-center'>
                    <span className='text-sm text-gray-600'>Active Score</span>
                    <Badge
                      variant='outline'
                      className='bg-blue-50 text-blue-700'
                    >
                      {features.activeScore}
                    </Badge>
                  </div>
                  <div className='flex justify-between items-center'>
                    <span className='text-sm text-gray-600'>Passive Score</span>
                    <Badge
                      variant='outline'
                      className='bg-gray-50 text-gray-700'
                    >
                      {features.passiveScore}
                    </Badge>
                  </div>
                  <div className='flex justify-between items-center'>
                    <span className='text-sm text-gray-600'>Net Score</span>
                    <Badge
                      variant='outline'
                      className='bg-green-50 text-green-700'
                    >
                      {features.activeScore - features.passiveScore}
                    </Badge>
                  </div>
                </div>
              </Card>

              <Card className='p-4'>
                <h4 className='font-medium text-gray-900 mb-3'>
                  Research Methodology
                </h4>
                <div className='space-y-2'>
                  {features.researchStyle.length > 0 ? (
                    features.researchStyle.map((style, index) => (
                      <div key={index} className='flex items-center gap-2'>
                        <div className='w-2 h-2 bg-green-500 rounded-full' />
                        <span className='text-sm text-gray-700 capitalize'>
                          {style} analysis
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className='text-sm text-gray-500'>
                      No specific research methodology mentioned
                    </p>
                  )}
                </div>
              </Card>

              <Card className='p-4'>
                <h4 className='font-medium text-gray-900 mb-3'>
                  Product Mentions
                </h4>
                <div className='space-y-2'>
                  <div className='flex items-center gap-2'>
                    <div
                      className={`w-2 h-2 rounded-full ${
                        features.mentionsSma ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    />
                    <span className='text-sm text-gray-700'>
                      Separately Managed Accounts (SMAs)
                    </span>
                    <Badge
                      variant={features.mentionsSma ? 'default' : 'outline'}
                      className='text-xs'
                    >
                      {features.mentionsSma ? 'Mentioned' : 'Not mentioned'}
                    </Badge>
                  </div>
                  <div className='flex items-center gap-2'>
                    <div
                      className={`w-2 h-2 rounded-full ${
                        features.mentionsActiveEtf
                          ? 'bg-green-500'
                          : 'bg-gray-300'
                      }`}
                    />
                    <span className='text-sm text-gray-700'>Active ETFs</span>
                    <Badge
                      variant={
                        features.mentionsActiveEtf ? 'default' : 'outline'
                      }
                      className='text-xs'
                    >
                      {features.mentionsActiveEtf
                        ? 'Mentioned'
                        : 'Not mentioned'}
                    </Badge>
                  </div>
                </div>
              </Card>

              {features.notes && (
                <Card className='p-4'>
                  <h4 className='font-medium text-gray-900 mb-3'>
                    Analysis Notes
                  </h4>
                  <p className='text-sm text-gray-700'>{features.notes}</p>
                </Card>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Document Metadata */}
        <AccordionItem value='metadata'>
          <AccordionTrigger className='text-left'>
            <div className='flex items-center gap-2'>
              <Info className='w-5 h-5 text-gray-600' />
              <span className='font-medium'>Document Metadata</span>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className='space-y-4 pt-4'>
              <Card className='p-4'>
                <h4 className='font-medium text-gray-900 mb-3'>
                  Processing Information
                </h4>
                <div className='space-y-2'>
                  {lastChecked && (
                    <div className='flex justify-between items-center'>
                      <span className='text-sm text-gray-600'>
                        Last Processed
                      </span>
                      <span className='text-sm text-gray-900'>
                        {new Date(lastChecked).toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className='flex justify-between items-center'>
                    <span className='text-sm text-gray-600'>
                      Snippets Extracted
                    </span>
                    <Badge variant='outline'>{snippets.length}</Badge>
                  </div>
                  <div className='flex justify-between items-center'>
                    <span className='text-sm text-gray-600'>
                      Analysis Status
                    </span>
                    <Badge
                      variant='default'
                      className='bg-green-100 text-green-800'
                    >
                      Completed
                    </Badge>
                  </div>
                </div>
              </Card>

              {brochureUrl && (
                <Card className='p-4'>
                  <h4 className='font-medium text-gray-900 mb-3'>
                    Source Document
                  </h4>
                  <div className='space-y-2'>
                    <div className='flex justify-between items-center'>
                      <span className='text-sm text-gray-600'>
                        Brochure URL
                      </span>
                      <a
                        href={brochureUrl}
                        target='_blank'
                        rel='noopener noreferrer'
                        className='text-sm text-blue-600 hover:text-blue-800 underline truncate max-w-xs'
                      >
                        View Document
                      </a>
                    </div>
                  </div>
                </Card>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
