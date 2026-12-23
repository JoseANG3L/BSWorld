BEGIN;

-- The only public information about rewards is the cosmetic currently equipped.
-- Resolve both stable IDs and older creator names in one bounded request.
CREATE OR REPLACE FUNCTION public.get_public_avatar_frames(
  p_user_ids uuid[],
  p_usernames text[]
)
RETURNS TABLE (lookup_key text, user_id uuid, frame jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH requested_ids AS (
    SELECT DISTINCT requested.id FROM unnest(coalesce(p_user_ids, '{}'::uuid[])) AS requested(id)
    WHERE requested.id IS NOT NULL LIMIT 100
  ), requested_names AS (
    SELECT DISTINCT lower(btrim(requested.name)) AS name
    FROM unnest(coalesce(p_usernames, '{}'::text[])) AS requested(name)
    WHERE length(btrim(requested.name)) BETWEEN 1 AND 100 LIMIT 100
  ), identities AS (
    SELECT 'id:' || u.id::text AS lookup_key, u.id AS user_id
    FROM requested_ids requested JOIN public.users u ON u.id = requested.id
    UNION ALL
    SELECT 'name:' || requested.name, history.user_id
    FROM requested_names requested JOIN public.profile_username_history history ON history.username_key = requested.name
  )
  SELECT identity.lookup_key, identity.user_id, to_jsonb(frame)
  FROM identities identity
  LEFT JOIN public.profile_equipped_frames equipped ON equipped.user_id = identity.user_id
  LEFT JOIN public.profile_frames frame ON frame.id = equipped.frame_id;
$$;

REVOKE ALL ON FUNCTION public.get_public_avatar_frames(uuid[], text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_avatar_frames(uuid[], text[]) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
