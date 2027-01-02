import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShoppingBag, ShoppingCart, CheckCircle2, Coins, CreditCard, ExternalLink, Info, LockKeyhole, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRewardBalance } from '../services/rewards';
import { watchPointUpdates } from '../services/watchPointUpdates';
import { getPointCatalog, getPointOrders, requestCheckout } from '../services/pointCheckout';
import { trialPacks } from '../config/pointPacks';
import PageHeader from '../components/PageHeader';
import PointsBalance from '../components/PointsBalance';
import { Placeholder, PlaceholderGroup } from '../components/Placeholder';

const number = new Intl.NumberFormat('es-MX');
const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', currencyDisplay: 'code' });
const date = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' });
const card = 'rounded-2xl border border-gray-200 bg-white p-4 dark:border-transparent dark:bg-[#1e1e1e]';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50';
const preview = { packages: trialPacks, mode: 'sandbox', ready: false };

function receipt(result, testing) {
  switch (result.status) {
    case 'paid':
      return testing ? 'Pago de prueba confirmado. Recibiste ' + number.format(result.points) + ' puntos de prueba.'
        : 'Pago confirmado. Recibiste ' + number.format(result.points) + ' puntos.';
    case 'refunded': return 'Este pago tiene un reembolso o una reversión. Consulta el historial para ver el importe.';
    case 'canceled': return 'El pedido se canceló en PayPal.';
    default: return 'PayPal aún no ha confirmado el pago. Puedes consultar el pedido en el historial.';
  }
}

function PointsCheckout() {
  const [params, setParams] = useSearchParams();
  const [catalog, setCatalog] = useState(null);
  const [selection, setSelection] = useState(null);
  const [balance, setBalance] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [retry, setRetry] = useState(0);
  const returning = params.get('paypal') === 'volver';
  const orderId = returning ? params.get('token') : null;
  const testing = catalog?.mode !== 'live';
  const selected = catalog?.packages.find(pack => pack.points === selection) ?? catalog?.packages[0];
  const packageGrid = testing ? 'grid gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7' : 'grid gap-3 sm:grid-cols-3';
  const canBuy = catalog?.ready && selected && history && !historyError && !busy && !returning;
  const confirmedOrder = history?.orders.find(order => order.order_id === confirmation?.orderId);
  const message = confirmation && receipt(confirmedOrder?.refunded_cents
    ? { status: 'refunded' }
    : confirmation.result, testing);

  useEffect(() => {
    const controller = new AbortController();
    getPointCatalog(controller.signal).then(data => {
      if (!controller.signal.aborted) setCatalog(data);
    }).catch(() => {
      if (!controller.signal.aborted) setCatalog(preview);
    });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (!catalog) return;
    return watchPointUpdates(async signal => {
      const [wallet, orders] = await Promise.allSettled([
        getRewardBalance(signal),
        catalog.ready ? getPointOrders(catalog.mode, signal) : null,
      ]);
      if (signal.aborted) return;
      if (wallet.status === 'fulfilled') setBalance(wallet.value);
      else setBalance(previous => previous ?? undefined);
      if (orders.status === 'fulfilled') setHistory(orders.value);
      setHistoryError(orders.status === 'rejected');
    });
  }, [catalog, refresh]);

  // El regreso de PayPal solo inicia la verificación. El saldo se calcula en Supabase.
  useEffect(() => {
    if (!returning || !catalog?.ready) return;
    let active = true;
    requestCheckout({ action: 'confirm', orderId }).then(result => {
      if (!active) return;
      setConfirmation({ orderId, result });
      setParams({}, { replace: true });
      setRefresh(n => n + 1);
    }).catch(cause => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [orderId, returning, catalog, setParams, retry]);

  const checkout = async (existingId) => {
    if (busy || !catalog?.ready || returning) return;
    setBusy(true);
    setError('');
    setConfirmation(null);
    try {
      const result = await requestCheckout(existingId
        ? { action: 'confirm', orderId: existingId }
        : { action: 'create', points: selected.points, mode: catalog.mode, cents: selected.cents });
      if (!existingId) {
        const expected = testing ? 'https://www.sandbox.paypal.com' : 'https://www.paypal.com';
        if (new URL(result.url).origin !== expected) throw new Error('El enlace de pago no es válido.');
        window.location.assign(result.url);
        return;
      }
      setConfirmation({ orderId: existingId, result });
      setRefresh(n => n + 1);
    } catch (cause) {
      setError(cause.message);
      setRefresh(n => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-4 p-3 text-gray-900 dark:text-white md:gap-5 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader title="Comprar puntos" icon={ShoppingCart} gradientClass="from-amber-400 to-orange-600"
          className="max-sm:gap-2 max-sm:text-base" iconContainerClassName="max-[360px]:hidden" />
        <PointsBalance balance={balance} failed={balance === undefined}>
          <Link to="/tienda" aria-label="Tienda de marcos" title="Tienda de marcos"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-2.5 text-xs font-semibold text-white hover:bg-primary-700">
            <ShoppingBag size={17} aria-hidden="true" /><span className="hidden sm:inline">Tienda de marcos</span>
          </Link>
        </PointsBalance>
      </div>
      {catalog && testing && <div className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
        <Info size={17} className="mt-0.5 shrink-0" />
        <div>
          {history && <p aria-live="polite" className="font-semibold text-gray-900 dark:text-white">Saldo de prueba · {number.format(history.test_balance)} puntos</p>}
          <p>PayPal Sandbox · Precios de prueba. Los pagos son simulados y los puntos de prueba se guardan por separado.</p>
        </div>
      </div>}
      {params.get('paypal') === 'cancelado' && !message && <p role="status" className="text-sm">Cancelaste la compra en PayPal.</p>}
      {message && <p role="status" className="rounded-xl bg-primary-50 p-3 text-sm dark:bg-primary-500/15">{message}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}
      {returning && error && <button className="self-start text-sm font-semibold text-primary-600 dark:text-primary-400"
        onClick={() => { setError(''); setParams({}, { replace: true }); }}>Consultar el historial</button>}
      {returning && !error && catalog?.ready && <p role="status" className="text-sm">Verificando tu pago con PayPal…</p>}
      {!catalog ? <PlaceholderGroup label="Cargando paquetes" className={packageGrid}>
        {trialPacks.map(pack => <Placeholder key={pack.points} className="h-20 w-full rounded-2xl sm:h-28" />)}
      </PlaceholderGroup> : (
        <section className="space-y-4">
          <fieldset disabled={busy || returning}>
            <legend className="mb-3 text-base font-bold">Elige un paquete</legend>
            <div className={packageGrid}>
              {catalog.packages.map(pack => <label key={pack.points} className="relative min-w-0 cursor-pointer">
                <input type="radio" name="points" className="peer sr-only" value={pack.points}
                  checked={selected?.points === pack.points} onChange={() => setSelection(pack.points)} />
                <span className={card + ' flex h-full min-h-20 flex-wrap items-center justify-between gap-2 !p-3 transition-colors peer-checked:border-primary-500 peer-checked:ring-1 peer-checked:ring-primary-500 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 dark:peer-checked:border-primary-500 sm:min-h-28 sm:flex-col sm:items-start'}>
                  <span className="flex flex-col items-start gap-1.5">
                    <span className="flex items-center gap-1.5 text-sm font-bold tabular-nums 2xl:text-base">
                      <Coins size={18} aria-hidden="true" className="shrink-0 text-amber-500" />{number.format(pack.points)} puntos
                    </span>
                    {testing && pack.bonusPercent != null && (
                      <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${pack.bonusPercent
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                        : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-300'}`}>
                        Bono del {pack.bonusPercent} %
                      </span>
                    )}
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{money.format(pack.cents / 100)}</span>
                </span>
                <CheckCircle2 size={18} aria-hidden="true" className="absolute bottom-3.5 right-3 hidden text-primary-600 peer-checked:sm:block dark:text-primary-400" />
              </label>)}
            </div>
          </fieldset>
          <div className={card + ' space-y-3'}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="flex items-center gap-2 font-bold"><CreditCard size={19} aria-hidden="true" />Total</span>
                {selected && <p className="mt-1 text-sm text-gray-600 dark:text-gray-300" aria-live="polite">
                  {number.format(selected.points)} puntos{selected.bonusPoints > 0 && ` (incluye ${number.format(selected.bonusPoints)} de bonificación)`}
                </p>}
              </div>
              <strong className="text-xl">{selected && money.format(selected.cents / 100)}</strong>
            </div>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
              <LockKeyhole className="mt-0.5 shrink-0" size={15} />
              PayPal procesa el pago. Los puntos se acreditan cuando se confirma el cobro. Los reembolsos descuentan los puntos correspondientes.
            </p>
            <button className={primary + ' w-full'} onClick={() => checkout()} disabled={!canBuy}>
              {busy ? 'Procesando…' : testing ? 'Probar con PayPal' : 'Pagar con PayPal'}<ExternalLink size={16} />
            </button>
            {(!catalog.ready || historyError || (returning && error)) && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600 dark:text-gray-300">
              {!catalog.ready ? 'El pago con PayPal aún no está disponible.' : historyError ? 'No se pudo consultar tu historial.' : 'Vuelve a consultar tu pedido.'}
              <button className="inline-flex items-center gap-1 py-2 font-semibold text-primary-600 dark:text-primary-400"
                onClick={() => { setError(''); setRetry(n => n + 1); }}><RefreshCw size={14} />Reintentar</button>
            </div>}
          </div>
        </section>
      )}
      {history && <section className="space-y-3">
        <h2 className="font-bold">{testing ? 'Historial de prueba' : 'Compras recientes'}</h2>
        {!history.orders.length ? <p className="text-sm text-gray-500 dark:text-gray-400">Aún no tienes compras.</p>
          : <ul className={card + ' divide-y divide-gray-200 !py-0 dark:divide-white/10'}>
            {history.orders.map(order => (
              <li key={order.order_id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="space-y-1">
                  <p className="font-semibold">{number.format(order.points)} puntos · {money.format(order.amount_cents / 100)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{date.format(new Date(order.created_at))} · {order.order_id}</p>
                </div>
                {order.refunded_cents ? <span role="status">Reembolso de {money.format(order.refunded_cents / 100)}</span>
                  : order.paid_at ? <span className="text-green-600 dark:text-green-400">Acreditado</span>
                    : <button type="button" className="font-semibold text-primary-600 dark:text-primary-400" disabled={busy || returning}
                      onClick={() => checkout(order.order_id)}>Verificar pedido</button>}
              </li>
            ))}
          </ul>}
      </section>}
    </div>
  );
}

export default function ComprarPuntos() {
  const { user } = useAuth();
  return <PointsCheckout key={user.id} />;
}
