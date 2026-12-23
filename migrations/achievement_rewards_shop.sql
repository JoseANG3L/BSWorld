BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.profile_frames (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  price integer NOT NULL CHECK (price > 0),
  effect text NOT NULL CHECK (effect IN ('pulse', 'orbit', 'flame', 'frost', 'galaxy', 'solar', 'lightning', 'prism')),
  color_primary text NOT NULL CHECK (color_primary ~ '^#[0-9a-fA-F]{6}$'),
  color_secondary text NOT NULL CHECK (color_secondary ~ '^#[0-9a-fA-F]{6}$'),
  color_accent text NOT NULL CHECK (color_accent ~ '^#[0-9a-fA-F]{6}$'),
  sort_order integer NOT NULL
);

INSERT INTO public.profile_frames (id, title, description, price, effect, color_primary, color_secondary, color_accent, sort_order) VALUES
  ('violet-pulse', 'Pulso violeta', 'Resplandor violeta que pulsa suavemente.', 50, 'pulse', '#7c3aed', '#c084fc', '#ede9fe', 10),
  ('neon-orbit', 'Órbita neón', 'Un anillo eléctrico con luces que orbitan.', 100, 'orbit', '#22d3ee', '#2563eb', '#a5f3fc', 20),
  ('rose-spark', 'Destello rosa', 'Chispas rosadas y un brillo cálido.', 150, 'orbit', '#ec4899', '#f472b6', '#fef08a', 30),
  ('arctic-frost', 'Hielo ártico', 'Cristales helados y reflejos azules.', 200, 'frost', '#38bdf8', '#bfdbfe', '#ffffff', 40),
  ('magma-flame', 'Llama de magma', 'Un halo ardiente en tonos de fuego.', 250, 'flame', '#dc2626', '#f97316', '#fde047', 50),
  ('ocean-tide', 'Marea oceánica', 'Corrientes turquesa que giran alrededor del avatar.', 300, 'pulse', '#0e7490', '#2dd4bf', '#bae6fd', 60),
  ('emerald-orbit', 'Órbita esmeralda', 'Luces verdes que recorren un anillo brillante.', 350, 'orbit', '#059669', '#4ade80', '#ecfccb', 70),
  ('solar-crown', 'Corona solar', 'Un anillo dorado con rayos en movimiento.', 400, 'solar', '#d97706', '#facc15', '#fff7cc', 80),
  ('cosmic-galaxy', 'Galaxia cósmica', 'Nebulosa violeta con estrellas en órbita.', 450, 'galaxy', '#4f46e5', '#d946ef', '#e0f2fe', 90),
  ('electric-storm', 'Tormenta eléctrica', 'Descargas de luz azul y morada.', 500, 'lightning', '#4f46e5', '#22d3ee', '#e9d5ff', 100),
  ('royal-aura', 'Aura real', 'Resplandor real de oro y púrpura.', 650, 'solar', '#9333ea', '#fbbf24', '#fef3c7', 110),
  ('legendary-prism', 'Prisma legendario', 'Un marco iridiscente con destellos en movimiento.', 800, 'prism', '#f43f5e', '#8b5cf6', '#22d3ee', 120)
ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, description=EXCLUDED.description,
  price=EXCLUDED.price, effect=EXCLUDED.effect, color_primary=EXCLUDED.color_primary,
  color_secondary=EXCLUDED.color_secondary, color_accent=EXCLUDED.color_accent, sort_order=EXCLUDED.sort_order;

CREATE TABLE IF NOT EXISTS public.achievement_point_claims (
  user_id uuid NOT NULL,
  achievement_id text NOT NULL,
  points integer NOT NULL CHECK (points > 0),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id),
  FOREIGN KEY (user_id, achievement_id) REFERENCES public.user_achievements (user_id, achievement_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.profile_frame_purchases (
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  frame_id text NOT NULL REFERENCES public.profile_frames(id),
  points_spent integer NOT NULL CHECK (points_spent > 0),
  purchased_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, frame_id)
);

CREATE TABLE IF NOT EXISTS public.profile_equipped_frames (
  user_id uuid PRIMARY KEY,
  frame_id text NOT NULL,
  FOREIGN KEY (user_id, frame_id) REFERENCES public.profile_frame_purchases (user_id, frame_id) ON DELETE CASCADE
);

ALTER TABLE public.profile_frames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievement_point_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_frame_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_equipped_frames ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profile_frames, public.achievement_point_claims, public.profile_frame_purchases,
  public.profile_equipped_frames FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.achievement_reward_points(p_tier smallint)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE p_tier WHEN 1 THEN 50 WHEN 2 THEN 100 WHEN 3 THEN 200 ELSE 0 END;
$$;

-- Balances are derived from immutable claims and purchases, preserving their original values.
CREATE OR REPLACE FUNCTION public.reward_points_balance(p_user_id uuid)
RETURNS bigint LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce((SELECT sum(points) FROM public.achievement_point_claims WHERE user_id=p_user_id),0)
    - coalesce((SELECT sum(points_spent) FROM public.profile_frame_purchases WHERE user_id=p_user_id),0);
$$;

CREATE OR REPLACE FUNCTION public.get_reward_balance()
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión para consultar tus puntos' USING ERRCODE='42501'; END IF;
  RETURN public.reward_points_balance(auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.claim_achievement_points(p_achievement_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  reward integer;
  awarded integer;
  claim_date timestamptz;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Inicia sesión para reclamar puntos' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(caller::text, 815739));
  SELECT public.achievement_reward_points(definition.tier) INTO reward
  FROM public.user_achievements award JOIN public.achievement_definitions definition ON definition.id=award.achievement_id
  WHERE award.user_id=caller AND award.achievement_id=p_achievement_id;
  IF NOT FOUND OR reward<=0 THEN RAISE EXCEPTION 'Este logro aún no está desbloqueado' USING ERRCODE='42501'; END IF;
  INSERT INTO public.achievement_point_claims (user_id,achievement_id,points) VALUES (caller,p_achievement_id,reward)
  ON CONFLICT (user_id,achievement_id) DO NOTHING RETURNING points,claimed_at INTO awarded,claim_date;
  IF awarded IS NULL THEN
    SELECT claimed_at INTO claim_date FROM public.achievement_point_claims WHERE user_id=caller AND achievement_id=p_achievement_id;
  END IF;
  RETURN jsonb_build_object('balance',public.reward_points_balance(caller),'points_awarded',coalesce(awarded,0),'claimed_at',claim_date);
END $$;

CREATE OR REPLACE FUNCTION public.get_reward_shop()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := auth.uid();
BEGIN
  IF caller IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id=caller) THEN
    RAISE EXCEPTION 'Inicia sesión para acceder a la tienda' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object('balance',public.reward_points_balance(caller),
    'equipped_frame_id',(SELECT frame_id FROM public.profile_equipped_frames WHERE user_id=caller),
    'frames',(SELECT coalesce(jsonb_agg(to_jsonb(frame) || jsonb_build_object('owned',purchase.frame_id IS NOT NULL)
      ORDER BY frame.sort_order), '[]'::jsonb)
      FROM public.profile_frames frame LEFT JOIN public.profile_frame_purchases purchase ON purchase.frame_id=frame.id AND purchase.user_id=caller));
END $$;

CREATE OR REPLACE FUNCTION public.redeem_profile_frame(p_frame_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := auth.uid(); frame_price integer;
BEGIN
  IF caller IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id=caller) THEN
    RAISE EXCEPTION 'Inicia sesión para canjear marcos' USING ERRCODE='42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(caller::text,815739));
  SELECT price INTO frame_price FROM public.profile_frames WHERE id=p_frame_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Este marco no está disponible' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profile_frame_purchases WHERE user_id=caller AND frame_id=p_frame_id) THEN
    IF public.reward_points_balance(caller)<frame_price THEN RAISE EXCEPTION 'No tienes suficientes puntos' USING ERRCODE='P0001'; END IF;
    INSERT INTO public.profile_frame_purchases (user_id,frame_id,points_spent) VALUES (caller,p_frame_id,frame_price);
  END IF;
  RETURN public.get_reward_shop();
END $$;

CREATE OR REPLACE FUNCTION public.equip_profile_frame(p_frame_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := auth.uid();
BEGIN
  IF caller IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id=caller) THEN
    RAISE EXCEPTION 'Inicia sesión para equipar marcos' USING ERRCODE='42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(caller::text,815739));
  IF p_frame_id IS NULL THEN
    DELETE FROM public.profile_equipped_frames WHERE user_id=caller;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM public.profile_frame_purchases WHERE user_id=caller AND frame_id=p_frame_id) THEN
      RAISE EXCEPTION 'Debes canjear este marco antes de equiparlo' USING ERRCODE='42501';
    END IF;
    INSERT INTO public.profile_equipped_frames (user_id,frame_id) VALUES (caller,p_frame_id)
    ON CONFLICT (user_id) DO UPDATE SET frame_id=EXCLUDED.frame_id;
  END IF;
  RETURN public.get_reward_shop();
END $$;

-- Public profiles expose the equipped cosmetic only, never the user's wallet or purchase ledger.
CREATE OR REPLACE FUNCTION public.get_profile_by_username(p_username text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id',u.id,'username',u.username,'avatar',u.avatar,'banner',u.banner,'verificado',u.verificado,'role',u.role,
    'createdat',u.createdat,'descripcion',u.descripcion,'youtube',u.youtube,'twitter',u.twitter,'instagram',u.instagram,
    'linkedin',u.linkedin,'github',u.github,'discord',u.discord,'website',u.website,
    'frame',(SELECT to_jsonb(frame) FROM public.profile_equipped_frames equipped JOIN public.profile_frames frame ON frame.id=equipped.frame_id WHERE equipped.user_id=u.id)
  ) FROM public.profile_username_history h JOIN public.users u ON u.id=h.user_id
  WHERE h.username_key=lower(btrim(p_username));
$$;

CREATE OR REPLACE FUNCTION public.get_profile_achievements(p_profile_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE metrics jsonb; metric_names text[];
BEGIN
  IF p_profile_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.users WHERE id=p_profile_id) THEN RETURN '[]'::jsonb; END IF;
  SELECT array_agg(DISTINCT metric) INTO metric_names FROM public.achievement_definitions;
  metrics := public.profile_achievement_metrics(p_profile_id,metric_names);
  IF EXISTS (SELECT 1 FROM public.achievement_definitions a WHERE (metrics->>a.metric)::numeric>=a.target
    AND NOT EXISTS (SELECT 1 FROM public.user_achievements u WHERE u.user_id=p_profile_id AND u.achievement_id=a.id)) THEN
    PERFORM public.award_profile_achievements(p_profile_id,metric_names);
  END IF;
  RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',a.id,'metric',a.metric,'title',a.title,'description',a.description,'target',a.target,'tier',a.tier,
    'progress',CASE WHEN u.earned_at IS NOT NULL THEN a.target ELSE least(a.target,greatest(0,(metrics->>a.metric)::numeric)) END,
    'earned_at',u.earned_at,'newly_unlocked',false,'reward_points',public.achievement_reward_points(a.tier),
    'claimed_at',claim.claimed_at
  ) ORDER BY a.sort_order),'[]'::jsonb)
  FROM public.achievement_definitions a LEFT JOIN public.user_achievements u ON u.achievement_id=a.id AND u.user_id=p_profile_id
  LEFT JOIN public.achievement_point_claims claim ON claim.achievement_id=a.id AND claim.user_id=p_profile_id AND p_profile_id=(SELECT auth.uid()));
END $$;

REVOKE ALL ON FUNCTION public.achievement_reward_points(smallint), public.reward_points_balance(uuid),
  public.get_reward_balance(), public.claim_achievement_points(text), public.get_reward_shop(), public.redeem_profile_frame(text),
  public.equip_profile_frame(text), public.get_profile_by_username(text), public.get_profile_achievements(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_reward_balance(), public.claim_achievement_points(text), public.get_reward_shop(),
  public.redeem_profile_frame(text), public.equip_profile_frame(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_by_username(text), public.get_profile_achievements(uuid) TO anon,authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
