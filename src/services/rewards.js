import { supabase } from './supabaseClient';

async function rewardRequest(name, params = {}, signal) {
  let query = supabase.rpc(name, params);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export const getRewardBalance = signal => rewardRequest('get_reward_balance', {}, signal);
export const claimAchievementPoints = achievementId => rewardRequest('claim_achievement_points', { p_achievement_id: achievementId });
export const getRewardShop = signal => rewardRequest('get_reward_shop', {}, signal);
export const redeemProfileFrame = frameId => rewardRequest('redeem_profile_frame', { p_frame_id: frameId });
export const equipProfileFrame = frameId => rewardRequest('equip_profile_frame', { p_frame_id: frameId });
