BEGIN;
SET LOCAL lock_timeout = '5s';

-- Cada nombre actual o anterior pertenece a una única cuenta mientras exista.
CREATE TABLE IF NOT EXISTS public.profile_username_history (
  username_key text PRIMARY KEY CHECK (username_key <> '' AND username_key = lower(btrim(username_key))),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS profile_username_history_user_idx ON public.profile_username_history(user_id);

ALTER TABLE public.profile_username_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_username_history FROM PUBLIC, anon, authenticated;

LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.profile_username_history (username_key, user_id)
SELECT lower(btrim(username)), id FROM public.users WHERE btrim(coalesce(username, '')) <> ''
ON CONFLICT (username_key) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.users u
    LEFT JOIN public.profile_username_history h ON h.username_key = lower(btrim(u.username))
    WHERE btrim(coalesce(u.username, '')) <> '' AND h.user_id IS DISTINCT FROM u.id
  ) THEN
    RAISE EXCEPTION 'Hay nombres de usuario que no pueden vincularse de forma inequívoca';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_profile_username()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  reserved_id uuid;
BEGIN
  IF btrim(coalesce(NEW.username, '')) = '' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.username IS NOT DISTINCT FROM NEW.username THEN RETURN NEW; END IF;
  END IF;

  -- La clave única serializa cambios y registros concurrentes. El nombre anterior
  -- sigue reservado, y su propietario puede recuperarlo en cualquier momento.
  INSERT INTO public.profile_username_history AS history (username_key, user_id)
  VALUES (lower(btrim(NEW.username)), NEW.id)
  ON CONFLICT (username_key) DO UPDATE SET user_id = EXCLUDED.user_id
  WHERE history.user_id = EXCLUDED.user_id
  RETURNING user_id INTO reserved_id;

  IF reserved_id IS NULL THEN
    RAISE EXCEPTION 'El nombre de usuario ya está en uso o pertenece a un perfil anterior'
      USING ERRCODE = '23505';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reserve_profile_username ON public.users;
CREATE TRIGGER trg_reserve_profile_username
  AFTER INSERT OR UPDATE OF username ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.reserve_profile_username();

-- La consulta solo devuelve los mismos campos públicos disponibles en la aplicación.
CREATE OR REPLACE FUNCTION public.get_profile_by_username(p_username text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', u.id, 'username', u.username, 'avatar', u.avatar, 'banner', u.banner,
    'verificado', u.verificado, 'role', u.role, 'createdat', u.createdat,
    'descripcion', u.descripcion, 'youtube', u.youtube, 'twitter', u.twitter,
    'instagram', u.instagram, 'linkedin', u.linkedin, 'github', u.github,
    'discord', u.discord, 'website', u.website
  )
  FROM public.profile_username_history h JOIN public.users u ON u.id = h.user_id
  WHERE h.username_key = lower(btrim(p_username));
$$;

CREATE OR REPLACE FUNCTION public.is_profile_username_available(p_username text, p_allow_own boolean DEFAULT true)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT btrim(coalesce(p_username, '')) <> '' AND NOT EXISTS (
    SELECT 1 FROM public.profile_username_history h
    WHERE h.username_key = lower(btrim(p_username))
      AND (NOT coalesce(p_allow_own, false) OR h.user_id IS DISTINCT FROM auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.reserve_profile_username(), public.get_profile_by_username(text),
  public.is_profile_username_available(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_by_username(text), public.is_profile_username_available(text, boolean) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
