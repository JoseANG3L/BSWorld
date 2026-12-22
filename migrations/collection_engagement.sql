BEGIN;

ALTER TABLE public.mod_collections
  ADD COLUMN IF NOT EXISTS vistas bigint NOT NULL DEFAULT 0 CHECK (vistas >= 0),
  ADD COLUMN IF NOT EXISTS likes_count bigint NOT NULL DEFAULT 0 CHECK (likes_count >= 0);

CREATE TABLE IF NOT EXISTS public.mod_collection_likes (
  collection_id uuid NOT NULL REFERENCES public.mod_collections(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, user_id)
);
CREATE INDEX IF NOT EXISTS mod_collection_likes_user_idx ON public.mod_collection_likes(user_id, collection_id);

ALTER TABLE public.mod_collection_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mod_collection_likes FROM PUBLIC, anon, authenticated;
-- Anonymous queries of the public collection view return no individual likes.
GRANT SELECT ON public.mod_collection_likes TO anon, authenticated;
DROP POLICY IF EXISTS mod_collection_likes_own_read ON public.mod_collection_likes;
CREATE POLICY mod_collection_likes_own_read ON public.mod_collection_likes
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.sync_mod_collection_like_count()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.mod_collections SET likes_count = likes_count + 1 WHERE id = NEW.collection_id;
    RETURN NEW;
  END IF;
  UPDATE public.mod_collections SET likes_count = greatest(likes_count - 1, 0) WHERE id = OLD.collection_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS mod_collection_like_count_trigger ON public.mod_collection_likes;
CREATE TRIGGER mod_collection_like_count_trigger AFTER INSERT OR DELETE ON public.mod_collection_likes
  FOR EACH ROW EXECUTE FUNCTION public.sync_mod_collection_like_count();

CREATE OR REPLACE FUNCTION public.set_mod_collection_like(p_collection_id uuid, p_liked boolean)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  total bigint;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para dar Me gusta' USING ERRCODE = '42501';
  END IF;
  IF p_liked IS NULL THEN
    RAISE EXCEPTION 'Estado de Me gusta no válido' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.users WHERE id = caller_id FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tu perfil todavía no está disponible' USING ERRCODE = '42501';
  END IF;
  -- Serialize changes for this collection and keep retries idempotent.
  PERFORM 1 FROM public.mod_collections WHERE id = p_collection_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta colección ya no está disponible' USING ERRCODE = '22023';
  END IF;
  IF p_liked THEN
    INSERT INTO public.mod_collection_likes(collection_id, user_id) VALUES (p_collection_id, caller_id)
      ON CONFLICT (collection_id, user_id) DO NOTHING;
  ELSE
    DELETE FROM public.mod_collection_likes WHERE collection_id = p_collection_id AND user_id = caller_id;
  END IF;
  SELECT likes_count INTO total FROM public.mod_collections WHERE id = p_collection_id;
  RETURN jsonb_build_object('likes_count', total, 'liked_by_me', p_liked, 'viewer_id', caller_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.register_mod_collection_view(p_collection_id uuid)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  total bigint;
BEGIN
  UPDATE public.mod_collections SET vistas = vistas + 1 WHERE id = p_collection_id RETURNING vistas INTO total;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta colección ya no está disponible' USING ERRCODE = '22023';
  END IF;
  RETURN total;
END;
$$;

-- Keep the existing column order and expose viewer-specific like state in one request.
CREATE OR REPLACE VIEW public.public_mod_collections
WITH (security_invoker = true) AS
SELECT collection.id, collection.owner_id, collection.title, collection.description,
       collection.created_at, collection.updated_at, author.username AS owner_name,
       author.avatar AS owner_avatar, summary.mod_count, summary.preview_images,
       collection.vistas, collection.likes_count,
       EXISTS(SELECT 1 FROM public.mod_collection_likes AS reaction
              WHERE reaction.collection_id = collection.id AND reaction.user_id = (SELECT auth.uid())) AS liked_by_me,
       (SELECT auth.uid()) AS viewer_id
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

REVOKE ALL ON FUNCTION public.sync_mod_collection_like_count() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_mod_collection_like(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_mod_collection_view(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_mod_collection_like(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_mod_collection_view(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
