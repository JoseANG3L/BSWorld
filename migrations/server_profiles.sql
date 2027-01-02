-- Apply after content_security_rls.sql. The public directory and likes use the same host:port ID.
BEGIN;

CREATE TABLE IF NOT EXISTS public.server_profiles (
  server_id text PRIMARY KEY CHECK (
    length(server_id) <= 261 AND
    server_id ~ '^([a-zA-Z0-9_.-]+|\[[0-9a-fA-F:.]+\]):[1-9][0-9]{0,4}$' AND
    split_part(server_id, ':', -1)::integer BETWEEN 1 AND 65535
  ),
  description text NOT NULL DEFAULT '',
  creators jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(creators) = 'array'),
  links text[] NOT NULL DEFAULT '{}',
  images text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE public.server_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.server_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.server_profiles TO anon, authenticated;
GRANT INSERT, UPDATE ON public.server_profiles TO authenticated;

DROP POLICY IF EXISTS server_profiles_read ON public.server_profiles;
CREATE POLICY server_profiles_read ON public.server_profiles
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS server_profiles_insert ON public.server_profiles;
CREATE POLICY server_profiles_insert ON public.server_profiles
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS server_profiles_update ON public.server_profiles;
CREATE POLICY server_profiles_update ON public.server_profiles
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- One pending proposal per user and server. A proposal is never part of the public profile.
CREATE TABLE IF NOT EXISTS public.server_profile_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id text NOT NULL CHECK (
    length(server_id) <= 261 AND
    server_id ~ '^([a-zA-Z0-9_.-]+|\[[0-9a-fA-F:.]+\]):[1-9][0-9]{0,4}$' AND
    split_part(server_id, ':', -1)::integer BETWEEN 1 AND 65535
  ),
  server_name text NOT NULL CHECK (length(server_name) BETWEEN 1 AND 512),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  changes jsonb NOT NULL CHECK (
    jsonb_typeof(changes) = 'object' AND changes <> '{}'::jsonb AND
    octet_length(changes::text) <= 65536 AND
    changes - ARRAY['description', 'creators', 'links', 'images'] = '{}'::jsonb AND
    (NOT changes ? 'description' OR jsonb_typeof(changes->'description') = 'string') AND
    (NOT changes ? 'creators' OR jsonb_typeof(changes->'creators') = 'array') AND
    (NOT changes ? 'links' OR jsonb_typeof(changes->'links') = 'array') AND
    (NOT changes ? 'images' OR jsonb_typeof(changes->'images') = 'array')
  ),
  UNIQUE (server_id, user_id)
);
CREATE INDEX IF NOT EXISTS server_profile_suggestions_date_idx ON public.server_profile_suggestions(created_at);
ALTER TABLE public.server_profile_suggestions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.server_profile_suggestions FROM PUBLIC, anon, authenticated;
GRANT INSERT (server_id, server_name, changes), SELECT, DELETE ON public.server_profile_suggestions TO authenticated;
DROP POLICY IF EXISTS server_suggestions_submit ON public.server_profile_suggestions;
CREATE POLICY server_suggestions_submit ON public.server_profile_suggestions
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS server_suggestions_read ON public.server_profile_suggestions;
CREATE POLICY server_suggestions_read ON public.server_profile_suggestions
  FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS server_suggestions_review ON public.server_profile_suggestions;
CREATE POLICY server_suggestions_review ON public.server_profile_suggestions
  FOR DELETE TO authenticated USING (public.is_admin());

-- Resolve and publish together so two reviewers cannot process the same proposal.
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
    INSERT INTO public.server_profiles (server_id, description, creators, links, images)
      SELECT target, p.description, p.creators, p.links, p.images
      FROM jsonb_populate_record(NULL::public.server_profiles, p_profile) p
    ON CONFLICT (server_id) DO UPDATE SET
      description = excluded.description, creators = excluded.creators,
      links = excluded.links, images = excluded.images;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.review_server_suggestion(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_server_suggestion(uuid, jsonb) TO authenticated;

COMMIT;
