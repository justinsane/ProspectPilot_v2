import { supabase } from './supabase';
import { createClient } from '@supabase/supabase-js';

// Create a storage-specific client that bypasses RLS
const supabaseUrl = 'https://nohhhfnhjtagjshuqkjn.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vaGhoZm5oanRhZ2pzaHVxa2puIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA0NDczMzAsImV4cCI6MjA3NjAyMzMzMH0.tFQCGCsTIPLSdHhJhw5Pfvx6Yznd_Sc6xIeYmIjzYaI';

// For storage operations, we'll use a direct approach
const storageClient = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Store brochure PDF in Supabase Storage
 */
export async function storeBrochurePdf(
  crd: number,
  hash: string,
  buffer: Buffer
): Promise<string> {
  try {
    console.log(`[ADV2A Storage] Storing PDF for CRD ${crd}, hash: ${hash}`);
    const fileName = `${crd}/${hash}.pdf`;

    const { data, error } = await supabase.storage
      .from('adv2a')
      .upload(fileName, buffer, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (error) {
      console.error(`[ADV2A Storage] Upload error for PDF:`, error);
      if (error.message.includes('Bucket not found')) {
        throw new Error(
          'Storage bucket "adv2a" not found. Please create the bucket in Supabase Storage first.'
        );
      }
      if (error.message.includes('row-level security policy')) {
        throw new Error(
          'RLS policy violation. Check storage bucket permissions.'
        );
      }
      throw new Error(`Failed to upload PDF: ${error.message}`);
    }

    console.log(`[ADV2A Storage] PDF uploaded successfully:`, data);

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('adv2a')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (error) {
    console.error(`Error storing PDF for CRD ${crd}:`, error);
    throw error;
  }
}

/**
 * Store extracted text in Supabase Storage
 */
export async function storeExtractedText(
  crd: number,
  hash: string,
  text: string
): Promise<string> {
  try {
    console.log(`[ADV2A Storage] Storing text for CRD ${crd}, hash: ${hash}`);
    const fileName = `${crd}/${hash}.txt`;
    const textBuffer = Buffer.from(text, 'utf-8');

    const { data, error } = await supabase.storage
      .from('adv2a')
      .upload(fileName, textBuffer, {
        contentType: 'text/plain',
        upsert: true,
      });

    if (error) {
      console.error(`[ADV2A Storage] Upload error for text:`, error);
      if (error.message.includes('Bucket not found')) {
        throw new Error(
          'Storage bucket "adv2a" not found. Please create the bucket in Supabase Storage first.'
        );
      }
      if (error.message.includes('row-level security policy')) {
        throw new Error(
          'RLS policy violation. Check storage bucket permissions.'
        );
      }
      throw new Error(`Failed to upload text: ${error.message}`);
    }

    console.log(`[ADV2A Storage] Text uploaded successfully:`, data);

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('adv2a')
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (error) {
    console.error(`Error storing text for CRD ${crd}:`, error);
    throw error;
  }
}
