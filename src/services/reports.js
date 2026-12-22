import { supabase } from './supabaseClient';
import { literalPattern } from './catalog';

export const REPORT_PAGE_SIZE = 20;

export async function submitContentReport({ contentId, reason, details }) {
  const { data, error } = await supabase.rpc('submit_content_report', {
    p_content_id: contentId,
    p_reason: reason,
    p_details: details.trim()
  });
  if (error) throw error;
  return data;
}

export async function submitCollectionReport({ collectionId, reason, details }) {
  const { data, error } = await supabase.rpc('submit_collection_report', {
    p_collection_id: collectionId,
    p_reason: reason,
    p_details: details.trim()
  });
  if (error) throw error;
  return data;
}

export async function getPendingReportCount(signal) {
  let query = supabase.from('content_reports').select('id', { count: 'exact', head: true }).eq('status', 'pendiente');
  if (signal) query = query.abortSignal(signal);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export async function getContentReportsPage({ status, targetType = 'all', search, offset = 0, signal }) {
  let query = supabase.from('content_reports').select('id,content_id,collection_id,target_type,content_title,reporter_id,reason,details,status,created_at,reviewed_at,reporter:users!content_reports_reporter_id_fkey(username),reviewer:users!content_reports_reviewed_by_fkey(username)');
  if (status !== 'all') query = query.eq('status', status);
  if (targetType !== 'all') query = query.eq('target_type', targetType);
  if (search.trim()) {
    const pattern = JSON.stringify(literalPattern([search.trim()]));
    query = query.or(`content_title.imatch.${pattern},details.imatch.${pattern}`);
  }
  query = query.order('created_at', { ascending: false }).order('id').range(offset, offset + REPORT_PAGE_SIZE);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error?.code === 'PGRST103' && offset) return { items: [], hasMore: false };
  if (error) throw error;
  return { items: data.slice(0, REPORT_PAGE_SIZE), hasMore: data.length > REPORT_PAGE_SIZE };
}

export async function reviewContentReport(id, status) {
  const { error } = await supabase.rpc('review_content_report', { p_report_id: id, p_status: status });
  if (error) throw error;
}
