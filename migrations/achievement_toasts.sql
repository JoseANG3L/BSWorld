BEGIN;
SET LOCAL lock_timeout = '5s';

-- Claim only the current user's pending floating notices, without consuming unread state.
-- The stored notified_at prevents multiple tabs or reconnects from showing the same award.
CREATE OR REPLACE FUNCTION public.claim_achievement_toasts()
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH claimed AS (
    UPDATE public.user_achievements award SET notified_at = now()
    FROM public.notifications notice
    WHERE award.user_id = (SELECT auth.uid()) AND award.notified_at IS NULL
      AND notice.userid = award.user_id AND notice.achievementid = award.achievement_id
      AND notice.type = 'achievement'
    RETURNING notice.id, notice.userid, notice.type, notice.achievementid,
      notice.achievementtitle, notice.creado, notice.leida
  )
  SELECT coalesce(jsonb_agg(to_jsonb(claimed) ORDER BY creado, id)
    FILTER (WHERE leida IS FALSE), '[]'::jsonb) FROM claimed;
$$;

REVOKE ALL ON FUNCTION public.claim_achievement_toasts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_achievement_toasts() TO authenticated;

-- Visiting a profile must not consume the global notice before it can be displayed.
CREATE OR REPLACE FUNCTION public.get_profile_achievements(p_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  metrics jsonb;
  metric_names text[];
BEGIN
  IF p_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_profile_id) THEN RETURN '[]'::jsonb; END IF;

  SELECT array_agg(DISTINCT metric) INTO metric_names FROM public.achievement_definitions;
  metrics := public.profile_achievement_metrics(p_profile_id, metric_names);
  IF EXISTS (SELECT 1 FROM public.achievement_definitions a WHERE (metrics->>a.metric)::numeric >= a.target
    AND NOT EXISTS (SELECT 1 FROM public.user_achievements u WHERE u.user_id = p_profile_id AND u.achievement_id = a.id)) THEN
    PERFORM public.award_profile_achievements(p_profile_id, metric_names);
  END IF;

  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'metric', a.metric, 'title', a.title, 'description', a.description,
    'target', a.target, 'tier', a.tier,
    'progress', CASE WHEN u.earned_at IS NOT NULL THEN a.target ELSE least(a.target, greatest(0, (metrics->>a.metric)::numeric)) END,
    'earned_at', u.earned_at, 'newly_unlocked', false
  ) ORDER BY a.sort_order), '[]'::jsonb)
  FROM public.achievement_definitions a LEFT JOIN public.user_achievements u ON u.achievement_id = a.id AND u.user_id = p_profile_id);
END $$;

REVOKE ALL ON FUNCTION public.get_profile_achievements(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_achievements(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
