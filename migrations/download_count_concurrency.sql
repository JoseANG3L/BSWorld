BEGIN;

-- Bloquear la fila antes de leer sus enlaces para que un incremento no
-- sobrescriba una edición o una descarga concurrente.
CREATE OR REPLACE FUNCTION public.register_download_count(p_content_id text, p_url text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cur jsonb;
BEGIN
  SELECT to_jsonb(descargas) INTO cur
  FROM public.content
  WHERE id::text = p_content_id
  FOR UPDATE;

  IF jsonb_typeof(cur) IS DISTINCT FROM 'array' THEN RETURN; END IF;

  UPDATE public.content
  SET descargas = COALESCE((
    SELECT jsonb_agg(
      CASE WHEN entry->>'url' = p_url
           THEN entry || jsonb_build_object('count',
             CASE WHEN entry->>'count' ~ '^[0-9]+$' THEN (entry->>'count')::numeric ELSE 0 END + 1)
           ELSE entry END
      ORDER BY position)
    FROM jsonb_array_elements(cur) WITH ORDINALITY AS d(entry, position)
  ), '[]'::jsonb)
  WHERE id::text = p_content_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_download_count(text, text) TO anon, authenticated;

COMMIT;
