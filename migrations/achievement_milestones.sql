-- Run after expand_user_achievements.sql and automatic_user_achievements.sql.
-- Existing profiles are evaluated on their next visit or qualifying activity.
BEGIN;
SET LOCAL lock_timeout = '5s';

INSERT INTO public.achievement_definitions (id, metric, title, description, target, tier, sort_order) VALUES
  ('mods-3', 'mods', 'Trío de mods', 'Publica 3 mods en el catálogo.', 3, 1, 0),
  ('mods-15', 'mods', 'Taller en marcha', 'Publica 15 mods en el catálogo.', 15, 2, 0),
  ('mods-75', 'mods', 'Taller de expertos', 'Publica 75 mods en el catálogo.', 75, 3, 0),
  ('mods-150', 'mods', 'Todo un catálogo', 'Publica 150 mods en el catálogo.', 150, 3, 0),

  ('collections-2', 'collections', 'Doble selección', 'Publica 2 colecciones.', 2, 1, 0),
  ('collections-7', 'collections', 'Una para cada día', 'Publica 7 colecciones.', 7, 2, 0),
  ('collections-50', 'collections', 'Archivo de BSWorld', 'Publica 50 colecciones.', 50, 3, 0),

  ('downloads-1', 'downloads', 'Primera descarga', 'Consigue tu primera descarga en un mod público.', 1, 1, 0),
  ('downloads-25', 'downloads', 'De mano en mano', 'Consigue 25 descargas en tus mods públicos.', 25, 1, 0),
  ('downloads-250', 'downloads', 'En plena expansión', 'Consigue 250 descargas en tus mods públicos.', 250, 2, 0),
  ('downloads-2500', 'downloads', 'Éxito de descargas', 'Consigue 2.500 descargas en tus mods públicos.', 2500, 3, 0),

  ('views-25', 'views', 'Primeras miradas', 'Consigue 25 vistas entre tus mods públicos y tus colecciones.', 25, 1, 0),
  ('views-250', 'views', 'En el escaparate', 'Consigue 250 vistas entre tus mods públicos y tus colecciones.', 250, 1, 0),
  ('views-2500', 'views', 'Público en aumento', 'Consigue 2.500 vistas entre tus mods públicos y tus colecciones.', 2500, 2, 0),
  ('views-25000', 'views', 'Estadio lleno', 'Consigue 25.000 vistas entre tus mods públicos y tus colecciones.', 25000, 3, 0),

  ('likes-5', 'likes', 'Cinco corazones', 'Recibe 5 Me gusta de otros usuarios en tus publicaciones.', 5, 1, 0),
  ('likes-75', 'likes', 'Aplauso colectivo', 'Recibe 75 Me gusta de otros usuarios en tus publicaciones.', 75, 3, 0),
  ('likes-1000', 'likes', 'Mil corazones', 'Recibe 1.000 Me gusta de otros usuarios en tus publicaciones.', 1000, 3, 0),

  ('followers-3', 'followers', 'Primeros fans', 'Consigue 3 seguidores.', 3, 1, 0),
  ('followers-75', 'followers', 'Club de fans', 'Consigue 75 seguidores.', 75, 3, 0),
  ('followers-250', 'followers', 'Multitud de seguidores', 'Consigue 250 seguidores.', 250, 3, 0),
  ('following-10', 'following', 'Red en crecimiento', 'Sigue a 10 usuarios diferentes.', 10, 2, 0),
  ('following-50', 'following', 'Siempre al día', 'Sigue a 50 usuarios diferentes.', 50, 3, 0),

  ('comments-3', 'comments', 'Rompe el hielo', 'Comenta en 3 mods públicos diferentes de otros usuarios.', 3, 1, 0),
  ('comments-5', 'comments', 'En la conversación', 'Comenta en 5 mods públicos diferentes de otros usuarios.', 5, 1, 0),
  ('comments-25', 'comments', 'Opinión habitual', 'Comenta en 25 mods públicos diferentes de otros usuarios.', 25, 2, 0),
  ('comments-100', 'comments', 'Cien conversaciones', 'Comenta en 100 mods públicos diferentes de otros usuarios.', 100, 3, 0),

  ('collection-mods-5', 'collection_mods', 'Primer repertorio', 'Incluye 5 mods públicos diferentes en tus colecciones.', 5, 1, 0),
  ('collection-mods-25', 'collection_mods', 'Selección variada', 'Incluye 25 mods públicos diferentes en tus colecciones.', 25, 2, 0),
  ('collection-mods-250', 'collection_mods', 'Gran archivo de mods', 'Incluye 250 mods públicos diferentes en tus colecciones.', 250, 3, 0)
ON CONFLICT (id) DO NOTHING;

-- Keep the existing category order and place intermediate goals between their neighbours.
WITH ordered AS (
  SELECT id, array_position(ARRAY['account', 'mods', 'collections', 'downloads', 'views',
    'likes', 'followers', 'following', 'comments', 'collection_mods'], metric) * 100
    + row_number() OVER (PARTITION BY metric ORDER BY target, id) AS position
  FROM public.achievement_definitions
)
UPDATE public.achievement_definitions a SET sort_order = ordered.position
FROM ordered WHERE ordered.id = a.id AND a.sort_order IS DISTINCT FROM ordered.position;

COMMIT;
