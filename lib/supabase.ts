import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://nohhhfnhjtagjshuqkjn.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vaGhoZm5oanRhZ2pzaHVxa2puIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA0NDczMzAsImV4cCI6MjA3NjAyMzMzMH0.tFQCGCsTIPLSdHhJhw5Pfvx6Yznd_Sc6xIeYmIjzYaI';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types for ADV Part 2A pipeline
export type BrochureVersion = {
  crd: number;
  hash: string;
  brochure_url: string;
  fetched_at: string;
  last_modified?: string;
  bytes_len?: number;
  is_current: boolean;
};

export type AdvSnippet = {
  id?: number;
  crd: number;
  hash: string;
  item: string;
  page_start?: number;
  page_end?: number;
  content_md: string;
};

export type AdvFeature = {
  crd: number;
  hash: string;
  active_phrase_score?: number;
  passive_phrase_score?: number;
  mentions_sma?: boolean;
  mentions_active_etf?: boolean;
  research_style?: string[];
  notes?: string;
  updated_at?: string;
};



