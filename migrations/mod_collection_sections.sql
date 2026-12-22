BEGIN;

-- Save a single section while retaining the existing ownership and mod validation rules.
CREATE OR REPLACE FUNCTION public.update_mod_collection_section(
  p_id uuid, p_expected_updated_at timestamptz,
  p_title text DEFAULT NULL, p_description text DEFAULT NULL, p_mod_ids uuid[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  collection public.mod_collections%ROWTYPE;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE = '42501';
  END IF;

  IF num_nonnulls(p_title, p_description, p_mod_ids) <> 1 THEN
    RAISE EXCEPTION 'Selecciona un apartado de la colección para modificar' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO collection FROM public.mod_collections
  WHERE id = p_id AND owner_id = caller_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No puedes modificar esta colección' USING ERRCODE = '42501';
  END IF;

  IF collection.updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RAISE EXCEPTION 'La colección se modificó desde otra sesión' USING ERRCODE = '40001';
  END IF;

  IF p_mod_ids IS NOT NULL THEN
    -- Reuse the existing transactional validation and ordering for an explicit selection edit.
    PERFORM public.save_mod_collection(p_id, collection.title, collection.description, p_mod_ids, false);
    UPDATE public.mod_collections
    SET updated_at = greatest(clock_timestamp(), collection.updated_at + interval '1 microsecond')
    WHERE id = p_id RETURNING * INTO collection;
  ELSE
    IF p_title IS NOT NULL AND char_length(btrim(p_title)) NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'El nombre de la colección no es válido' USING ERRCODE = '22023';
    END IF;
    IF p_description IS NOT NULL AND char_length(btrim(p_description)) > 3000 THEN
      RAISE EXCEPTION 'La descripción de la colección no es válida' USING ERRCODE = '22023';
    END IF;

    UPDATE public.mod_collections
    SET title = coalesce(btrim(p_title), title),
        description = coalesce(btrim(p_description), description),
        updated_at = greatest(clock_timestamp(), collection.updated_at + interval '1 microsecond')
    WHERE id = p_id RETURNING * INTO collection;
  END IF;

  RETURN jsonb_build_object(
    'title', collection.title,
    'description', collection.description,
    'created_at', collection.created_at,
    'updated_at', collection.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_mod_collection_section(uuid, timestamptz, text, text, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_mod_collection_section(uuid, timestamptz, text, text, uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
