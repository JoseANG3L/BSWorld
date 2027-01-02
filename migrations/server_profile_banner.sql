-- Apply after server_profiles.sql. Existing profiles use the site's default banner.
BEGIN;

ALTER TABLE public.server_profiles ADD COLUMN IF NOT EXISTS banner text NOT NULL DEFAULT '';

ALTER TABLE public.server_profile_suggestions
  DROP CONSTRAINT IF EXISTS server_profile_suggestions_changes_check,
  ADD CONSTRAINT server_profile_suggestions_changes_check CHECK (
    jsonb_typeof(changes) = 'object' AND changes <> '{}'::jsonb AND
    octet_length(changes::text) <= 65536 AND
    changes - ARRAY['description', 'creators', 'links', 'images', 'banner'] = '{}'::jsonb AND
    (NOT changes ? 'description' OR jsonb_typeof(changes->'description') = 'string') AND
    (NOT changes ? 'creators' OR jsonb_typeof(changes->'creators') = 'array') AND
    (NOT changes ? 'links' OR jsonb_typeof(changes->'links') = 'array') AND
    (NOT changes ? 'images' OR jsonb_typeof(changes->'images') = 'array') AND
    (NOT changes ? 'banner' OR jsonb_typeof(changes->'banner') = 'string')
  );

CREATE OR REPLACE FUNCTION public.review_server_suggestion(p_id uuid, p_profile jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  target text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Se requiere una cuenta de administrador' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.server_profile_suggestions WHERE id = p_id RETURNING server_id INTO target;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta sugerencia ya fue revisada' USING ERRCODE = '40001';
  END IF;
  IF p_profile IS NOT NULL THEN
    INSERT INTO public.server_profiles (server_id, description, creators, links, images, banner)
      SELECT target, p.description, p.creators, p.links, p.images, coalesce(p.banner, '')
      FROM jsonb_populate_record(NULL::public.server_profiles, p_profile) p
    ON CONFLICT (server_id) DO UPDATE SET
      description = excluded.description, creators = excluded.creators,
      links = excluded.links, images = excluded.images,
      banner = coalesce(p_profile->>'banner', server_profiles.banner);
  END IF;
END;
$$;

COMMIT;
