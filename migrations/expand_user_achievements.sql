BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.achievement_definitions
  DROP CONSTRAINT IF EXISTS achievement_definitions_metric_check;
ALTER TABLE public.achievement_definitions
  ADD CONSTRAINT achievement_definitions_metric_check CHECK (metric IN (
    'account', 'mods', 'collections', 'downloads', 'views', 'likes', 'followers',
    'following', 'comments', 'collection_mods'
  ));

CREATE INDEX IF NOT EXISTS comments_user_content_idx ON public.comments (user_id, content_id);

INSERT INTO public.achievement_definitions (id, metric, title, description, target, tier, sort_order) VALUES
  ('mods-10', 'mods', 'Diez aportes', 'Publica 10 mods en el catálogo.', 10, 2, 0),
  ('mods-50', 'mods', 'Creador veterano', 'Publica 50 mods en el catálogo.', 50, 3, 0),
  ('mods-100', 'mods', 'Un centenar de mods', 'Publica 100 mods en el catálogo.', 100, 3, 0),
  ('mods-250', 'mods', 'Leyenda del modding', 'Publica 250 mods en el catálogo.', 250, 3, 0),
  ('collections-3', 'collections', 'Primeras colecciones', 'Publica 3 colecciones.', 3, 1, 0),
  ('collections-10', 'collections', 'Selección experta', 'Publica 10 colecciones.', 10, 2, 0),
  ('collections-25', 'collections', 'Biblioteca de mods', 'Publica 25 colecciones.', 25, 3, 0),
  ('downloads-50', 'downloads', 'En circulación', 'Consigue 50 descargas en tus mods públicos.', 50, 1, 0),
  ('downloads-500', 'downloads', 'Éxito compartido', 'Consigue 500 descargas en tus mods públicos.', 500, 2, 0),
  ('downloads-5000', 'downloads', 'Cinco mil descargas', 'Consigue 5.000 descargas en tus mods públicos.', 5000, 3, 0),
  ('downloads-10000', 'downloads', 'Diez mil descargas', 'Consigue 10.000 descargas en tus mods públicos.', 10000, 3, 0),
  ('views-500', 'views', 'Ganando visibilidad', 'Consigue 500 vistas en tus mods y colecciones públicos.', 500, 1, 0),
  ('views-5000', 'views', 'En boca de todos', 'Consigue 5.000 vistas en tus mods y colecciones públicos.', 5000, 2, 0),
  ('views-50000', 'views', 'Gran audiencia', 'Consigue 50.000 vistas en tus mods y colecciones públicos.', 50000, 3, 0),
  ('views-100000', 'views', 'Cien mil miradas', 'Consigue 100.000 vistas en tus mods y colecciones públicos.', 100000, 3, 0),
  ('likes-1', 'likes', 'Primer Me gusta', 'Recibe tu primer Me gusta de otro usuario en tus publicaciones.', 1, 1, 0),
  ('likes-25', 'likes', 'Apreciado', 'Recibe 25 Me gusta de otros usuarios en tus publicaciones.', 25, 2, 0),
  ('likes-100', 'likes', 'Cien corazones', 'Recibe 100 Me gusta de otros usuarios en tus publicaciones.', 100, 3, 0),
  ('likes-500', 'likes', 'Estrella de BSWorld', 'Recibe 500 Me gusta de otros usuarios en tus publicaciones.', 500, 3, 0),
  ('followers-5', 'followers', 'Círculo de amigos', 'Consigue 5 seguidores.', 5, 1, 0),
  ('followers-25', 'followers', 'Referente', 'Consigue 25 seguidores.', 25, 2, 0),
  ('followers-100', 'followers', 'Comunidad consolidada', 'Consigue 100 seguidores.', 100, 3, 0),
  ('following-1', 'following', 'Primera conexión', 'Sigue a tu primer usuario.', 1, 1, 0),
  ('following-5', 'following', 'En buena compañía', 'Sigue a 5 usuarios diferentes.', 5, 2, 0),
  ('following-25', 'following', 'Conectado', 'Sigue a 25 usuarios diferentes.', 25, 3, 0),
  ('comments-1', 'comments', 'Tu primera opinión', 'Comenta en un mod público de otro usuario.', 1, 1, 0),
  ('comments-10', 'comments', 'Voz de la comunidad', 'Comenta en 10 mods públicos diferentes de otros usuarios.', 10, 2, 0),
  ('comments-50', 'comments', 'Conversador', 'Comenta en 50 mods públicos diferentes de otros usuarios.', 50, 3, 0),
  ('collection-mods-10', 'collection_mods', 'Explorador de mods', 'Incluye 10 mods públicos diferentes en tus colecciones.', 10, 1, 0),
  ('collection-mods-50', 'collection_mods', 'Biblioteca personal', 'Incluye 50 mods públicos diferentes en tus colecciones.', 50, 2, 0),
  ('collection-mods-100', 'collection_mods', 'Guardián del catálogo', 'Incluye 100 mods públicos diferentes en tus colecciones.', 100, 3, 0)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  metric = EXCLUDED.metric,
  target = EXCLUDED.target,
  tier = EXCLUDED.tier;

-- Ordena los niveles por meta dentro de cada categoría, conservando los IDs previos.
WITH ordered AS (
  SELECT id, array_position(ARRAY['account', 'mods', 'collections', 'downloads', 'views',
    'likes', 'followers', 'following', 'comments', 'collection_mods'], metric) * 100
    + row_number() OVER (PARTITION BY metric ORDER BY target, id) AS position
  FROM public.achievement_definitions
)
UPDATE public.achievement_definitions a SET sort_order = ordered.position
FROM ordered WHERE ordered.id = a.id AND a.sort_order IS DISTINCT FROM ordered.position;

CREATE OR REPLACE FUNCTION public.get_profile_achievements(p_profile_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  mod_count bigint;
  collection_count bigint;
  mod_views numeric;
  collection_views numeric;
  download_count numeric;
  mod_likes bigint;
  collection_likes bigint;
  follower_count bigint;
  following_count bigint;
  commented_mod_count bigint;
  collected_mod_count bigint;
  metrics jsonb;
  new_achievements text[];
BEGIN
  IF p_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_profile_id) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT count(*), coalesce(sum(greatest(c.vistas, 0)), 0),
    coalesce(sum(public.catalog_download_count(c.descargas)), 0)
  INTO mod_count, mod_views, download_count
  FROM public.content c
  WHERE c.aporte = p_profile_id AND c.estado = 'aceptado'
    AND c.visibilidad = 'publico' AND c.parent_id IS NULL;

  SELECT count(*), coalesce(sum(greatest(c.vistas, 0)), 0)
  INTO collection_count, collection_views
  FROM public.mod_collections c
  WHERE c.owner_id = p_profile_id;

  SELECT count(*) INTO mod_likes
  FROM public.likes l JOIN public.content c ON c.id = l.content_id
  WHERE c.aporte = p_profile_id AND c.estado = 'aceptado'
    AND c.visibilidad = 'publico' AND c.parent_id IS NULL AND l.user_id <> p_profile_id;

  SELECT count(*) INTO collection_likes
  FROM public.mod_collection_likes l JOIN public.mod_collections c ON c.id = l.collection_id
  WHERE c.owner_id = p_profile_id AND l.user_id <> p_profile_id;

  SELECT count(*) INTO follower_count
  FROM public.follows WHERE following_id = p_profile_id AND follower_id <> p_profile_id;

  SELECT count(DISTINCT following_id) INTO following_count
  FROM public.follows WHERE follower_id = p_profile_id AND following_id <> p_profile_id;

  SELECT count(DISTINCT c.id) INTO commented_mod_count
  FROM public.comments comment JOIN public.content c ON c.id = comment.content_id
  WHERE comment.user_id = p_profile_id AND c.aporte IS DISTINCT FROM p_profile_id
    AND c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL;

  SELECT count(DISTINCT c.id) INTO collected_mod_count
  FROM public.mod_collections collection
  JOIN public.mod_collection_items item ON item.collection_id = collection.id
  JOIN public.content c ON c.id = item.mod_id
  WHERE collection.owner_id = p_profile_id AND c.estado = 'aceptado'
    AND c.visibilidad = 'publico' AND c.parent_id IS NULL;

  metrics := jsonb_build_object(
    'account', 1,
    'mods', mod_count,
    'collections', collection_count,
    'downloads', download_count,
    'views', mod_views + collection_views,
    'likes', mod_likes + collection_likes,
    'followers', follower_count,
    'following', following_count,
    'comments', commented_mod_count,
    'collection_mods', collected_mod_count
  );

  WITH unlocked AS (
    INSERT INTO public.user_achievements (user_id, achievement_id)
    SELECT p_profile_id, a.id FROM public.achievement_definitions a
    WHERE (metrics->>a.metric)::numeric >= a.target
    ON CONFLICT (user_id, achievement_id) DO NOTHING
    RETURNING achievement_id
  )
  SELECT coalesce(array_agg(achievement_id), ARRAY[]::text[])
  INTO new_achievements FROM unlocked;

  RETURN (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id,
      'metric', a.metric,
      'title', a.title,
      'description', a.description,
      'target', a.target,
      'tier', a.tier,
      'progress', least(a.target, greatest(0, (metrics->>a.metric)::numeric)),
      'earned_at', u.earned_at,
      'newly_unlocked', coalesce(auth.uid() = p_profile_id, false) AND a.id = ANY(new_achievements)
    ) ORDER BY a.sort_order), '[]'::jsonb)
    FROM public.achievement_definitions a
    LEFT JOIN public.user_achievements u ON u.achievement_id = a.id AND u.user_id = p_profile_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_profile_achievements(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_achievements(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
