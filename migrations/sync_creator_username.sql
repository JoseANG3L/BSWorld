BEGIN;
SET LOCAL lock_timeout = '5s';

-- Los créditos vinculados tienen prioridad sobre los nombres de creadores externos.
CREATE OR REPLACE FUNCTION public.creator_credit_key(credit jsonb)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN linked_id IS NOT NULL THEN 'uid:' || lower(linked_id)
    WHEN creator_name <> '' THEN 'name:' || lower(creator_name)
  END
  FROM (
    SELECT coalesce(nullif(btrim(credit->>'uid'), ''), nullif(btrim(credit->>'id'), '')) AS linked_id,
      btrim(coalesce(CASE WHEN jsonb_typeof(credit) = 'string' THEN credit #>> '{}'
                         ELSE coalesce(credit->>'nombre', credit->>'username') END, '')) AS creator_name
  ) AS identity;
$$;

CREATE OR REPLACE FUNCTION public.content_creator_keys(credits jsonb)
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(array_agg(DISTINCT key) FILTER (WHERE key IS NOT NULL), ARRAY[]::text[])
  FROM (
    SELECT public.creator_credit_key(creator) AS key
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(credits) = 'array' THEN credits
      WHEN credits IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(credits) END) AS entry(creator)
  ) AS identities;
$$;

-- La consulta del perfil utiliza el identificador, aunque algún crédito antiguo
-- todavía conserve un nombre desactualizado. Los creadores externos se buscan por nombre.
CREATE INDEX IF NOT EXISTS content_public_creator_keys_idx
  ON public.content USING gin (public.content_creator_keys(creadores))
  WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_normalized_username_unique_idx
  ON public.users (lower(btrim(username)));

CREATE OR REPLACE FUNCTION public.get_content_by_creator(p_creator_name text)
RETURNS SETOF public.content LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH account AS (
    SELECT CASE WHEN count(*) = 1 THEN min(id::text) END AS uid
    FROM public.users WHERE lower(btrim(username)) = lower(btrim(p_creator_name))
  )
  SELECT c.* FROM public.content c CROSS JOIN account
  WHERE c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL
    AND btrim(coalesce(p_creator_name, '')) <> ''
    AND public.content_creator_keys(c.creadores) && array_remove(ARRAY[
      'uid:' || account.uid, 'name:' || lower(btrim(p_creator_name))
    ], NULL);
$$;

-- Conserva el orden, los coautores y propiedades de cada crédito existente.
CREATE OR REPLACE FUNCTION public.rename_creator_credits(
  credits jsonb, p_user_id uuid, p_old_name text, p_new_name text, p_include_legacy boolean
)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  WITH entries AS (
    SELECT creator, position,
      public.creator_credit_key(creator) = 'uid:' || p_user_id::text
      OR (p_include_legacy AND public.creator_credit_key(creator) = 'name:' || lower(btrim(p_old_name))) AS matched
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(credits) = 'array' THEN credits
      WHEN credits IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(credits) END)
      WITH ORDINALITY AS entry(creator, position)
  )
  SELECT CASE WHEN bool_or(matched) THEN jsonb_agg(
    CASE WHEN matched THEN
      (CASE WHEN jsonb_typeof(creator) = 'object' THEN creator ELSE '{}'::jsonb END)
      || jsonb_build_object('uid', p_user_id, 'nombre', p_new_name)
      || CASE WHEN creator ? 'username' AND jsonb_typeof(creator) = 'object'
        THEN jsonb_build_object('username', p_new_name) ELSE '{}'::jsonb END
    ELSE creator END ORDER BY position)
  ELSE credits END
  FROM entries;
$$;

CREATE OR REPLACE FUNCTION public.sync_creator_username()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  include_legacy boolean;
  matching_keys text[];
BEGIN
  IF OLD.username IS NOT DISTINCT FROM NEW.username THEN RETURN NEW; END IF;

  -- Los créditos sin ID solo se vinculan por texto en publicaciones del propio usuario.
  include_legacy := NOT EXISTS (
    SELECT 1 FROM public.users u WHERE u.id <> NEW.id
      AND lower(btrim(u.username)) = lower(btrim(OLD.username))
  );
  matching_keys := array_remove(ARRAY[
    'uid:' || NEW.id::text,
    CASE WHEN include_legacy THEN 'name:' || lower(btrim(OLD.username)) END
  ], NULL);

  UPDATE public.content c
  SET creadores = public.rename_creator_credits(c.creadores, NEW.id, OLD.username, NEW.username, include_legacy AND c.aporte = NEW.id),
      actualizado = now()
  WHERE public.content_creator_keys(c.creadores) && matching_keys
    AND c.creadores IS DISTINCT FROM public.rename_creator_credits(c.creadores, NEW.id, OLD.username, NEW.username, include_legacy AND c.aporte = NEW.id);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_creator_username ON public.users;
CREATE TRIGGER trg_sync_creator_username
  AFTER UPDATE OF username ON public.users
  FOR EACH ROW WHEN (OLD.username IS DISTINCT FROM NEW.username)
  EXECUTE FUNCTION public.sync_creator_username();

REVOKE ALL ON FUNCTION public.creator_credit_key(jsonb), public.content_creator_keys(jsonb),
  public.get_content_by_creator(text), public.rename_creator_credits(jsonb, uuid, text, text, boolean),
  public.sync_creator_username() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creator_credit_key(jsonb), public.content_creator_keys(jsonb),
  public.get_content_by_creator(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
