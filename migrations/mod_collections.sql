BEGIN;

CREATE TABLE IF NOT EXISTS public.mod_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 3000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mod_collection_items (
  collection_id uuid NOT NULL REFERENCES public.mod_collections(id) ON DELETE CASCADE,
  mod_id uuid NOT NULL REFERENCES public.content(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position BETWEEN 1 AND 100),
  PRIMARY KEY (collection_id, mod_id),
  UNIQUE (collection_id, position)
);

CREATE INDEX IF NOT EXISTS mod_collections_recent_idx ON public.mod_collections(created_at DESC, id);
CREATE INDEX IF NOT EXISTS mod_collections_owner_idx ON public.mod_collections(owner_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS mod_collection_items_mod_idx ON public.mod_collection_items(mod_id);

ALTER TABLE public.mod_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mod_collection_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mod_collections_public_read ON public.mod_collections;
CREATE POLICY mod_collections_public_read ON public.mod_collections
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS mod_collection_items_public_read ON public.mod_collection_items;
CREATE POLICY mod_collection_items_public_read ON public.mod_collection_items
  FOR SELECT TO anon, authenticated USING (
    EXISTS (
      SELECT 1 FROM public.content AS mod
      WHERE mod.id = mod_collection_items.mod_id
        AND mod.estado = 'aceptado' AND mod.visibilidad = 'publico' AND mod.parent_id IS NULL
    )
  );

-- All writes go through the transactional functions below.
REVOKE ALL ON public.mod_collections, public.mod_collection_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.mod_collections, public.mod_collection_items TO anon, authenticated;

CREATE OR REPLACE VIEW public.public_mod_collections
WITH (security_invoker = true) AS
SELECT collection.id, collection.owner_id, collection.title, collection.description,
       collection.created_at, collection.updated_at, author.username AS owner_name,
       author.avatar AS owner_avatar, summary.mod_count, summary.preview_images
FROM public.mod_collections AS collection
JOIN public.users AS author ON author.id = collection.owner_id
CROSS JOIN LATERAL (
  SELECT count(*)::integer AS mod_count,
         coalesce((array_agg(mod.imagen::text ORDER BY item.position)
           FILTER (WHERE mod.imagen IS NOT NULL))[1:3], ARRAY[]::text[]) AS preview_images
  FROM public.mod_collection_items AS item
  JOIN public.content AS mod ON mod.id = item.mod_id
  WHERE item.collection_id = collection.id
    AND mod.estado = 'aceptado' AND mod.visibilidad = 'publico' AND mod.parent_id IS NULL
) AS summary;

REVOKE ALL ON public.public_mod_collections FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_mod_collections TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_mod_collection(
  p_id uuid, p_title text, p_description text, p_mod_ids uuid[], p_create boolean
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  saved_id uuid;
  valid_mods integer;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para publicar una colección' USING ERRCODE = '42501';
  END IF;

  IF p_id IS NULL OR p_create IS NULL OR btrim(coalesce(p_title, '')) = ''
     OR char_length(btrim(p_title)) > 120 OR char_length(coalesce(p_description, '')) > 3000 THEN
    RAISE EXCEPTION 'El título o la descripción de la colección no son válidos' USING ERRCODE = '22023';
  END IF;

  IF coalesce(cardinality(p_mod_ids), 0) NOT BETWEEN 1 AND 100
     OR (SELECT count(DISTINCT mod_id) FROM unnest(p_mod_ids) AS requested(mod_id)) <> cardinality(p_mod_ids) THEN
    RAISE EXCEPTION 'Selecciona entre 1 y 100 mods diferentes' USING ERRCODE = '22023';
  END IF;

  -- Lock the collection first so concurrent edits and retries are atomic.
  IF p_create THEN
    INSERT INTO public.mod_collections AS collection (id, owner_id, title, description)
    VALUES (p_id, caller_id, btrim(p_title), btrim(coalesce(p_description, '')))
    ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title,
      description = EXCLUDED.description, updated_at = now()
    WHERE collection.owner_id = caller_id
    RETURNING id INTO saved_id;
  ELSE
    UPDATE public.mod_collections SET title = btrim(p_title),
      description = btrim(coalesce(p_description, '')), updated_at = now()
    WHERE id = p_id AND owner_id = caller_id
    RETURNING id INTO saved_id;
  END IF;

  IF saved_id IS NULL THEN
    RAISE EXCEPTION 'No puedes modificar esta colección' USING ERRCODE = '42501';
  END IF;

  -- Revalidate the selection on every save. The locks prevent a publication
  -- from changing visibility or being deleted during the transaction.
  SELECT count(*) INTO valid_mods FROM (
    SELECT id FROM public.content
    WHERE id = ANY(p_mod_ids) AND estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL
    ORDER BY id FOR SHARE
  ) AS available;

  IF valid_mods <> cardinality(p_mod_ids) THEN
    RAISE EXCEPTION 'Alguno de los mods seleccionados ya no está disponible públicamente' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.mod_collection_items WHERE collection_id = saved_id;
  INSERT INTO public.mod_collection_items (collection_id, mod_id, position)
  SELECT saved_id, mod_id, position::integer
  FROM unnest(p_mod_ids) WITH ORDINALITY AS requested(mod_id, position);

  RETURN saved_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_mod_collection(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.mod_collections WHERE id = p_id AND owner_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No puedes eliminar esta colección' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_mod_collection(uuid, text, text, uuid[], boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_mod_collection(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_mod_collection(uuid, text, text, uuid[], boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_mod_collection(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
