-- Apply after achievement_account_age.sql. Rank targets across the entire catalog,
-- before selecting a particular user or award. Tiers only control medal colors.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.achievement_point_schedule()
RETURNS TABLE (achievement_id text, reward_points integer)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT id, (50 + 10 * (dense_rank() OVER (ORDER BY target) - 1))::integer
  FROM public.achievement_definitions;
$$;

REVOKE ALL ON FUNCTION public.achievement_point_schedule() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_achievement_points(p_achievement_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  reward integer;
  awarded integer;
  claim_date timestamptz;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Inicia sesión para reclamar puntos' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(caller::text, 815739));
  SELECT schedule.reward_points INTO reward
  FROM public.user_achievements award
  JOIN public.achievement_point_schedule() schedule ON schedule.achievement_id=award.achievement_id
  WHERE award.user_id=caller AND award.achievement_id=p_achievement_id;
  IF NOT FOUND OR reward<=0 THEN RAISE EXCEPTION 'Este logro aún no está desbloqueado' USING ERRCODE='42501'; END IF;
  INSERT INTO public.achievement_point_claims (user_id,achievement_id,points) VALUES (caller,p_achievement_id,reward)
  ON CONFLICT (user_id,achievement_id) DO NOTHING RETURNING points,claimed_at INTO awarded,claim_date;
  IF awarded IS NULL THEN
    SELECT claimed_at INTO claim_date FROM public.achievement_point_claims WHERE user_id=caller AND achievement_id=p_achievement_id;
  END IF;
  RETURN jsonb_build_object('balance',public.reward_points_balance(caller),'points_awarded',coalesce(awarded,0),'claimed_at',claim_date);
END $$;

-- A claim is a receipt. Show the owner the original amount for past claims.
CREATE OR REPLACE FUNCTION public.get_profile_achievements(p_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE metrics jsonb; metric_names text[];
BEGIN
  IF p_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id=p_profile_id) THEN RETURN '[]'::jsonb; END IF;
  SELECT array_agg(DISTINCT metric) INTO metric_names FROM public.achievement_definitions;
  metrics := public.profile_achievement_metrics(p_profile_id,metric_names);
  IF EXISTS (SELECT 1 FROM public.achievement_definitions a WHERE (metrics->>a.metric)::numeric>=a.target
    AND NOT EXISTS (SELECT 1 FROM public.user_achievements u WHERE u.user_id=p_profile_id AND u.achievement_id=a.id)) THEN
    PERFORM public.award_profile_achievements(p_profile_id,metric_names);
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',a.id,'metric',a.metric,'title',a.title,'description',a.description,'target',a.target,'tier',a.tier,
    'progress',CASE WHEN u.earned_at IS NOT NULL THEN a.target ELSE least(a.target,greatest(0,(metrics->>a.metric)::numeric)) END,
    'earned_at',u.earned_at,'newly_unlocked',false,'reward_points',coalesce(claim.points,schedule.reward_points),
    'claimed_at',claim.claimed_at
  ) ORDER BY a.sort_order),'[]'::jsonb)
  FROM public.achievement_definitions a
  JOIN public.achievement_point_schedule() schedule ON schedule.achievement_id=a.id
  LEFT JOIN public.user_achievements u ON u.achievement_id=a.id AND u.user_id=p_profile_id
  LEFT JOIN public.achievement_point_claims claim ON claim.achievement_id=a.id AND claim.user_id=p_profile_id AND p_profile_id=(SELECT auth.uid()));
END $$;

COMMIT;
