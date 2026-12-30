BEGIN;

-- Requiere server_likes.sql. Los votos anteriores no tienen fecha conocida.
ALTER TABLE public.server_likes ADD COLUMN IF NOT EXISTS liked_at timestamptz;
ALTER TABLE public.server_likes ALTER COLUMN liked_at SET DEFAULT now();

-- Solo se publican los favoritos del perfil solicitado. La tabla permanece privada.
CREATE OR REPLACE FUNCTION public.get_user_liked_servers(p_user_id uuid)
RETURNS TABLE (server_id text, liked_on date, likes_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT vote.server_id, (vote.liked_at AT TIME ZONE 'UTC')::date,
         (SELECT count(*) FROM public.server_likes other WHERE other.server_id = vote.server_id)
  FROM public.server_likes vote
  WHERE vote.user_id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.get_user_liked_server_count(p_user_id uuid)
RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*) FROM public.server_likes WHERE user_id = p_user_id;
$$;

REVOKE ALL ON FUNCTION public.get_user_liked_servers(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_user_liked_server_count(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_liked_servers(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_liked_server_count(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
