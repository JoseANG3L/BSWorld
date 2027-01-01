-- Apply after achievement_goals.sql. Profile visits evaluate both milestones.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.achievement_definitions
  DROP CONSTRAINT achievement_definitions_metric_check,
  ADD CONSTRAINT achievement_definitions_metric_check CHECK (metric IN (
    'account', 'account_days', 'mods', 'collections', 'downloads', 'views',
    'likes', 'followers', 'following', 'comments', 'collection_mods'
  ));

CREATE OR REPLACE FUNCTION public.profile_achievement_metrics(p_profile_id uuid, p_metrics text[])
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
  account_days bigint := 0;
  mod_count bigint := 0;
  collection_count bigint := 0;
  mod_views numeric := 0;
  collection_views numeric := 0;
  download_count numeric := 0;
  mod_likes bigint := 0;
  collection_likes bigint := 0;
  follower_count bigint := 0;
  following_count bigint := 0;
  commented_mod_count bigint := 0;
  collected_mod_count bigint := 0;
BEGIN
  -- Use the registration timestamp, independent of profile edits and local time zones.
  IF 'account_days' = ANY(p_metrics) THEN
    SELECT greatest(0, floor(extract(epoch FROM (now() - u.created_at)) / 86400))
    INTO account_days FROM auth.users u WHERE u.id = p_profile_id;
  END IF;
  IF p_metrics && ARRAY['mods', 'views', 'downloads'] THEN
    SELECT count(*), coalesce(sum(greatest(c.vistas, 0)), 0),
      coalesce(sum(CASE WHEN 'downloads' = ANY(p_metrics) THEN public.catalog_download_count(c.descargas) END), 0)
    INTO mod_count, mod_views, download_count
    FROM public.content c WHERE c.aporte = p_profile_id AND c.estado = 'aceptado'
      AND c.visibilidad = 'publico' AND c.parent_id IS NULL;
  END IF;
  IF p_metrics && ARRAY['collections', 'views'] THEN
    SELECT count(*), coalesce(sum(greatest(c.vistas, 0)), 0)
    INTO collection_count, collection_views FROM public.mod_collections c WHERE c.owner_id = p_profile_id;
  END IF;
  IF 'likes' = ANY(p_metrics) THEN
    SELECT count(*) INTO mod_likes FROM public.likes l JOIN public.content c ON c.id = l.content_id
    WHERE c.aporte = p_profile_id AND c.estado = 'aceptado' AND c.visibilidad = 'publico'
      AND c.parent_id IS NULL AND l.user_id <> p_profile_id;
    SELECT count(*) INTO collection_likes
    FROM public.mod_collection_likes l JOIN public.mod_collections c ON c.id = l.collection_id
    WHERE c.owner_id = p_profile_id AND l.user_id <> p_profile_id;
  END IF;
  IF 'followers' = ANY(p_metrics) THEN
    SELECT count(*) INTO follower_count FROM public.follows
    WHERE following_id = p_profile_id AND follower_id <> p_profile_id;
  END IF;
  IF 'following' = ANY(p_metrics) THEN
    SELECT count(DISTINCT following_id) INTO following_count FROM public.follows
    WHERE follower_id = p_profile_id AND following_id <> p_profile_id;
  END IF;
  IF 'comments' = ANY(p_metrics) THEN
    SELECT count(DISTINCT c.id) INTO commented_mod_count
    FROM public.comments reply JOIN public.content c ON c.id = reply.content_id
    WHERE reply.user_id = p_profile_id AND c.aporte IS DISTINCT FROM p_profile_id
      AND c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL;
  END IF;
  IF 'collection_mods' = ANY(p_metrics) THEN
    SELECT count(DISTINCT c.id) INTO collected_mod_count FROM public.mod_collections collection
    JOIN public.mod_collection_items item ON item.collection_id = collection.id
    JOIN public.content c ON c.id = item.mod_id
    WHERE collection.owner_id = p_profile_id AND c.estado = 'aceptado'
      AND c.visibilidad = 'publico' AND c.parent_id IS NULL;
  END IF;

  RETURN jsonb_build_object('account', 1, 'account_days', coalesce(account_days, 0),
    'mods', mod_count, 'collections', collection_count,
    'downloads', download_count, 'views', mod_views + collection_views, 'likes', mod_likes + collection_likes,
    'followers', follower_count, 'following', following_count, 'comments', commented_mod_count,
    'collection_mods', collected_mod_count);
END $$;

REVOKE ALL ON FUNCTION public.profile_achievement_metrics(uuid, text[]) FROM PUBLIC, anon, authenticated;

INSERT INTO public.achievement_definitions (id, metric, title, description, target, tier, sort_order) VALUES
  ('account-week', 'account_days', 'Primera semana', 'Cumple 7 días en BSWorld desde tu registro.', 7, 1, 102),
  ('account-month', 'account_days', 'Un mes en la comunidad', 'Cumple 30 días en BSWorld desde tu registro.', 30, 2, 103)
ON CONFLICT (id) DO NOTHING;

COMMIT;
