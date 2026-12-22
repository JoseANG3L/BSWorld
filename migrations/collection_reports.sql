BEGIN;

-- Preserve the existing mod reports and moderation workflow.
ALTER TABLE public.content_reports
  ADD COLUMN IF NOT EXISTS target_type text NOT NULL DEFAULT 'mod',
  ADD COLUMN IF NOT EXISTS collection_id uuid REFERENCES public.mod_collections(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid = 'public.content_reports'::regclass
      AND conname = 'content_reports_target_type_check'
  ) THEN
    ALTER TABLE public.content_reports ADD CONSTRAINT content_reports_target_type_check
      CHECK ((target_type = 'mod' AND collection_id IS NULL)
        OR (target_type = 'collection' AND content_id IS NULL));
  END IF;
END;
$$;

-- Keep the target type and title if a collection is deleted.
CREATE UNIQUE INDEX IF NOT EXISTS content_reports_collection_pending_idx
  ON public.content_reports(collection_id, reporter_id) WHERE status = 'pendiente';
CREATE INDEX IF NOT EXISTS content_reports_collection_id_idx
  ON public.content_reports(collection_id) WHERE collection_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS content_reports_target_status_date_idx
  ON public.content_reports(target_type, status, created_at DESC, id);
CREATE INDEX IF NOT EXISTS content_reports_target_date_idx
  ON public.content_reports(target_type, created_at DESC, id);

CREATE OR REPLACE FUNCTION public.submit_collection_report(
  p_collection_id uuid, p_reason text, p_details text DEFAULT ''
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_id uuid := auth.uid();
  collection_title text;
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
  SELECT title INTO collection_title FROM public.mod_collections WHERE id = p_collection_id FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta colección ya no está disponible' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.content_reports(target_type, collection_id, content_title, reporter_id, reason, details)
  VALUES ('collection', p_collection_id, collection_title, caller_id, p_reason, report_details)
  ON CONFLICT (collection_id, reporter_id) WHERE status = 'pendiente' DO NOTHING;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_collection_report(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_collection_report(uuid, text, text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
