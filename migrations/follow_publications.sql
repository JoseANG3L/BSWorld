-- Notificar a seguidores cuando un contenido se publica por primera vez.
-- Aplicar después de content_security_rls.sql y social_security_rls.sql.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS follows_unique_pair
  ON public.follows (follower_id, following_id);
CREATE INDEX IF NOT EXISTS follows_by_following
  ON public.follows (following_id, follower_id);

-- El registro se conserva aunque se eliminen o lean las notificaciones.
CREATE TABLE IF NOT EXISTS public.followed_mod_publications (
  content_id uuid PRIMARY KEY REFERENCES public.content(id) ON DELETE CASCADE,
  published_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.followed_mod_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.followed_mod_publications FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_followers_on_mod_publication()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uploader_id public.users.id%TYPE;
  uploader_data jsonb;
BEGIN
  IF NEW.estado IS DISTINCT FROM 'aceptado'
     OR NEW.visibilidad IS DISTINCT FROM 'publico'
     OR NEW.parent_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Solo una publicación por ID, incluso tras ediciones, reintentos o cambios
  -- de visibilidad. La inserción y las notificaciones comparten transacción.
  INSERT INTO public.followed_mod_publications (content_id)
  VALUES (NEW.id)
  ON CONFLICT (content_id) DO NOTHING;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  uploader_data := to_jsonb(NEW.aporte);
  SELECT users.id INTO uploader_id
  FROM public.users AS users
  WHERE users.id::text = CASE
    WHEN jsonb_typeof(uploader_data) = 'object' THEN COALESCE(uploader_data->>'uid', uploader_data->>'id')
    ELSE uploader_data #>> '{}'
  END;

  IF uploader_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Reutiliza el estado conocido de publicación. El actor y la visibilidad
  -- identifican el aviso de seguidores frente a los avisos del propietario.
  INSERT INTO public.notifications (
    userid, modid, modtitle, modimage, modtype, type, estado,
    actorid, visibilidad, creado, leida
  )
  SELECT
    follows.follower_id, NEW.id, NEW.titulo, NEW.imagen, NEW.tipo,
    'status', 'aceptado', uploader_id, 'publico', now(), false
  FROM public.follows AS follows
  WHERE follows.following_id = uploader_id
    AND follows.follower_id <> uploader_id;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_followers_on_mod_publication() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_notify_followers_on_mod_publication ON public.content;
CREATE TRIGGER trg_notify_followers_on_mod_publication
  AFTER INSERT OR UPDATE OF estado, visibilidad, parent_id ON public.content
  FOR EACH ROW EXECUTE FUNCTION public.notify_followers_on_mod_publication();

-- Los mods que ya están publicados no provocan avisos retroactivos.
INSERT INTO public.followed_mod_publications (content_id)
SELECT id FROM public.content
WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL
ON CONFLICT (content_id) DO NOTHING;

-- La campana y la bandeja ya se suscriben a esta tabla mediante Realtime.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime' AND NOT puballtables)
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END;
$$;

COMMIT;
