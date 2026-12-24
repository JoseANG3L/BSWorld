-- Aplicar después de achievement_rewards_shop.sql. Solo el servidor puede liquidar pagos.
BEGIN;

CREATE TABLE public.paypal_point_orders (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  environment text NOT NULL CHECK (environment IN ('sandbox', 'live')),
  order_id text NOT NULL UNIQUE,
  capture_id text UNIQUE,
  points integer NOT NULL CHECK (points BETWEEN 1 AND 1000000),
  amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 1 AND 100000000),
  refunded_cents integer NOT NULL DEFAULT 0 CHECK (refunded_cents BETWEEN 0 AND amount_cents),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  CHECK ((capture_id IS NULL) = (paid_at IS NULL))
);
CREATE INDEX paypal_point_orders_by_user ON public.paypal_point_orders(user_id, created_at DESC);

CREATE TABLE public.paypal_point_refunds (
  refund_id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES public.paypal_point_orders(order_id),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  recorded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.paypal_point_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paypal_point_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.paypal_point_orders, public.paypal_point_refunds FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.paypal_point_orders TO service_role;

-- El importe de cada fila es una instantánea del catálogo del servidor.
-- Los reembolsos parciales retiran puntos en proporción al total devuelto.
CREATE OR REPLACE FUNCTION public.reward_points_balance(p_user_id uuid)
RETURNS bigint LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT coalesce((SELECT sum(points) FROM public.achievement_point_claims WHERE user_id=p_user_id),0)
    + coalesce((SELECT sum(points::bigint * (amount_cents - refunded_cents) / amount_cents)
                FROM public.paypal_point_orders WHERE user_id=p_user_id AND environment='live' AND paid_at IS NOT NULL),0)
    - coalesce((SELECT sum(points_spent) FROM public.profile_frame_purchases WHERE user_id=p_user_id),0);
$$;

CREATE FUNCTION public.settle_paypal_points(
  p_environment text, p_order_id text, p_capture_id text, p_amount_cents integer,
  p_refund_id text DEFAULT NULL, p_refund_cents integer DEFAULT NULL, p_reversed boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  purchase public.paypal_point_orders%ROWTYPE;
  returned integer;
BEGIN
  SELECT * INTO STRICT purchase FROM public.paypal_point_orders
    WHERE order_id=p_order_id AND environment=p_environment FOR UPDATE;
  IF purchase.amount_cents IS DISTINCT FROM p_amount_cents OR nullif(p_capture_id, '') IS NULL OR
    (purchase.capture_id IS NOT NULL AND purchase.capture_id <> p_capture_id) THEN
    RAISE EXCEPTION 'La captura no coincide con el pedido';
  END IF;
  -- Misma exclusión por usuario que las compras de marcos y los logros.
  PERFORM pg_advisory_xact_lock(hashtextextended(purchase.user_id::text,815739));
  IF p_refund_id IS NOT NULL THEN
    INSERT INTO public.paypal_point_refunds (refund_id,order_id,amount_cents)
      VALUES (p_refund_id,p_order_id,p_refund_cents) ON CONFLICT (refund_id) DO NOTHING;
  END IF;
  SELECT coalesce(sum(amount_cents),0) INTO returned FROM public.paypal_point_refunds WHERE order_id=p_order_id;
  IF p_reversed THEN returned := purchase.amount_cents; END IF;
  UPDATE public.paypal_point_orders
    SET capture_id=p_capture_id, paid_at=coalesce(paid_at, now()),
        refunded_cents=greatest(refunded_cents,returned)
    WHERE id=purchase.id;
END $$;

REVOKE ALL ON FUNCTION public.settle_paypal_points(text,text,text,integer,text,integer,boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_paypal_points(text,text,text,integer,text,integer,boolean) TO service_role;

CREATE FUNCTION public.my_paypal_point_orders(p_environment text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'test_balance', coalesce(sum(points::bigint * (amount_cents - refunded_cents) / amount_cents)
      FILTER (WHERE environment='sandbox' AND paid_at IS NOT NULL),0),
    'orders', (SELECT coalesce(jsonb_agg(recent ORDER BY recent.created_at DESC),'[]'::jsonb)
      FROM (SELECT order_id, points, amount_cents, refunded_cents, created_at, paid_at
            FROM public.paypal_point_orders
            WHERE user_id=(SELECT auth.uid()) AND environment=p_environment
            ORDER BY created_at DESC LIMIT 10) recent)
  ) FROM public.paypal_point_orders WHERE user_id=(SELECT auth.uid()) AND environment=p_environment;
$$;
REVOKE ALL ON FUNCTION public.my_paypal_point_orders(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_paypal_point_orders(text) TO authenticated;
COMMIT;
