import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { trialPacks } from '../../src/config/pointPacks.js';

export class CheckoutError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const unavailable = () => new CheckoutError(503, 'El pago con PayPal todavía no está disponible.');

// El orden corresponde a los precios de PAYPAL_LIVE_PRICES_MXN_CENTS.
const livePackPoints = [100, 500, 1000];

export function paymentConfig(env) {
  const mode = env.PAYPAL_MODE || 'sandbox';
  const live = mode === 'live';
  const origin = new URL(env.POINTS_SITE_URL || env.URL || 'http://localhost:8888').origin;
  const prices = live ? (env.PAYPAL_LIVE_PRICES_MXN_CENTS || '').split(',').map(Number) : [];
  const packages = live ? livePackPoints.map((points, index) => ({ points, cents: prices[index] })) : trialPacks;
  if (!['sandbox', 'live'].includes(mode) || (live && (
    env.CONTEXT !== 'production' || !origin.startsWith('https://') || prices.length !== packages.length ||
    prices.some(value => !Number.isSafeInteger(value) || value < 100 || value > 100000000)
  ))) throw unavailable();

  return {
    mode, origin, packages,
    api: live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com',
    checkout: live ? 'https://www.paypal.com' : 'https://www.sandbox.paypal.com',
    ready: Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET && env.PAYPAL_WEBHOOK_ID &&
      env.PAYPAL_MERCHANT_ID && env.SUPABASE_SERVICE_ROLE_KEY && (env.SUPABASE_URL || env.VITE_SUPABASE_URL)),
    merchantId: env.PAYPAL_MERCHANT_ID,
    webhookId: env.PAYPAL_WEBHOOK_ID,
  };
}

export function paymentDatabase(env) {
  return createClient(env.SUPABASE_URL || env.VITE_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export function paypalApi(config, env) {
  const auth = Buffer.from(env.PAYPAL_CLIENT_ID + ':' + env.PAYPAL_CLIENT_SECRET).toString('base64');
  let token;
  return async (path, body, requestId) => {
    if (!token) {
      const response = await fetch(config.api + '/v1/oauth2/token', {
        method: 'POST', headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=client_credentials', signal: AbortSignal.timeout(6000),
      });
      if (response.ok) token = (await response.json()).access_token;
      if (!token) throw unavailable();
    }
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    if (requestId) headers['PayPal-Request-Id'] = requestId;
    const response = await fetch(config.api + path, {
      headers, method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      const code = (await response.json().catch(() => null))?.details?.[0]?.issue;
      if (code === 'ORDER_ALREADY_CAPTURED') return null;
      throw new CheckoutError(502, 'PayPal no pudo confirmar la operación. Revisa el estado antes de volver a comprar.');
    }
    return response.json();
  };
}

export function moneyInCents(amount) {
  if (amount?.currency_code !== 'MXN' || !/^\d{1,7}(\.\d{1,2})?$/.test(amount.value)) {
    throw new CheckoutError(409, 'La moneda o el importe del pago no coinciden.');
  }
  const [integer, decimal = ''] = String(amount.value).split('.');
  return Number(integer) * 100 + Number(decimal.padEnd(2, '0'));
}

export async function beginCheckout(db, config, paypal, userId, points) {
  const pack = config.packages.find(item => item.points === points);
  if (!pack) throw new CheckoutError(400, 'El paquete solicitado no existe.');
  const { count, error: countError } = await db.from('paypal_point_orders')
    .select('id', { count: 'exact', head: true }).eq('user_id', userId)
    .gte('created_at', new Date(Date.now() - 3600000).toISOString());
  if (countError) throw unavailable();
  if (count >= 20) throw new CheckoutError(429, 'Has iniciado muchas compras. Espera antes de volver a intentarlo.');
  const id = randomUUID();
  const back = config.origin + '/tienda/puntos';
  const order = await paypal('/v2/checkout/orders', {
    intent: 'CAPTURE',
    purchase_units: [{
      custom_id: id, description: pack.points + ' puntos de BSWorld',
      amount: { currency_code: 'MXN', value: (pack.cents / 100).toFixed(2) },
      payee: { merchant_id: config.merchantId },
    }],
    payment_source: { paypal: { experience_context: {
      shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW',
      return_url: back + '?paypal=volver', cancel_url: back + '?paypal=cancelado',
    } } },
  }, id);
  const link = order?.links?.find(({ rel }) => rel === 'payer-action' || rel === 'approve');
  if (!order?.id || !link || new URL(link.href).origin !== config.checkout) throw unavailable();
  const { error } = await db.from('paypal_point_orders').insert({
    id, user_id: userId, order_id: order.id, points: pack.points, amount_cents: pack.cents, environment: config.mode,
  });
  if (error) throw unavailable();
  return { url: link.href };
}

function checkOrder(order, record, config) {
  const unit = order.purchase_units?.[0];
  if (order.id !== record.order_id || order.intent !== 'CAPTURE' || order.purchase_units?.length !== 1 ||
      unit.custom_id !== record.id || unit.payee?.merchant_id !== config.merchantId ||
      moneyInCents(unit.amount) !== record.amount_cents) {
    throw new CheckoutError(409, 'Los datos de PayPal no coinciden con el pedido.');
  }
  return unit;
}

const validId = value => typeof value === 'string' && /^[A-Z0-9]{8,40}$/.test(value);

export async function settleOrder(db, config, paypal, orderId, userId, event) {
  if (!validId(orderId)) throw new CheckoutError(400, 'Pedido no válido.');
  let query = db.from('paypal_point_orders').select('id,order_id,capture_id,amount_cents,points,paid_at,refunded_cents')
    .eq('environment', config.mode).eq('order_id', orderId);
  if (userId) query = query.eq('user_id', userId);
  const { data: record, error } = await query.maybeSingle();
  if (error) throw unavailable();
  if (!record) {
    if (event) return { status: 'ignored' };
    throw new CheckoutError(404, 'Este pedido no pertenece a tu cuenta.');
  }
  if (record.paid_at && !event) {
    return { status: record.refunded_cents ? 'refunded' : 'paid', points: record.points };
  }
  const orderPath = '/v2/checkout/orders/' + orderId;
  let order = await paypal(orderPath);
  checkOrder(order, record, config);
  if (order.status === 'APPROVED') {
    // El retorno del navegador y el webhook comparten la misma clave de captura.
    await paypal(orderPath + '/capture', {}, record.id + '-c');
    order = await paypal(orderPath);
  }
  const unit = checkOrder(order, record, config);
  if (order.status === 'VOIDED') return { status: 'canceled' };
  const captures = unit.payments?.captures ?? [];
  if (order.status !== 'COMPLETED' || captures.length === 0 || captures[0].status === 'PENDING') {
    return { status: 'pending' };
  }
  const capture = captures[0];
  if (captures.length !== 1 || !validId(capture.id) || moneyInCents(capture.amount) !== record.amount_cents ||
      (record.capture_id && record.capture_id !== capture.id)) {
    throw new CheckoutError(409, 'No se pudo validar la captura del pago.');
  }
  const isRefund = event?.event_type === 'PAYMENT.CAPTURE.REFUNDED';
  const reversed = event?.event_type === 'PAYMENT.CAPTURE.REVERSED' || capture.status === 'REFUNDED';
  if (event?.event_type.startsWith('PAYMENT.CAPTURE.') && captureIdFor(event) !== capture.id) {
    throw new CheckoutError(409, 'El evento corresponde a otra captura.');
  }
  if (!isRefund && !reversed && capture.status !== 'COMPLETED') return { status: 'pending' };
  if (isRefund && event.resource.status !== 'COMPLETED') throw new CheckoutError(503, 'Reembolso pendiente.');
  const { error: settlementError } = await db.rpc('settle_paypal_points', {
    p_environment: config.mode, p_order_id: orderId, p_capture_id: capture.id, p_amount_cents: record.amount_cents,
    p_refund_id: isRefund ? event.resource.id : null,
    p_refund_cents: isRefund ? moneyInCents(event.resource.amount) : null, p_reversed: reversed,
  });
  if (settlementError) throw unavailable();
  return { status: reversed || isRefund ? 'refunded' : 'paid', points: record.points };
}

function captureIdFor({ event_type, resource }) {
  if (event_type !== 'PAYMENT.CAPTURE.REFUNDED') return resource.id;
  return resource.links?.find(link => link.rel === 'up')?.href?.match(/\/v2\/payments\/captures\/([A-Z0-9]+)$/)?.[1];
}

export async function processWebhook(db, config, paypal, headers, event) {
  const verification = {
    webhook_id: config.webhookId, webhook_event: event,
    auth_algo: headers.get('paypal-auth-algo'), cert_url: headers.get('paypal-cert-url'),
    transmission_id: headers.get('paypal-transmission-id'), transmission_sig: headers.get('paypal-transmission-sig'),
    transmission_time: headers.get('paypal-transmission-time'),
  };
  if (Object.values(verification).some(value => !value)) throw new CheckoutError(400, 'Falta la firma de PayPal.');
  const verified = await paypal('/v1/notifications/verify-webhook-signature', verification);
  if (verified.verification_status !== 'SUCCESS') throw new CheckoutError(400, 'Firma de PayPal no válida.');

  const { event_type: type, resource } = event;
  if (type === 'CHECKOUT.ORDER.APPROVED') return settleOrder(db, config, paypal, resource.id, null, event);
  if (!['PAYMENT.CAPTURE.COMPLETED', 'PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.CAPTURE.REVERSED'].includes(type)) {
    return { status: 'ignored' };
  }
  const captureId = captureIdFor(event);
  if (!validId(captureId)) throw new CheckoutError(400, 'Captura no válida.');
  const { data, error } = await db.from('paypal_point_orders').select('order_id')
    .eq('environment', config.mode).eq('capture_id', captureId).maybeSingle();
  if (error) throw unavailable();
  if (data) return settleOrder(db, config, paypal, data.order_id, null, event);
  // Puede recibirse el aviso antes de que se confirme el pago en el navegador.
  const capture = await paypal('/v2/payments/captures/' + captureId);
  const orderId = capture.supplementary_data?.related_ids?.order_id;
  if (!orderId || capture.id !== captureId) throw unavailable();
  return settleOrder(db, config, paypal, orderId, null, event);
}
