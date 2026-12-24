# Comprar puntos con PayPal

La página `/tienda/puntos` requiere una cuenta de BSWorld. En Sandbox, 100 puntos cuestan 20 MXN, 500 cuestan 90 MXN y 1,000 cuestan 160 MXN. El saldo de prueba se muestra por separado. Solo las compras confirmadas en producción se suman al saldo para canjear marcos.

## Configurar las pruebas

1. Aplica [paypal_point_orders.sql](../migrations/paypal_point_orders.sql) en el mismo proyecto de Supabase que usa BSWorld, después de [achievement_rewards_shop.sql](../migrations/achievement_rewards_shop.sql).
2. En [PayPal Developer](https://developer.paypal.com/dashboard/applications/sandbox), crea una aplicación Sandbox con una cuenta de vendedor de prueba. Usa otra cuenta personal de Sandbox como comprador.
3. Configura en esa aplicación un [webhook de PayPal](https://developer.paypal.com/api/rest/webhooks/rest/) para `https://TU-DOMINIO/.netlify/functions/paypal-points?webhook`. Sustituye TU-DOMINIO por el dominio público del despliegue. Suscribe los eventos `CHECKOUT.ORDER.APPROVED`, `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED` y `PAYMENT.CAPTURE.REVERSED`.
4. Guarda las siguientes variables en Netlify para las funciones del servidor. Mantén los secretos fuera del repositorio y del código del navegador.

| Variable | Valor |
| --- | --- |
| `PAYPAL_MODE` | `sandbox` |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | Credenciales de la aplicación de prueba |
| `PAYPAL_MERCHANT_ID` | Identificador del vendedor de Sandbox que recibirá los pagos |
| `PAYPAL_WEBHOOK_ID` | Identificador del webhook registrado en esa aplicación |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | URL del proyecto y clave de servicio privada |
| `POINTS_SITE_URL` | Origen del sitio para el regreso de PayPal. Por defecto se usa `URL` de Netlify |

5. Despliega la función y la web juntas. Abre `/.netlify/functions/paypal-points` para comprobar que devuelve `mode` igual a `sandbox` y `ready` igual a `true`. Esto confirma la presencia de la configuración. Verifica las credenciales con una compra de prueba.
6. Compra un paquete con el comprador de Sandbox. Revisa el saldo de prueba y el historial. Vuelve a comprobar el pedido para confirmar que el saldo se acredita una vez. Prueba también cancelar y reembolsar una compra desde PayPal Sandbox.

## Cobros reales

Al aprobar los precios finales, configura la aplicación, el vendedor y el webhook de PayPal de producción. Establece `PAYPAL_MODE=live` y `PAYPAL_LIVE_PRICES_MXN_CENTS` con tres importes enteros en centavos de MXN separados por comas, en orden de 100, 500 y 1,000 puntos. Usa el contexto de producción de Netlify con HTTPS. Los precios de prueba solo se aplican en Sandbox.

## Verificación local

Ejecuta `node --test tests/paypal-points.test.mjs` para probar la lógica con respuestas simuladas. Para ejecutar el sitio con las funciones usa `netlify dev`. Las notificaciones de PayPal necesitan la dirección pública HTTPS configurada en el paso 3.
