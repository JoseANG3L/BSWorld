BEGIN;

CREATE TABLE IF NOT EXISTS public.content_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid REFERENCES public.content(id) ON DELETE SET NULL,
  content_title text NOT NULL,
  reporter_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (reason IN ('broken_link', 'suspicious_file', 'inappropriate', 'copyright', 'incorrect_info', 'other')),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 1500),
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'resuelto', 'descartado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz
);

-- One outstanding report per account and mod; retries cannot create duplicates.
CREATE UNIQUE INDEX IF NOT EXISTS content_reports_pending_unique_idx
  ON public.content_reports(content_id, reporter_id) WHERE status = 'pendiente';
CREATE INDEX IF NOT EXISTS content_reports_status_date_idx
  ON public.content_reports(status, created_at DESC, id);
CREATE INDEX IF NOT EXISTS content_reports_date_idx
  ON public.content_reports(created_at DESC, id);

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.content_reports TO authenticated;

DROP POLICY IF EXISTS content_reports_admin_read ON public.content_reports;
CREATE POLICY content_reports_admin_read ON public.content_reports
  FOR SELECT TO authenticated USING (public.is_admin());

-- The reporter and mod title are determined by the database, never by the client.
CREATE OR REPLACE FUNCTION public.submit_content_report(
  p_content_id uuid, p_reason text, p_details text DEFAULT ''
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  mod_title text;
  report_details text := btrim(coalesce(p_details, ''));
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para enviar un reporte' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR p_reason NOT IN ('broken_link', 'suspicious_file', 'inappropriate', 'copyright', 'incorrect_info', 'other')
     OR char_length(report_details) > 1500 OR (p_reason = 'other' AND report_details = '') THEN
    RAISE EXCEPTION 'Selecciona un motivo válido y completa los detalles del reporte' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.users WHERE id = caller_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tu perfil todavía no está disponible' USING ERRCODE = '42501';
  END IF;
  SELECT coalesce(nullif(btrim(titulo), ''), 'Mod') INTO mod_title
  FROM public.content WHERE id = p_content_id AND estado = 'aceptado'
    AND visibilidad = 'publico' AND parent_id IS NULL FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta publicación ya no está disponible públicamente' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.content_reports(content_id, content_title, reporter_id, reason, details)
  VALUES (p_content_id, mod_title, caller_id, p_reason, report_details)
  ON CONFLICT (content_id, reporter_id) WHERE status = 'pendiente' DO NOTHING;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_content_report(p_report_id uuid, p_status text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  current_status text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo los administradores pueden revisar reportes' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('resuelto', 'descartado') THEN
    RAISE EXCEPTION 'Estado del reporte no válido' USING ERRCODE = '22023';
  END IF;
  SELECT status INTO current_status FROM public.content_reports
    WHERE id = p_report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se encontró el reporte' USING ERRCODE = '22023';
  END IF;
  IF current_status = p_status THEN RETURN true; END IF;
  IF current_status <> 'pendiente' THEN
    RAISE EXCEPTION 'Este reporte ya fue revisado por otro administrador' USING ERRCODE = '40001';
  END IF;
  UPDATE public.content_reports SET status = p_status, reviewed_by = auth.uid(), reviewed_at = clock_timestamp()
    WHERE id = p_report_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_content_report(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.review_content_report(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_content_report(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_content_report(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
