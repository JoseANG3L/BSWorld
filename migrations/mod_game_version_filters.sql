BEGIN;

-- Extract only game compatibility declared in download labels. Edition years
-- and standalone mod version names do not identify a BombSquad release.
CREATE OR REPLACE FUNCTION public.mod_game_versions(downloads jsonb)
RETURNS text[]
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog
AS $$
  WITH labels AS (
    SELECT coalesce(nullif(btrim(d->>'label'), ''), nullif(btrim(d->>'nombre'), ''), '') AS label
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(downloads) = 'array' THEN downloads ELSE '[]'::jsonb END) d
  ), matches AS (
    SELECT regexp_match(label, '^API\s*(\d+)\s*\(\s*(\d+\.\d+(?:\.\d+)?(?:(?:a|b|rc)\d+)?)\s*(\+?)\s*\)', 'i') AS api,
           regexp_match(label, '^BombSquad\s+v?(\d+\.\d+(?:\.\d+)?(?:(?:a|b|rc)\d+)?\+?)(?:\s*[-–]\s*v?(\d+\.\d+(?:\.\d+)?(?:(?:a|b|rc)\d+)?\+?))?', 'i') AS game,
           regexp_match(label, '^(?:Android|Windows|Linux|Mac(?:OS)?)\s*\(\s*(\d+\.\d+(?:\.\d+)?(?:(?:a|b|rc)\d+)?\+?)\s*\)', 'i') AS platform
    FROM labels
  ), versions AS (
    SELECT CASE
      WHEN api IS NOT NULL THEN 'API ' || api[1] || ' (' || api[2] || api[3] || ')'
      WHEN game IS NOT NULL THEN game[1] || coalesce(' - ' || game[2], '')
      WHEN platform IS NOT NULL THEN platform[1]
    END AS version
    FROM matches
  )
  SELECT coalesce(array_agg(DISTINCT version) FILTER (WHERE version IS NOT NULL), ARRAY['Sin versión indicada']::text[])
  FROM versions;
$$;

REVOKE ALL ON FUNCTION public.mod_game_versions(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mod_game_versions(jsonb) TO anon, authenticated;

CREATE INDEX IF NOT EXISTS content_public_game_versions_idx
ON public.content USING gin (public.mod_game_versions(descargas))
WHERE estado = 'aceptado' AND visibilidad = 'publico' AND parent_id IS NULL;

CREATE OR REPLACE VIEW public.public_mod_version_catalog
WITH (security_invoker = true) AS
SELECT c.*, public.mod_game_versions(c.descargas) AS game_versions
FROM public.public_mod_catalog c;

CREATE OR REPLACE VIEW public.public_mod_version_options
WITH (security_invoker = true) AS
SELECT DISTINCT v.version
FROM public.public_mod_version_catalog c
CROSS JOIN LATERAL unnest(c.game_versions) v(version);

REVOKE ALL ON public.public_mod_version_catalog, public.public_mod_version_options FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_mod_version_catalog, public.public_mod_version_options TO anon, authenticated;

COMMIT;
