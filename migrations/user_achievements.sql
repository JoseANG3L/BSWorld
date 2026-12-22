BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.achievement_definitions (
  id text PRIMARY KEY,
  metric text NOT NULL CHECK (metric IN ('account', 'mods', 'collections', 'downloads', 'views', 'likes', 'followers')),
  title text NOT NULL,
  description text NOT NULL,
  target integer NOT NULL CHECK (target > 0),
  tier smallint NOT NULL CHECK (tier BETWEEN 1 AND 3),
  sort_order integer NOT NULL
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.achievement_definitions(id),
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

ALTER TABLE public.achievement_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.achievement_definitions, public.user_achievements FROM PUBLIC, anon, authenticated;

INSERT INTO public.achievement_definitions (id, metric, title, description, target, tier, sort_order) VALUES
  ('welcome', 'account', 'Bienvenido a BSWorld', 'Completa tu registro en la comunidad.', 1, 1, 10),
  ('mods-1', 'mods', 'Primer aporte', 'Publica tu primer mod en el catálogo.', 1, 1, 20),
  ('mods-5', 'mods', 'Creador activo', 'Publica 5 mods en el catálogo.', 5, 2, 21),
  ('mods-25', 'mods', 'Gran colaborador', 'Publica 25 mods en el catálogo.', 25, 3, 22),
  ('collections-1', 'collections', 'Coleccionista', 'Publica tu primera colección.', 1, 1, 30),
  ('collections-5', 'collections', 'Curador de mods', 'Publica 5 colecciones.', 5, 2, 31),
  ('collections-15', 'collections', 'Maestro de colecciones', 'Publica 15 colecciones.', 15, 3, 32),
  ('downloads-10', 'downloads', 'Primeras descargas', 'Consigue 10 descargas en tus mods públicos.', 10, 1, 40),
  ('downloads-100', 'downloads', 'Modder destacado', 'Consigue 100 descargas en tus mods públicos.', 100, 2, 41),
  ('downloads-1000', 'downloads', 'Mil descargas', 'Consigue 1.000 descargas en tus mods públicos.', 1000, 3, 42),
  ('views-100', 'views', 'En el radar', 'Consigue 100 vistas en tus mods y colecciones públicos.', 100, 1, 50),
  ('views-1000', 'views', 'Atrayendo miradas', 'Consigue 1.000 vistas en tus mods y colecciones públicos.', 1000, 2, 51),
  ('views-10000', 'views', 'Fenómeno de la comunidad', 'Consigue 10.000 vistas en tus mods y colecciones públicos.', 10000, 3, 52),
  ('likes-10', 'likes', 'Primer reconocimiento', 'Recibe 10 Me gusta de otros usuarios en tus publicaciones.', 10, 1, 60),
  ('likes-50', 'likes', 'Favorito de la comunidad', 'Recibe 50 Me gusta de otros usuarios en tus publicaciones.', 50, 2, 61),
  ('likes-250', 'likes', 'Ídolo de la comunidad', 'Recibe 250 Me gusta de otros usuarios en tus publicaciones.', 250, 3, 62),
  ('followers-1', 'followers', 'Primer seguidor', 'Consigue tu primer seguidor.', 1, 1, 70),
  ('followers-10', 'followers', 'Creando comunidad', 'Consigue 10 seguidores.', 10, 2, 71),
  ('followers-50', 'followers', 'Influyente', 'Consigue 50 seguidores.', 50, 3, 72)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  metric = EXCLUDED.metric,
  target = EXCLUDED.target,
  tier = EXCLUDED.tier,
  sort_order = EXCLUDED.sort_order;

-- Evalúa las metas de un perfil con datos públicos, sin escrituras de logros desde el cliente.
-- Los logros obtenidos se conservan aunque cambien los contadores o se elimine contenido.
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

  metrics := jsonb_build_object(
    'account', 1,
    'mods', mod_count,
    'collections', collection_count,
    'downloads', download_count,
    'views', mod_views + collection_views,
    'likes', mod_likes + collection_likes,
    'followers', follower_count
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
