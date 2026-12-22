BEGIN;
SET LOCAL lock_timeout = '5s';

-- Existing awards were already visible. New awards remain unannounced until the owner visits.
ALTER TABLE public.user_achievements ADD COLUMN IF NOT EXISTS notified_at timestamptz DEFAULT now();
ALTER TABLE public.user_achievements ALTER COLUMN notified_at DROP DEFAULT;

-- Both the profile and the activity triggers use the same progress calculations.
CREATE OR REPLACE FUNCTION public.profile_achievement_metrics(p_profile_id uuid, p_metrics text[])
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
  mod_count bigint := 0;
  collection_count bigint := 0;
  mod_views numeric := 0;
  collection_views numeric := 0;
  download_count numeric := 0;
  mod_likes bigint := 0;
  collection_likes bigint := 0;
  follower_count bigint := 0;
  following_count bigint := 0;
  commented_mod_count bigint := 0;
  collected_mod_count bigint := 0;
BEGIN
  IF p_metrics && ARRAY['mods', 'views', 'downloads'] THEN
    SELECT count(*), coalesce(sum(greatest(c.vistas, 0)), 0),
      coalesce(sum(CASE WHEN 'downloads' = ANY(p_metrics) THEN public.catalog_download_count(c.descargas) END), 0)
    INTO mod_count, mod_views, download_count
    FROM public.content c WHERE c.aporte = p_profile_id AND c.estado = 'aceptado'
      AND c.visibilidad = 'publico' AND c.parent_id IS NULL;
  END IF;
  IF p_metrics && ARRAY['collections', 'views'] THEN
    SELECT count(*), coalesce(sum(greatest(c.vistas, 0)), 0)
    INTO collection_count, collection_views FROM public.mod_collections c WHERE c.owner_id = p_profile_id;
  END IF;
  IF 'likes' = ANY(p_metrics) THEN
    SELECT count(*) INTO mod_likes FROM public.likes l JOIN public.content c ON c.id = l.content_id
    WHERE c.aporte = p_profile_id AND c.estado = 'aceptado' AND c.visibilidad = 'publico'
      AND c.parent_id IS NULL AND l.user_id <> p_profile_id;
    SELECT count(*) INTO collection_likes
    FROM public.mod_collection_likes l JOIN public.mod_collections c ON c.id = l.collection_id
    WHERE c.owner_id = p_profile_id AND l.user_id <> p_profile_id;
  END IF;
  IF 'followers' = ANY(p_metrics) THEN
    SELECT count(*) INTO follower_count FROM public.follows
    WHERE following_id = p_profile_id AND follower_id <> p_profile_id;
  END IF;
  IF 'following' = ANY(p_metrics) THEN
    SELECT count(DISTINCT following_id) INTO following_count FROM public.follows
    WHERE follower_id = p_profile_id AND following_id <> p_profile_id;
  END IF;
  IF 'comments' = ANY(p_metrics) THEN
    SELECT count(DISTINCT c.id) INTO commented_mod_count
    FROM public.comments reply JOIN public.content c ON c.id = reply.content_id
    WHERE reply.user_id = p_profile_id AND c.aporte IS DISTINCT FROM p_profile_id
      AND c.estado = 'aceptado' AND c.visibilidad = 'publico' AND c.parent_id IS NULL;
  END IF;
  IF 'collection_mods' = ANY(p_metrics) THEN
    SELECT count(DISTINCT c.id) INTO collected_mod_count FROM public.mod_collections collection
    JOIN public.mod_collection_items item ON item.collection_id = collection.id
    JOIN public.content c ON c.id = item.mod_id
    WHERE collection.owner_id = p_profile_id AND c.estado = 'aceptado'
      AND c.visibilidad = 'publico' AND c.parent_id IS NULL;
  END IF;

  RETURN jsonb_build_object('account', 1, 'mods', mod_count, 'collections', collection_count,
    'downloads', download_count, 'views', mod_views + collection_views, 'likes', mod_likes + collection_likes,
    'followers', follower_count, 'following', following_count, 'comments', commented_mod_count,
    'collection_mods', collected_mod_count);
END $$;

CREATE OR REPLACE FUNCTION public.store_eligible_achievements(p_profile_id uuid, p_progress jsonb, p_metrics text[])
RETURNS void LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.user_achievements (user_id, achievement_id)
  SELECT p_profile_id, a.id FROM public.achievement_definitions a
  WHERE a.metric = ANY(p_metrics) AND (p_progress->>a.metric)::numeric >= a.target
    AND NOT EXISTS (SELECT 1 FROM public.user_achievements u WHERE u.user_id = p_profile_id AND u.achievement_id = a.id)
  ON CONFLICT (user_id, achievement_id) DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION public.award_profile_achievements(p_profile_id uuid, p_metrics text[])
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE pending text[];
BEGIN
  IF p_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_profile_id) THEN RETURN; END IF;

  -- Avoid recalculating high-volume activity once every tier of the affected metric is earned.
  IF NOT EXISTS (SELECT 1 FROM public.achievement_definitions a WHERE a.metric = ANY(p_metrics)
    AND NOT EXISTS (SELECT 1 FROM public.user_achievements u WHERE u.user_id = p_profile_id AND u.achievement_id = a.id)) THEN
    RETURN;
  END IF;

  -- Serialize evaluations for the same profile, including activity on different mods.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_profile_id::text, 583019));
  SELECT array_agg(DISTINCT a.metric) INTO pending FROM public.achievement_definitions a
  WHERE a.metric = ANY(p_metrics) AND NOT EXISTS (SELECT 1 FROM public.user_achievements u
    WHERE u.user_id = p_profile_id AND u.achievement_id = a.id);
  IF pending IS NOT NULL THEN
    PERFORM public.store_eligible_achievements(p_profile_id, public.profile_achievement_metrics(p_profile_id, pending), pending);
  END IF;
END $$;

-- Automatically award new accounts and public mod milestones on actual database changes.
CREATE OR REPLACE FUNCTION public.award_account_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.award_profile_achievements(NEW.id, ARRAY['account']);
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.award_content_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  became_public boolean := TG_OP = 'INSERT';
  owner_metrics text[] := ARRAY[]::text[];
  affected record;
BEGIN
  IF NEW.estado IS DISTINCT FROM 'aceptado' OR NEW.visibilidad IS DISTINCT FROM 'publico' OR NEW.parent_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    became_public := OLD.estado IS DISTINCT FROM 'aceptado' OR OLD.visibilidad IS DISTINCT FROM 'publico'
      OR OLD.parent_id IS NOT NULL OR OLD.aporte IS DISTINCT FROM NEW.aporte;
  END IF;
  IF became_public THEN
    owner_metrics := ARRAY['mods', 'downloads', 'views', 'likes'];
  ELSE
    IF coalesce(NEW.vistas, 0) > coalesce(OLD.vistas, 0) THEN owner_metrics := array_append(owner_metrics, 'views'); END IF;
    IF NEW.descargas IS DISTINCT FROM OLD.descargas AND public.catalog_download_count(NEW.descargas) > public.catalog_download_count(OLD.descargas) THEN
      owner_metrics := array_append(owner_metrics, 'downloads');
    END IF;
  END IF;

  IF became_public AND TG_OP = 'UPDATE' THEN
    -- Previously hidden mods may already belong to collections or have comments.
    FOR affected IN
      SELECT user_id, array_agg(DISTINCT metric) AS metrics FROM (
        SELECT NEW.aporte AS user_id, unnest(owner_metrics) AS metric
        UNION ALL
        SELECT reply.user_id, 'comments' FROM public.comments reply WHERE reply.content_id = NEW.id
        UNION ALL
        SELECT collection.owner_id, 'collection_mods' FROM public.mod_collection_items item
          JOIN public.mod_collections collection ON collection.id = item.collection_id WHERE item.mod_id = NEW.id
      ) activity WHERE user_id IS NOT NULL GROUP BY user_id ORDER BY user_id
    LOOP
      PERFORM public.award_profile_achievements(affected.user_id, affected.metrics);
    END LOOP;
  ELSIF cardinality(owner_metrics) > 0 THEN
    PERFORM public.award_profile_achievements(NEW.aporte, owner_metrics);
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.award_collection_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.award_profile_achievements(NEW.owner_id, ARRAY['collections', 'views']);
  ELSIF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    PERFORM public.award_profile_achievements(NEW.owner_id, ARRAY['collections', 'views', 'likes', 'collection_mods']);
  ELSIF NEW.vistas > OLD.vistas THEN
    PERFORM public.award_profile_achievements(NEW.owner_id, ARRAY['views']);
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.award_collection_item_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner uuid;
BEGIN
  FOR owner IN SELECT DISTINCT c.owner_id FROM achievement_items i
    JOIN public.mod_collections c ON c.id = i.collection_id ORDER BY c.owner_id
  LOOP
    PERFORM public.award_profile_achievements(owner, ARRAY['collection_mods']);
  END LOOP;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.award_social_achievements()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE target uuid; affected record;
BEGIN
  IF TG_TABLE_NAME = 'likes' THEN
    SELECT c.aporte INTO target FROM public.content c WHERE c.id = NEW.content_id AND c.estado = 'aceptado'
      AND c.visibilidad = 'publico' AND c.parent_id IS NULL AND c.aporte <> NEW.user_id;
    PERFORM public.award_profile_achievements(target, ARRAY['likes']);
  ELSIF TG_TABLE_NAME = 'mod_collection_likes' THEN
    SELECT owner_id INTO target FROM public.mod_collections WHERE id = NEW.collection_id AND owner_id <> NEW.user_id;
    PERFORM public.award_profile_achievements(target, ARRAY['likes']);
  ELSIF TG_TABLE_NAME = 'comments' THEN
    IF EXISTS (SELECT 1 FROM public.content c WHERE c.id = NEW.content_id AND c.estado = 'aceptado'
      AND c.visibilidad = 'publico' AND c.parent_id IS NULL AND c.aporte IS DISTINCT FROM NEW.user_id) THEN
      PERFORM public.award_profile_achievements(NEW.user_id, ARRAY['comments']);
    END IF;
  ELSIF NEW.follower_id <> NEW.following_id THEN
    FOR affected IN SELECT * FROM (VALUES (NEW.follower_id, 'following'), (NEW.following_id, 'followers')) AS activity(user_id, metric)
      ORDER BY user_id
    LOOP
      PERFORM public.award_profile_achievements(affected.user_id, ARRAY[affected.metric]);
    END LOOP;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS zz_award_account_achievements ON public.users;
CREATE TRIGGER zz_award_account_achievements AFTER INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.award_account_achievements();
DROP TRIGGER IF EXISTS zz_award_content_achievements ON public.content;
CREATE TRIGGER zz_award_content_achievements AFTER INSERT OR UPDATE OF estado, visibilidad, parent_id, aporte, vistas, descargas ON public.content
  FOR EACH ROW EXECUTE FUNCTION public.award_content_achievements();
DROP TRIGGER IF EXISTS zz_award_collection_achievements ON public.mod_collections;
CREATE TRIGGER zz_award_collection_achievements AFTER INSERT OR UPDATE OF owner_id, vistas ON public.mod_collections
  FOR EACH ROW EXECUTE FUNCTION public.award_collection_achievements();
DROP TRIGGER IF EXISTS zz_award_collection_items_insert ON public.mod_collection_items;
CREATE TRIGGER zz_award_collection_items_insert AFTER INSERT ON public.mod_collection_items
  REFERENCING NEW TABLE AS achievement_items FOR EACH STATEMENT EXECUTE FUNCTION public.award_collection_item_achievements();
DROP TRIGGER IF EXISTS zz_award_collection_items_update ON public.mod_collection_items;
CREATE TRIGGER zz_award_collection_items_update AFTER UPDATE ON public.mod_collection_items
  REFERENCING NEW TABLE AS achievement_items FOR EACH STATEMENT EXECUTE FUNCTION public.award_collection_item_achievements();
DROP TRIGGER IF EXISTS zz_award_mod_likes ON public.likes;
CREATE TRIGGER zz_award_mod_likes AFTER INSERT OR UPDATE OF user_id, content_id ON public.likes
  FOR EACH ROW EXECUTE FUNCTION public.award_social_achievements();
DROP TRIGGER IF EXISTS zz_award_collection_likes ON public.mod_collection_likes;
CREATE TRIGGER zz_award_collection_likes AFTER INSERT OR UPDATE OF user_id, collection_id ON public.mod_collection_likes
  FOR EACH ROW EXECUTE FUNCTION public.award_social_achievements();
DROP TRIGGER IF EXISTS zz_award_comments ON public.comments;
CREATE TRIGGER zz_award_comments AFTER INSERT OR UPDATE OF user_id, content_id ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.award_social_achievements();
DROP TRIGGER IF EXISTS zz_award_follows ON public.follows;
CREATE TRIGGER zz_award_follows AFTER INSERT OR UPDATE OF follower_id, following_id ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.award_social_achievements();

CREATE OR REPLACE FUNCTION public.get_profile_achievements(p_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  metrics jsonb;
  metric_names text[];
  new_achievements text[] := ARRAY[]::text[];
BEGIN
  IF p_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_profile_id) THEN RETURN '[]'::jsonb; END IF;

  SELECT array_agg(DISTINCT metric) INTO metric_names FROM public.achievement_definitions;
  metrics := public.profile_achievement_metrics(p_profile_id, metric_names);
  IF EXISTS (SELECT 1 FROM public.achievement_definitions a WHERE (metrics->>a.metric)::numeric >= a.target
    AND NOT EXISTS (SELECT 1 FROM public.user_achievements u WHERE u.user_id = p_profile_id AND u.achievement_id = a.id)) THEN
    PERFORM public.award_profile_achievements(p_profile_id, metric_names);
  END IF;

  -- A public visitor can read awards but only their owner can consume the new-award notice.
  IF auth.uid() = p_profile_id THEN
    WITH notified AS (
      UPDATE public.user_achievements SET notified_at = now()
      WHERE user_id = p_profile_id AND notified_at IS NULL RETURNING achievement_id
    ) SELECT coalesce(array_agg(achievement_id), ARRAY[]::text[]) INTO new_achievements FROM notified;
  END IF;

  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'metric', a.metric, 'title', a.title, 'description', a.description,
    'target', a.target, 'tier', a.tier,
    'progress', CASE WHEN u.earned_at IS NOT NULL THEN a.target ELSE least(a.target, greatest(0, (metrics->>a.metric)::numeric)) END,
    'earned_at', u.earned_at, 'newly_unlocked', a.id = ANY(new_achievements)
  ) ORDER BY a.sort_order), '[]'::jsonb)
  FROM public.achievement_definitions a LEFT JOIN public.user_achievements u ON u.achievement_id = a.id AND u.user_id = p_profile_id);
END $$;

REVOKE ALL ON FUNCTION public.profile_achievement_metrics(uuid, text[]), public.store_eligible_achievements(uuid, jsonb, text[]),
  public.award_profile_achievements(uuid, text[]), public.award_account_achievements(), public.award_content_achievements(),
  public.award_collection_achievements(), public.award_collection_item_achievements(), public.award_social_achievements()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_profile_achievements(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_achievements(uuid) TO anon, authenticated;

-- Preserve eligible awards for existing accounts even before their next visit.
DO $$ DECLARE profile uuid; metrics text[]; BEGIN
  SELECT array_agg(DISTINCT metric) INTO metrics FROM public.achievement_definitions;
  FOR profile IN SELECT id FROM public.users ORDER BY id LOOP
    PERFORM public.award_profile_achievements(profile, metrics);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
