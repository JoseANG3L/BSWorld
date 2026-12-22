BEGIN;

-- Public profiles expose liked collections, while individual reaction rows
-- retain their existing per-account policy.
CREATE OR REPLACE FUNCTION public.get_user_liked_collections(p_user_id uuid)
RETURNS SETOF public.public_mod_collections
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT collection.*
  FROM public.mod_collection_likes AS reaction
  JOIN public.public_mod_collections AS collection ON collection.id = reaction.collection_id
  WHERE reaction.user_id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.get_user_liked_collection_count(p_user_id uuid)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*) FROM public.mod_collection_likes WHERE user_id = p_user_id;
$$;

REVOKE ALL ON FUNCTION public.get_user_liked_collections(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_user_liked_collection_count(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_liked_collections(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_liked_collection_count(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
