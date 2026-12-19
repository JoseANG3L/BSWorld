-- Optimiza las consultas públicas y los contadores utilizados por BSWorld.
-- Aplicar después de public_catalog_performance.sql.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE INDEX IF NOT EXISTS content_public_recent_idx
  ON public.content (creado DESC NULLS LAST, id)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE INDEX IF NOT EXISTS content_public_type_recent_idx
  ON public.content (tipo, creado DESC NULLS LAST, id)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE INDEX IF NOT EXISTS content_public_likes_idx
  ON public.content (likes_count DESC NULLS LAST, id)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE INDEX IF NOT EXISTS content_owner_recent_idx
  ON public.content (aporte, creado DESC NULLS LAST, id);
CREATE INDEX IF NOT EXISTS content_public_creators_idx
  ON public.content USING gin (creadores jsonb_path_ops)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE INDEX IF NOT EXISTS content_public_title_search_idx
  ON public.content USING gin (titulo extensions.gin_trgm_ops)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE INDEX IF NOT EXISTS users_username_search_idx
  ON public.users USING gin (username extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS users_description_search_idx
  ON public.users USING gin (descripcion extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS users_recent_idx
  ON public.users (createdat DESC NULLS LAST, id);

CREATE INDEX IF NOT EXISTS comments_content_root_recent_idx
  ON public.comments (content_id, created_at DESC, id)
  WHERE parent_id IS NULL;
CREATE INDEX IF NOT EXISTS comments_parent_recent_idx
  ON public.comments (parent_id, created_at, id);
CREATE INDEX IF NOT EXISTS forum_posts_roots_recent_idx
  ON public.forum_posts (created_at DESC, id) WHERE parent_id IS NULL;
CREATE INDEX IF NOT EXISTS follows_followed_recent_idx
  ON public.follows (following_id, created_at DESC, follower_id);
CREATE INDEX IF NOT EXISTS follows_follower_recent_idx
  ON public.follows (follower_id, created_at DESC, following_id);

-- Las funciones dependen únicamente de sus argumentos y permiten indexar
-- las mismas expresiones que utiliza la vista del catálogo.
CREATE OR REPLACE FUNCTION public.catalog_search_text(title text, description text, tags jsonb, creators jsonb)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT concat_ws(' ', title, description,
    (SELECT string_agg(tag, ' ' ORDER BY position)
     FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(tags) = 'array' THEN tags
          ELSE jsonb_build_array(tags) END) WITH ORDINALITY AS t(tag, position)),
    (SELECT string_agg(CASE WHEN jsonb_typeof(creator) = 'string' THEN creator #>> '{}'
                            ELSE coalesce(creator->>'nombre', creator->>'username') END, ' ' ORDER BY position)
     FROM jsonb_array_elements(CASE WHEN jsonb_typeof(creators) = 'array' THEN creators
          ELSE jsonb_build_array(creators) END) WITH ORDINALITY AS c(creator, position)));
$$;

CREATE OR REPLACE FUNCTION public.catalog_download_count(downloads jsonb)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(sum((entry->>'count')::numeric), 0)
  FROM jsonb_array_elements(CASE WHEN jsonb_typeof(downloads) = 'array' THEN downloads
       ELSE '[]'::jsonb END) AS d(entry)
  WHERE entry->>'count' ~ '^[0-9]+$';
$$;

CREATE INDEX IF NOT EXISTS content_public_search_idx
  ON public.content USING gin (public.catalog_search_text(titulo, descripcion, tags, creadores) extensions.gin_trgm_ops)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE INDEX IF NOT EXISTS content_public_downloads_idx
  ON public.content (public.catalog_download_count(descargas) DESC NULLS LAST, id)
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;

CREATE OR REPLACE VIEW public.public_mod_catalog WITH (security_invoker = true) AS
SELECT c.id, c.titulo, c.imagen, c.descargas, c.creadores, c.tags, c.aporte,
       c.vistas, c.likes_count, c.tipo, c.creado, c.estado, c.visibilidad, c.parent_id,
       public.catalog_search_text(c.titulo, c.descripcion, c.tags, c.creadores) AS search_text,
       public.catalog_download_count(c.descargas) AS download_count
FROM public.content c
WHERE c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL;

REVOKE ALL ON FUNCTION public.catalog_search_text(text, text, jsonb, jsonb), public.catalog_download_count(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.catalog_search_text(text, text, jsonb, jsonb), public.catalog_download_count(jsonb) TO anon, authenticated;

-- PostgreSQL puede utilizar el índice UUID al comprobar el propietario.
ALTER POLICY content_read_owner ON public.content USING (aporte = (SELECT auth.uid()));
ALTER POLICY content_admin_all ON public.content USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

CREATE OR REPLACE FUNCTION public.register_view(p_content_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE content_uuid uuid;
BEGIN
  BEGIN content_uuid := p_content_id::uuid;
  EXCEPTION WHEN invalid_text_representation THEN RETURN;
  END;
  UPDATE public.content AS c
  SET vistas = coalesce(c.vistas, 0) + 1
  WHERE c.id = content_uuid AND (
    (c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL)
    OR c.aporte = (SELECT auth.uid()) OR (SELECT public.is_admin())
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.register_download_count(p_content_id text, p_url text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  content_uuid uuid;
  current_downloads jsonb;
BEGIN
  BEGIN content_uuid := p_content_id::uuid;
  EXCEPTION WHEN invalid_text_representation THEN RETURN;
  END;

  -- El bloqueo de la fila garantiza que cada descarga utilice el último
  -- contador confirmado, también cuando otra sesión está editando el mod.
  SELECT c.descargas INTO current_downloads
  FROM public.content AS c
  WHERE c.id = content_uuid AND (
    (c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL)
    OR c.aporte = (SELECT auth.uid()) OR (SELECT public.is_admin())
  ) FOR UPDATE;

  IF jsonb_typeof(current_downloads) IS DISTINCT FROM 'array' THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(current_downloads) AS d(entry) WHERE entry->>'url' = p_url) THEN RETURN; END IF;

  UPDATE public.content
  SET descargas = (
    SELECT jsonb_agg(CASE WHEN entry->>'url' = p_url THEN entry || jsonb_build_object('count',
      CASE WHEN entry->>'count' ~ '^[0-9]+$' THEN (entry->>'count')::numeric ELSE 0 END + 1)
      ELSE entry END ORDER BY position)
    FROM jsonb_array_elements(current_downloads) WITH ORDINALITY AS d(entry, position)
  )
  WHERE id = content_uuid;
END;
$$;

REVOKE ALL ON FUNCTION public.register_view(text), public.register_download_count(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_view(text), public.register_download_count(text, text) TO anon, authenticated;

COMMIT;
