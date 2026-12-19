-- Los contadores internos deben actualizarse incluso cuando la interacción
-- procede de otro usuario. Las políticas RLS siguen controlando las filas
-- de likes, comments y follows que originan el disparador.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.handle_like_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE creator_id uuid;
BEGIN
  UPDATE public.content SET likes_count = coalesce(likes_count, 0) + 1
  WHERE id = NEW.content_id RETURNING aporte INTO creator_id;
  UPDATE public.users SET total_likes = coalesce(total_likes, 0) + 1 WHERE id = creator_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_like_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE creator_id uuid;
BEGIN
  UPDATE public.content SET likes_count = greatest(coalesce(likes_count, 0) - 1, 0)
  WHERE id = OLD.content_id RETURNING aporte INTO creator_id;
  UPDATE public.users SET total_likes = greatest(coalesce(total_likes, 0) - 1, 0) WHERE id = creator_id;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_comment_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.content SET comments_count = coalesce(comments_count, 0) + 1 WHERE id = NEW.content_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_comment_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.content SET comments_count = greatest(coalesce(comments_count, 0) - 1, 0) WHERE id = OLD.content_id;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_reply_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    UPDATE public.comments SET replies_count = coalesce(replies_count, 0) + 1 WHERE id = NEW.parent_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_reply_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.parent_id IS NOT NULL THEN
    UPDATE public.comments SET replies_count = greatest(coalesce(replies_count, 0) - 1, 0) WHERE id = OLD.parent_id;
  END IF;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_follow_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Bloquear los perfiles en el mismo orden evita bloqueos mutuos al seguirse.
  PERFORM 1 FROM public.users WHERE id IN (NEW.follower_id, NEW.following_id) ORDER BY id FOR UPDATE;
  UPDATE public.users SET
    followers_count = coalesce(followers_count, 0) + CASE WHEN id = NEW.following_id THEN 1 ELSE 0 END,
    following_count = coalesce(following_count, 0) + CASE WHEN id = NEW.follower_id THEN 1 ELSE 0 END
  WHERE id IN (NEW.follower_id, NEW.following_id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_follow_delete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.users WHERE id IN (OLD.follower_id, OLD.following_id) ORDER BY id FOR UPDATE;
  UPDATE public.users SET
    followers_count = greatest(coalesce(followers_count, 0) - CASE WHEN id = OLD.following_id THEN 1 ELSE 0 END, 0),
    following_count = greatest(coalesce(following_count, 0) - CASE WHEN id = OLD.follower_id THEN 1 ELSE 0 END, 0)
  WHERE id IN (OLD.follower_id, OLD.following_id);
  RETURN OLD;
END;
$$;

-- Solo los disparadores existentes pueden ejecutar las funciones internas.
REVOKE ALL ON FUNCTION public.handle_like_insert(), public.handle_like_delete(),
  public.handle_comment_insert(), public.handle_comment_delete(),
  public.handle_reply_insert(), public.handle_reply_delete(),
  public.handle_follow_insert(), public.handle_follow_delete() FROM PUBLIC, anon, authenticated;

-- Corregir los totales desfasados por los permisos anteriores sin alterar
-- los likes existentes. Las escrituras concurrentes esperan esta transacción.
LOCK TABLE public.likes, public.content IN SHARE ROW EXCLUSIVE MODE;
WITH actual_likes AS (
  SELECT c.aporte AS user_id, count(l.id) AS total
  FROM public.content c JOIN public.likes l ON l.content_id = c.id
  GROUP BY c.aporte
), corrected AS (
  SELECT u.id, coalesce(a.total, 0) AS total
  FROM public.users u LEFT JOIN actual_likes a ON a.user_id = u.id
)
UPDATE public.users u SET total_likes = corrected.total
FROM corrected WHERE u.id = corrected.id AND coalesce(u.total_likes, 0) <> corrected.total;

COMMIT;
