BEGIN;

-- Append a public mod without replacing the collection's existing selection.
-- Serialize with collection edits and make repeated requests idempotent.
CREATE OR REPLACE FUNCTION public.add_mod_to_collection(p_collection_id uuid, p_mod_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  item_count integer;
  next_position integer;
  item record;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.mod_collections
  WHERE id = p_collection_id AND owner_id = caller_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No puedes modificar esta colección' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.content
  WHERE id = p_mod_id AND estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El mod ya no está disponible públicamente' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.mod_collection_items WHERE collection_id = p_collection_id AND mod_id = p_mod_id) THEN
    RETURN false;
  END IF;

  SELECT count(*), coalesce(max(position), 0) + 1 INTO item_count, next_position
  FROM public.mod_collection_items WHERE collection_id = p_collection_id;
  IF item_count >= 100 THEN
    RAISE EXCEPTION 'Esta colección ya contiene 100 mods' USING ERRCODE = '22023';
  END IF;

  -- A removed mod may leave a gap. Compact only when the last position is
  -- exhausted, preserving the existing order and any temporarily hidden mods.
  IF next_position > 100 THEN
    next_position := 1;
    FOR item IN SELECT mod_id, position FROM public.mod_collection_items
      WHERE collection_id = p_collection_id ORDER BY position
    LOOP
      IF item.position <> next_position THEN
        UPDATE public.mod_collection_items SET position = next_position
        WHERE collection_id = p_collection_id AND mod_id = item.mod_id;
      END IF;
      next_position := next_position + 1;
    END LOOP;
  END IF;

  INSERT INTO public.mod_collection_items (collection_id, mod_id, position)
  VALUES (p_collection_id, p_mod_id, next_position);
  UPDATE public.mod_collections SET updated_at = now() WHERE id = p_collection_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.add_mod_to_collection(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_mod_to_collection(uuid, uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
