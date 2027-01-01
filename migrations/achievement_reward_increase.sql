-- Apply after achievement_progressive_points.sql. Only unclaimed rewards use
-- this schedule. Existing receipts, balances and frame prices stay unchanged.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.achievement_point_schedule()
RETURNS TABLE (achievement_id text, reward_points integer)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT id, (200 + 40 * (dense_rank() OVER (ORDER BY target) - 1))::integer
  FROM public.achievement_definitions;
$$;

REVOKE ALL ON FUNCTION public.achievement_point_schedule() FROM PUBLIC, anon, authenticated;

COMMIT;
