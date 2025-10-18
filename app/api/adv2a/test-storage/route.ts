import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(req: Request) {
  try {
    console.log('[ADV2A Test] Testing storage bucket access');

    // Test with a simple text file
    const testContent = 'This is a test file for ADV2A storage';
    const testBuffer = Buffer.from(testContent, 'utf-8');

    const { data, error } = await supabase.storage
      .from('adv2a')
      .upload('test/test.txt', testBuffer, {
        contentType: 'text/plain',
        upsert: true,
      });

    if (error) {
      console.error('[ADV2A Test] Storage error:', error);
      return NextResponse.json({
        success: false,
        error: error.message,
        details: error,
      });
    }

    console.log('[ADV2A Test] Storage success:', data);

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('adv2a')
      .getPublicUrl('test/test.txt');

    return NextResponse.json({
      success: true,
      data,
      publicUrl: urlData.publicUrl,
    });
  } catch (error) {
    console.error('[ADV2A Test] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
