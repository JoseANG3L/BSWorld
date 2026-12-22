BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS achievementid text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS achievementtitle text;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_achievement_owner_fkey;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_achievement_owner_fkey
  FOREIGN KEY (userid, achievementid) REFERENCES public.user_achievements (user_id, achievement_id) ON DELETE CASCADE;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_achievement_payload_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_achievement_payload_check CHECK (
  (type = 'achievement' AND achievementid IS NOT NULL AND achievementtitle IS NOT NULL AND modid IS NULL)
  OR (type <> 'achievement' AND achievementid IS NULL AND achievementtitle IS NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_achievement_unique_idx
  ON public.notifications (userid, achievementid) WHERE type = 'achievement';

-- Achievement notices come from the actual award, in the same transaction.
CREATE OR REPLACE FUNCTION public.notify_achievement_unlock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.notifications (userid, type, achievementid, achievementtitle, creado, leida)
  SELECT NEW.user_id, 'achievement', definition.id, definition.title, NEW.earned_at, false
  FROM public.achievement_definitions definition WHERE definition.id = NEW.achievement_id
  ON CONFLICT (userid, achievementid) WHERE type = 'achievement' DO NOTHING;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.notify_achievement_unlock() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_achievement_unlock ON public.user_achievements;
CREATE TRIGGER notify_achievement_unlock AFTER INSERT ON public.user_achievements
  FOR EACH ROW EXECUTE FUNCTION public.notify_achievement_unlock();

-- Apply the restriction alongside every existing permissive notification policy.
DROP POLICY IF EXISTS notifications_achievement_server_insert ON public.notifications;
CREATE POLICY notifications_achievement_server_insert ON public.notifications AS RESTRICTIVE
  FOR INSERT TO anon, authenticated WITH CHECK (type <> 'achievement');

CREATE OR REPLACE FUNCTION public.protect_achievement_notification()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (OLD.type = 'achievement' OR NEW.type = 'achievement') AND (
    OLD.type IS DISTINCT FROM NEW.type OR OLD.userid IS DISTINCT FROM NEW.userid
    OR OLD.achievementid IS DISTINCT FROM NEW.achievementid OR OLD.achievementtitle IS DISTINCT FROM NEW.achievementtitle
  ) THEN
    RAISE EXCEPTION 'El logro de una notificación no se puede modificar' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.protect_achievement_notification() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS protect_achievement_notification ON public.notifications;
CREATE TRIGGER protect_achievement_notification BEFORE UPDATE OF type, userid, achievementid, achievementtitle ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.protect_achievement_notification();

NOTIFY pgrst, 'reload schema';
COMMIT;
