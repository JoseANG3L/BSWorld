BEGIN;

-- Only publication edits advance the modification timestamp. Engagement
-- counter updates do not change when the collection was last edited.
CREATE OR REPLACE FUNCTION public.keep_mod_collection_timestamps()
RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  NEW.created_at := OLD.created_at;
  NEW.updated_at := greatest(clock_timestamp(), OLD.updated_at + interval '1 microsecond');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS mod_collection_edit_timestamps ON public.mod_collections;
CREATE TRIGGER mod_collection_edit_timestamps
  BEFORE UPDATE OF title, description, updated_at ON public.mod_collections
  FOR EACH ROW EXECUTE FUNCTION public.keep_mod_collection_timestamps();

REVOKE ALL ON FUNCTION public.keep_mod_collection_timestamps() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
