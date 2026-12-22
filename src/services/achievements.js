import { supabase } from './supabaseClient';

export async function getProfileAchievements(profileId, signal) {
  let query = supabase.rpc('get_profile_achievements', { p_profile_id: profileId });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('No se pudieron interpretar los logros.');
  return data;
}

export async function claimAchievementToasts() {
  const { data, error } = await supabase.rpc('claim_achievement_toasts');
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('No se pudieron interpretar los avisos de logros.');
  return data;
}
