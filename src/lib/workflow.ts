import { supabase } from '../lib/supabase';
import type { Report } from '../lib/supabase';

export async function sendForReview(reportId: string) {
  const { error } = await supabase
    .from('reports')
    .update({ status: 'pending_review', sent_for_review_at: new Date().toISOString() })
    .eq('id', reportId)
    .eq('status', 'draft');
  return { error: error?.message || null };
}

export type ReviewAction = 'approve_sign' | 'reject' | 'request_changes';

export async function reviewReport(
  reportId: string,
  action: ReviewAction,
  signature: string | null,
  notes: string
) {
  const { error } = await supabase.rpc('sign_report', {
    p_report_id: reportId,
    p_action: action,
    p_signature: signature,
    p_notes: notes,
  });
  return { error: error?.message || null };
}

export async function sendToService(
  reportId: string,
  recipientName: string,
  recipientType: string,
  notes: string
) {
  const { data: sessionData } = await supabase.auth.getSession();
  const uid = sessionData.session?.user.id;
  const { error } = await supabase.from('report_sends').insert({
    report_id: reportId,
    sent_by: uid,
    recipient_name: recipientName,
    recipient_type: recipientType,
    notes,
  });
  return { error: error?.message || null };
}

export async function createNewVersion(report: Report): Promise<{ data: Report | null; error: string | null }> {
  const { data, error } = await supabase
    .from('reports')
    .insert({
      defect_id: report.defect_id,
      inspection_id: report.inspection_id,
      building_id: report.building_id,
      title: report.title,
      summary: report.summary,
      professional_opinion: report.professional_opinion,
      recommendation: report.recommendation,
      camera_info: report.camera_info,
      status: 'draft',
      version: report.version + 1,
      parent_report_id: report.id,
      created_by: report.created_by,
    })
    .select()
    .single();
  return { data: data as Report | null, error: error?.message || null };
}
