BEGIN;

-- Contador independiente para que una visita no modifique el contenido ni updated_at.
CREATE TABLE IF NOT EXISTS public.forum_topic_views (
  topic_id uuid PRIMARY KEY REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  vistas bigint NOT NULL CHECK (vistas > 0)
);

ALTER TABLE public.forum_topic_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.forum_topic_views FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.forum_topic_views TO anon, authenticated;

DROP POLICY IF EXISTS forum_topic_views_read ON public.forum_topic_views;
CREATE POLICY forum_topic_views_read ON public.forum_topic_views
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.forum_posts p
    WHERE p.id = topic_id AND p.parent_id IS NULL
  ));

CREATE OR REPLACE FUNCTION public.register_forum_topic_view(p_topic_id uuid)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  total bigint;
BEGIN
  INSERT INTO public.forum_topic_views AS counter (topic_id, vistas)
    SELECT p.id, 1 FROM public.forum_posts p
    WHERE p.id = p_topic_id AND p.parent_id IS NULL
  ON CONFLICT (topic_id) DO UPDATE SET vistas = counter.vistas + 1
  RETURNING counter.vistas INTO total;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este tema no está disponible' USING ERRCODE = '22023';
  END IF;
  RETURN total;
END;
$$;

REVOKE ALL ON FUNCTION public.register_forum_topic_view(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_forum_topic_view(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
