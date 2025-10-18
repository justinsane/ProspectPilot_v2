'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  getProspectColor,
  getProspectBgColor,
  getFlightLevel,
  getAviationDescription,
} from '@/lib/prospectScore';

interface ProspectGaugeProps {
  score: number;
  level: 'Cold' | 'Warm' | 'Hot';
  className?: string;
}

export function ProspectGauge({
  score,
  level,
  className = '',
}: ProspectGaugeProps) {
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    // Animate the score from 0 to actual score
    const duration = 1500; // 1.5 seconds
    const steps = 60; // 60fps
    const increment = score / steps;
    const stepDuration = duration / steps;

    let currentStep = 0;
    const timer = setInterval(() => {
      currentStep++;
      const newScore = Math.min(score, currentStep * increment);
      setAnimatedScore(newScore);

      if (currentStep >= steps) {
        clearInterval(timer);
        setAnimatedScore(score);
      }
    }, stepDuration);

    return () => clearInterval(timer);
  }, [score]);

  // Calculate needle rotation (0-180 degrees for semicircle)
  const needleRotation = (animatedScore / 100) * 180;

  const getZoneColor = (zone: 'red' | 'yellow' | 'green') => {
    switch (zone) {
      case 'red':
        return 'fill-red-500';
      case 'yellow':
        return 'fill-yellow-500';
      case 'green':
        return 'fill-green-500';
    }
  };

  return (
    <Card className={`p-6 ${getProspectBgColor(score)} border-2 ${className}`}>
      <div className='text-center'>
        <div className='mb-4'>
          <h2 className='text-2xl font-bold text-gray-900 mb-2'>
            Prospect Score
          </h2>
          <p className='text-sm text-gray-600'>Flight Level Assessment</p>
        </div>

        {/* Gauge SVG */}
        <div className='relative mx-auto w-64 h-32 mb-6'>
          <svg
            viewBox='0 0 200 100'
            className='w-full h-full'
            xmlns='http://www.w3.org/2000/svg'
          >
            {/* Background semicircle */}
            <path
              d='M 20 80 A 80 80 0 0 1 180 80'
              stroke='#e5e7eb'
              strokeWidth='20'
              fill='none'
            />

            {/* Color zones */}
            <path
              d='M 20 80 A 80 80 0 0 1 100 80'
              stroke='#ef4444'
              strokeWidth='20'
              fill='none'
              className='opacity-30'
            />
            <path
              d='M 100 80 A 80 80 0 0 1 140 80'
              stroke='#eab308'
              strokeWidth='20'
              fill='none'
              className='opacity-30'
            />
            <path
              d='M 140 80 A 80 80 0 0 1 180 80'
              stroke='#22c55e'
              strokeWidth='20'
              fill='none'
              className='opacity-30'
            />

            {/* Score arc */}
            <path
              d={`M 20 80 A 80 80 0 0 1 ${
                20 + (needleRotation / 180) * 160
              } 80`}
              stroke={
                level === 'Hot'
                  ? '#22c55e'
                  : level === 'Warm'
                  ? '#eab308'
                  : '#ef4444'
              }
              strokeWidth='20'
              fill='none'
              strokeLinecap='round'
            />

            {/* Needle */}
            <line
              x1='100'
              y1='80'
              x2={100 + 60 * Math.cos((needleRotation - 90) * (Math.PI / 180))}
              y2={80 + 60 * Math.sin((needleRotation - 90) * (Math.PI / 180))}
              stroke='#1f2937'
              strokeWidth='3'
              strokeLinecap='round'
            />

            {/* Center dot */}
            <circle cx='100' cy='80' r='6' fill='#1f2937' />
          </svg>

          {/* Score display */}
          <div className='absolute inset-0 flex items-center justify-center'>
            <div className='text-center'>
              <div className={`text-4xl font-bold ${getProspectColor(score)}`}>
                {Math.round(animatedScore)}
              </div>
              <div className='text-sm text-gray-600'>/ 100</div>
            </div>
          </div>
        </div>

        {/* Level badge and description */}
        <div className='space-y-3'>
          <Badge
            variant={
              level === 'Hot'
                ? 'default'
                : level === 'Warm'
                ? 'secondary'
                : 'destructive'
            }
            className='text-lg px-4 py-2'
          >
            {level} Prospect
          </Badge>

          <div className='text-sm text-gray-600'>
            <div className='font-medium'>{getFlightLevel(score)}</div>
            <div className='mt-1'>{getAviationDescription(level)}</div>
          </div>
        </div>
      </div>
    </Card>
  );
}
