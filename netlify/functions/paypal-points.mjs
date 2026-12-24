import { beginCheckout, CheckoutError, paymentConfig, paymentDatabase, paypalApi, processWebhook, settleOrder } from '../lib/paypal.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export default async function handlePayment(request) {
  try {
    const config = paymentConfig(process.env);
    if (request.method === 'GET') {
      return json({ mode: config.mode, packages: config.packages, ready: config.ready });
    }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
    if (!config.ready) return json({ error: 'PayPal aún no está configurado.' }, 503);
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Se requiere JSON.' }, 415);
    if (Number(request.headers.get('content-length')) > 262144) return json({ error: 'Solicitud demasiado grande.' }, 413);
    const input = await request.json().catch(() => null);
    if (!input || typeof input !== 'object') return json({ error: 'Solicitud inválida.' }, 400);
    const db = paymentDatabase(process.env);
    const paypal = paypalApi(config, process.env);
    if (new URL(request.url).searchParams.has('webhook')) {
      const outcome = await processWebhook(db, config, paypal, request.headers, input);
      // Un pago asíncrono se vuelve a consultar en PAYMENT.CAPTURE.COMPLETED.
      if (outcome.status === 'pending' && input.event_type === 'PAYMENT.CAPTURE.COMPLETED') {
        throw new CheckoutError(503, 'El pago se está actualizando.');
      }
      return json({ received: true });
    }

    const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return json({ error: 'Inicia sesión para comprar puntos.' }, 401);
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error || !user) return json({ error: 'La sesión de BSWorld ha caducado. Vuelve a iniciar sesión.' }, 401);
    if (input.action === 'create') {
      const pack = config.packages.find(item => item.points === input.points);
      if (config.mode !== input.mode || !pack || pack.cents !== input.cents) {
        return json({ error: 'El catálogo cambió. Actualiza la página y revisa el total antes de pagar.' }, 409);
      }
      return json(await beginCheckout(db, config, paypal, user.id, input.points));
    }
    if (input.action === 'confirm') return json(await settleOrder(db, config, paypal, input.orderId, user.id));
    return json({ error: 'Operación desconocida.' }, 400);
  } catch (error) {
    if (error instanceof CheckoutError) return json({ error: error.message }, error.status);
    return json({ error: 'No se pudo verificar el pago. Consulta el estado de la compra antes de intentarlo de nuevo.' }, 503);
  }
}
