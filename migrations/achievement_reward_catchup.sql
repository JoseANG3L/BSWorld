-- Apply after achievement_reward_increase.sql. Balances already sum claim.points
-- and deduct frame purchases separately. Keep the original receipt for auditing.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.achievement_point_claims
  ADD COLUMN IF NOT EXISTS points_before_increase integer
    CHECK (points_before_increase > 0 AND points_before_increase < points),
  ADD COLUMN IF NOT EXISTS increased_at timestamptz;

UPDATE public.achievement_point_claims AS c
SET points_before_increase = c.points,
    points = s.reward_points,
    increased_at = now()
FROM public.achievement_point_schedule() AS s
WHERE c.achievement_id = s.achievement_id
  AND c.points_before_increase IS NULL
  AND c.points < s.reward_points;

COMMIT;
