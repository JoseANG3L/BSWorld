BEGIN;

-- Aggregate all collections published by the profile owner in a single read.
CREATE OR REPLACE FUNCTION public.get_published_collection_stats(p_owner_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'count', count(*),
    'vistas', coalesce(sum(vistas), 0),
    'likes', coalesce(sum(likes_count), 0)
  )
  FROM public.mod_collections
  WHERE owner_id = p_owner_id;
$$;

REVOKE ALL ON FUNCTION public.get_published_collection_stats(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_published_collection_stats(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
