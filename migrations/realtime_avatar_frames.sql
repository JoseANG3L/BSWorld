BEGIN;
SET LOCAL lock_timeout = '5s';

-- These two columns are already public through get_public_avatar_frames.
-- Realtime needs read access to them, while ownership and points remain private.
GRANT SELECT (user_id, frame_id) ON TABLE public.profile_equipped_frames TO anon, authenticated;
DROP POLICY IF EXISTS public_equipped_frame_read ON public.profile_equipped_frames;
CREATE POLICY public_equipped_frame_read ON public.profile_equipped_frames
  FOR SELECT TO anon, authenticated USING (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime' AND NOT puballtables)
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profile_equipped_frames'
    ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profile_equipped_frames;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
