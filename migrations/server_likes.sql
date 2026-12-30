BEGIN;

-- La lista de BombSquad identifica las partidas por dirección y puerto.
CREATE TABLE IF NOT EXISTS public.server_likes (
  server_id text NOT NULL CHECK (
    length(server_id) <= 261 AND
    server_id ~ '^([a-zA-Z0-9_.-]+|\[[0-9a-fA-F:.]+\]):[1-9][0-9]{0,4}$' AND
    split_part(server_id, ':', -1)::integer BETWEEN 1 AND 65535
  ),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  PRIMARY KEY (server_id, user_id)
);
CREATE INDEX IF NOT EXISTS server_likes_user_idx ON public.server_likes(user_id);
ALTER TABLE public.server_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.server_likes FROM PUBLIC, anon, authenticated;

-- Solo se devuelve el total y el estado de la sesión que hace la consulta.
CREATE OR REPLACE FUNCTION public.get_server_likes(p_server_ids text[])
RETURNS TABLE (server_id text, likes_count bigint, liked_by_me boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF cardinality(p_server_ids) > 100 THEN
    RAISE EXCEPTION 'Máximo 100 servidores por consulta' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
    SELECT ids.id, count(l.user_id), coalesce(bool_or(l.user_id = (SELECT auth.uid())), false)
    FROM (SELECT DISTINCT unnest(p_server_ids) AS id) ids
    LEFT JOIN public.server_likes l ON l.server_id = ids.id
    WHERE length(ids.id) BETWEEN 3 AND 261
    GROUP BY ids.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_server_like(p_server_id text, p_liked boolean)
RETURNS TABLE (server_id text, likes_count bigint, liked_by_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Inicia sesión para dar Me gusta' USING ERRCODE = '42501';
  END IF;
  IF p_server_id IS NULL OR p_liked IS NULL THEN
    RAISE EXCEPTION 'Falta el servidor o el estado de Me gusta' USING ERRCODE = '22023';
  END IF;
  IF p_liked THEN
    INSERT INTO public.server_likes(server_id, user_id) VALUES (p_server_id, caller_id)
      ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.server_likes l WHERE l.server_id = p_server_id AND l.user_id = caller_id;
  END IF;
  RETURN QUERY SELECT * FROM public.get_server_likes(ARRAY[p_server_id]);
END;
$$;

REVOKE ALL ON FUNCTION public.get_server_likes(text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_server_like(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_server_likes(text[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_server_like(text, boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
