import assert from 'node:assert/strict';
import { test } from 'node:test';
import handlePayment from '../netlify/functions/paypal-points.mjs';
import { beginCheckout, moneyInCents, paymentConfig, processWebhook, settleOrder } from '../netlify/lib/paypal.mjs';

const config = paymentConfig({ PAYPAL_MERCHANT_ID: 'MERCHANT123', PAYPAL_WEBHOOK_ID: 'WH123' });
const sandboxPacks = [
  { cents: 2000, points: 200, bonusPercent: 0, bonusPoints: 0 },
  { cents: 5000, points: 550, bonusPercent: 10, bonusPoints: 50 },
  { cents: 10000, points: 1200, bonusPercent: 20, bonusPoints: 200 },
  { cents: 15000, points: 1950, bonusPercent: 30, bonusPoints: 450 },
  { cents: 20000, points: 2800, bonusPercent: 40, bonusPoints: 800 },
  { cents: 50000, points: 8000, bonusPercent: 60, bonusPoints: 3000 },
  { cents: 100000, points: 18000, bonusPercent: 80, bonusPoints: 8000 },
];

test('la función expone solo el catálogo y exige una sesión para crear pedidos', async t => {
  const env = {
    PAYPAL_MODE: 'sandbox', PAYPAL_MERCHANT_ID: 'MERCHANT123', PAYPAL_WEBHOOK_ID: 'WH123',
    PAYPAL_CLIENT_ID: 'client', PAYPAL_CLIENT_SECRET: 'test_secret', SUPABASE_URL: 'https://example.org',
    SUPABASE_SERVICE_ROLE_KEY: 'test_role',
  };
  for (const [key, value] of Object.entries(env)) {
    const original = process.env[key];
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
    process.env[key] = value;
  }
  const endpoint = 'https://example.org/.netlify/functions/paypal-points';
  const catalog = await handlePayment(new Request(endpoint));
  assert.deepEqual(await catalog.json(), { packages: sandboxPacks, ready: true, mode: 'sandbox' });
  const result = await handlePayment(new Request(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create', points: 200, mode: 'sandbox', cents: 2000 }),
  }));
  assert.equal(result.status, 401);
});
const amount = { currency_code: 'MXN', value: '20.00' };
const orderId = 'ORDERBSWORLD12345';
const captureId = 'CAPTUREBSWORLD123';
// Pedido anterior al cambio de catálogo. Conserva sus 100 puntos por 20 MXN.
const record = {
  id: '12f39f87-f228-451a-8661-a4decd0934b0', order_id: orderId, environment: 'sandbox',
  amount_cents: 2000, points: 100, user_id: 'buyer',
};

function order() {
  return {
    id: orderId, status: 'COMPLETED', intent: 'CAPTURE',
    purchase_units: [{
      custom_id: record.id, payee: { merchant_id: config.merchantId }, amount,
      payments: { captures: [{ id: captureId, amount, status: 'COMPLETED' }] },
    }],
  };
}

function database() {
  const purchases = [{ ...record, capture_id: captureId }];
  const settlements = [];
  return {
    purchases, settlements,
    from(name) {
      assert.equal(name, 'paypal_point_orders');
      let filtered = purchases;
      return {
        select() { return this; },
        eq(field, value) { filtered = filtered.filter(row => row[field] === value); return this; },
        async gte() { return { count: filtered.length }; },
        async insert(row) { purchases.push(row); return {}; },
        async maybeSingle() { return { data: filtered[0] ?? null }; },
      };
    },
    async rpc(name, params) {
      assert.equal(name, 'settle_paypal_points');
      settlements.push(params);
      return {};
    },
  };
}

test('Sandbox por defecto y precios reales independientes y obligatorios', () => {
  assert.equal(config.mode, 'sandbox');
  assert.equal(config.ready, false);
  assert.throws(() => paymentConfig({ PAYPAL_MODE: 'live' }));
  const live = paymentConfig({ PAYPAL_MODE: 'live', CONTEXT: 'production', URL: 'https://example.org', PAYPAL_LIVE_PRICES_MXN_CENTS: '3000,14000,27000' });
  assert.deepEqual(live.packages, [
    { points: 100, cents: 3000 }, { points: 500, cents: 14000 }, { points: 1000, cents: 27000 },
  ]);
  assert.equal(moneyInCents(amount), 2000);
  assert.throws(() => moneyInCents({ currency_code: 'USD', value: '20.00' }));
  assert.throws(() => moneyInCents({ currency_code: 'MXN', value: '19.999' }));
});

test('Sandbox rechaza paquetes antiguos y cantidades ajenas al catálogo', async () => {
  for (const points of [100, 500, 1000, 999]) {
    await assert.rejects(beginCheckout(database(), config, () => assert.fail(), 'buyer', points), { status: 400 });
  }
});

test('cada pedido Sandbox incluye la bonificación una sola vez y cobra su precio en MXN', async () => {
  for (const { cents, points } of sandboxPacks) {
    const db = database();
    const expected = { currency_code: 'MXN', value: (cents / 100).toFixed(2) };
    const paypal = async (url, body, key) => {
      assert.equal(url, '/v2/checkout/orders');
      assert.deepEqual(body.purchase_units[0].amount, expected);
      assert.equal(body.purchase_units[0].description, points + ' puntos de BSWorld');
      assert.equal(body.purchase_units[0].custom_id, key);
      return { id: 'NEWORDER001', links: [{ rel: 'payer-action', href: config.checkout + '/checkoutnow?token=NEWORDER001' }] };
    };
    const result = await beginCheckout(db, config, paypal, 'buyer', points);
    const saved = db.purchases.at(-1);
    assert.ok(result.url.startsWith(config.checkout + '/'));
    assert.equal(saved.amount_cents, cents);
    assert.equal(saved.points, points);
    assert.equal(saved.user_id, 'buyer');
    assert.equal(db.settlements.length, 0);

    const paid = order();
    paid.id = saved.order_id;
    const unit = paid.purchase_units[0];
    unit.custom_id = saved.id;
    unit.amount = expected;
    unit.payments.captures[0].amount = expected;
    assert.deepEqual(await settleOrder(db, config, async () => paid, saved.order_id, 'buyer'), { status: 'paid', points });
    assert.equal(db.settlements.length, 1);
    assert.equal(db.settlements[0].p_amount_cents, cents);
  }
});

test('el pedido de otro usuario y los importes o destinatarios alterados no acreditan saldo', async () => {
  const db = database();
  await assert.rejects(settleOrder(db, config, order, orderId, 'other'), { status: 404 });
  for (const mismatch of [
    { custom_id: 'wrong' }, { payee: { merchant_id: 'otro' } },
    { amount: { currency_code: 'MXN', value: '1.00' } },
    { payments: { captures: [{ id: captureId, status: 'COMPLETED', amount: { currency_code: 'USD', value: '20.00' } }] } },
  ]) {
    const changed = order();
    Object.assign(changed.purchase_units[0], mismatch);
    await assert.rejects(settleOrder(db, config, async () => changed, orderId, 'buyer'), { status: 409 });
  }
  assert.equal(db.settlements.length, 0);
});

test('autorizar o navegar a la URL de retorno no acredita puntos pendientes', async () => {
  const db = database();
  const pending = order();
  pending.purchase_units[0].payments.captures[0].status = 'PENDING';
  const result = await settleOrder(db, config, async () => pending, orderId, 'buyer');
  assert.equal(result.status, 'pending');
  assert.equal(db.settlements.length, 0);
});

test('captura aprobada con clave estable, verificación y confirmaciones repetidas', async () => {
  const db = database();
  const requests = [];
  const paypal = async (url, body, key) => {
    requests.push({ url, key });
    if (body) return {};
    return requests.length === 1 ? { ...order(), status: 'APPROVED' } : order();
  };
  assert.deepEqual(await settleOrder(db, config, paypal, orderId, 'buyer'), { status: 'paid', points: 100 });
  assert.equal(requests[1].key, record.id + '-c');
  assert.equal(db.settlements[0].p_capture_id, captureId);
  db.purchases[0].paid_at = '2026-01-01';
  await settleOrder(db, config, paypal, orderId, 'buyer');
  assert.equal(db.settlements.length, 1);
});

test('solo un webhook firmado aplica el reembolso vinculado a la captura correcta', async () => {
  const db = database();
  const event = { event_type: 'PAYMENT.CAPTURE.REFUNDED', resource: {
    status: 'COMPLETED', id: 'REFUND0001', amount: { currency_code: 'MXN', value: '5.00' },
    links: [{ rel: 'up', href: config.api + '/v2/payments/captures/' + captureId }],
  } };
  const headers = new Headers();
  for (const header of ['auth-algo', 'cert-url', 'transmission-id', 'transmission-sig', 'transmission-time']) {
    headers.set('paypal-' + header, 'test');
  }
  const api = status => async url => url.endsWith('/verify-webhook-signature') ? { verification_status: status } : order();
  await assert.rejects(processWebhook(db, config, api('SUCCESS'), new Headers(), event), { status: 400 });
  await assert.rejects(processWebhook(db, config, api('FAILURE'), headers, event), { status: 400 });
  assert.equal(db.settlements.length, 0);
  await processWebhook(db, config, api('SUCCESS'), headers, event);
  assert.equal(db.settlements[0].p_refund_id, event.resource.id);
  assert.equal(db.settlements[0].p_refund_cents, 500);
});
