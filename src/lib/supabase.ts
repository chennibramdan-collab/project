import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type Role = 'particulier' | 'technicien' | 'ingenieur' | 'gestionnaire' | 'entreprise' | 'admin';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
  organization_id: string | null;
  language: 'ar' | 'fr';
  active: boolean;
  created_at: string;
}

export interface Building {
  id: string;
  name: string;
  type_id: string | null;
  address: string;
  city: string;
  floors: number;
  year_built: number | null;
  owner_id: string;
  organization_id: string | null;
  status: 'stable' | 'monitoring' | 'critical';
  created_at: string;
}

export interface Defect {
  id: string;
  building_id: string;
  building_name: string | null;
  type: string;
  category_id: string | null;
  category_name: string;
  location: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'under_review' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
  declared_by: string | null;
  created_at: string;
}

export interface Inspection {
  id: string;
  building_id: string;
  defect_id: string | null;
  assigned_to: string | null;
  assigned_by: string | null;
  status: 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  scheduled_date: string | null;
  completed_date: string | null;
  notes: string;
  created_at: string;
}

export interface Report {
  id: string;
  defect_id: string | null;
  inspection_id: string | null;
  building_id: string | null;
  title: string;
  summary: string;
  professional_opinion: string;
  recommendation: string;
  status: 'draft' | 'pending_review' | 'modification_requested' | 'validated' | 'signed' | 'rejected';
  created_by: string | null;
  signed_by: string | null;
  signed_at: string | null;
  version: number;
  parent_report_id: string | null;
  review_notes: string;
  camera_info: string;
  signature_data: string | null;
  verification_token: string | null;
  sent_for_review_at: string | null;
  created_at: string;
}

export interface Correction {
  id: string;
  defect_id: string;
  company_id: string | null;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'verified';
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface Organization {
  id: string;
  name: string;
  type: 'immobilier' | 'commune' | 'institution' | 'construction';
  address: string;
  phone: string;
  created_by: string | null;
  created_at: string;
}

export interface AIAnalysis {
  id: string;
  building_id: string | null;
  photo_url: string;
  analysis_result: Record<string, any>;
  detected_defects: Array<{ type: string; type_fr: string; confidence: number; location: string; severity: string }>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  summary: string;
  summary_fr: string;
  status: 'pending' | 'completed' | 'reviewed';
  created_by: string | null;
  created_at: string;
}
