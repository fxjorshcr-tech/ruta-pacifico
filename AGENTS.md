<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Bilingual site

English is served at the root and Spanish under `/es`; every page lives in
`src/app/[lang]/`. Read `src/i18n/README.md` before adding or changing any
user-visible text: copy lives in `src/i18n/*.ts` dictionaries, links go
through `@/components/LocaleLink`, and database copy has `*_es` columns.

# Card payments (Powertranz / BAC Credomatic)

Behind `NEXT_PUBLIC_PAYMENT_PROVIDER=powertranz`; without it the checkout
keeps the "confirm now, we email the payment link" flow. With it,
`/api/bookings` (`payWithCard: true`) re-prices the cart from the shared
`routes` table, saves the booking in `rp_bookings` and holds the emails;
`/api/powertranz/start` opens the SPI + 3-D Secure hosted-page session,
`/api/powertranz/callback` (the MerchantResponseUrl, posted from inside the
checkout iframe) finalises the charge, marks the booking paid and sends the
paid emails from `src/lib/bookingEmails.ts`. Schema in
`supabase/payments_schema.sql` (the Supabase project is shared with
cant-wait-travel; `powertranz_transactions.site = 'ruta'`). Env vars are
documented in `.env.local.example`; the service-role key is required. The
hosted page set carries the `PTZ/` prefix (`PTZ/RUTA`), or the gateway
answers 757 "Hosted page not found".

# Tarifas: la base es de 1 a 5 pasajeros

Al cotizar, la tarifa base es de 1 a 5 pasajeros, nunca "de 1 a 6" ni "hasta
6". Los nombres de las columnas de la tabla compartida `routes` engañan:

- `precio1a6`: de 1 a 5 pasajeros.
- `precio7a9`: de 6 a 9 pasajeros. Un grupo de 6 ya paga esta tarifa.
- `precio10a12`: de 10 a 12 pasajeros.

Aplica a todo precio que se le diga a un cliente o al dueño. (Regla del
dueño, 03-12-2026.)

# Cómo escribimos a los clientes

Todo texto dirigido a un cliente (correos automáticos, cotizaciones,
enlaces de pago, respuestas a reseñas, mensajes que el asistente proponga)
sigue los principios de persuasión de Cialdini, con honestidad primero. La
guía completa vive en el repositorio de Cant Wait Travel:
`cwt-web/reservas-app/docs/ESTILO_MENSAJES_CIALDINI.md`; aplica igual aquí,
con la voz de Ruta Pacífico.

# Blog quincenal y kit de redes

Cada 15 días sale un artículo por marca (Ruta Pacífico y Can't Wait Travel
CR), bilingüe, con fotos del almacenamiento de Supabase y pensado para
motores de respuesta (respuesta directa al inicio, tablas, preguntas
frecuentes con su esquema). Cada artículo va con un kit de redes: fotos
descargables, textos para copiar y el enlace del artículo.

Las redes se publican así (regla del dueño, 09-12-2026):

- Facebook e Instagram salen juntos desde Meta Business Suite, en una sola
  subida con las fotos 4:5 y un texto por red.
- Google Business va aparte, como novedad con foto horizontal y el botón
  «Más información» apuntando al artículo.

# Servicios de día completo

Además de los traslados, el sitio vende dos días completos con la van y su
chofer, con pago en línea (regla del dueño, 10-12-2026):

- Chofer privado por un día en La Fortuna (`/private-driver-la-fortuna`):
  US$250 de 1 a 5 pasajeros, de 8 a 10 horas; con guía naturalista todo el
  día, US$300.
- Día completo en Las Catalinas (`/las-catalinas-day-trip`): US$275 de 1 a
  5 pasajeros, recogida en el hotel a las 10:00, 10:30 u 11:00 a. m. y
  salida de Las Catalinas a las 6:30 p. m.

Precios, horas y zonas de recogida viven solo en `src/lib/dayServices.ts`;
las páginas, `/api/day-service`, el correo de oferta del día siguiente
(`src/lib/dayOfferEmail.ts`) y llms.txt los leen de ahí. El precio nunca
llega del navegador. Se reserva con la misma regla de los traslados (antes
del mediodía de Costa Rica para el día siguiente) y `/api/powertranz/start`
vuelve a comprobar la fecha al pagar. Grupos de 6 o más se cotizan por
WhatsApp. Los mismos productos existen en Can't Wait Travel
(`cwt-web/reservas-app/src/lib/day-services.ts`): un cambio de precio va en
los dos.

# Correos automáticos al cliente

Los dos sitios escriben al cliente con el mismo ritmo (regla del dueño,
10-12-2026): lo que existe en Can't Wait Travel existe aquí.

- Al pagar: confirmación con el comprobante (`src/lib/bookingEmails.ts`).
- 20 minutos después: el viaje paso a paso (`src/lib/howItWorksEmail.ts`).
- 1 día después, solo a quien pagó un único tramo y viaja en 8 días o más:
  la oferta del regreso, con el precio de la ruta inversa para su vehículo
  (`src/lib/returnOfferEmail.ts`).
- 1 día después: la oferta del día completo; sale a las 48 horas si también
  va la del regreso (`src/lib/dayOfferEmail.ts`).
- El día anterior al servicio, a las 10:00 a. m. de Costa Rica: el
  recordatorio (`src/lib/reminderEmail.ts`, cron
  `/api/cron/booking-reminder` en `vercel.json`). Lee el panel
  (`admin_bookings`, `company = 'ruta'`, estado confirmado, con correo), así
  que incluye las reservas que el dueño metió a mano. No sale si se reservó
  con 2 días o menos de anticipación.
- Si la tarjeta falla: aviso al cliente con el enlace para reintentar
  (`src/lib/paymentFailedEmails.ts`).

Cuándo sale cada uno vive en `src/lib/followUps.ts` (misma tabla que
`cwt-web/reservas-app/src/lib/email-followups.ts`). El resumen de la mañana
para el dueño lo envía Can't Wait Travel e incluye los cobros de Ruta.

# Mensajes a proveedores y ventas del día

Cuando el dueño pide el mensaje de WhatsApp para los proveedores con los
servicios de un día, va un mensaje por proveedor (regla del dueño,
12-12-2026):

- La primera palabra va en mayúsculas: «RECONFIRMANDO», y enseguida el dato
  (la fecha y los servicios).
- Si los servicios son para pasado mañana, lo avisa en la segunda línea:
  «Ojo: es para pasado mañana».
- Nunca se pide la placa. El conductor se pide solo a quien asigna choferes
  (Allan Guanacaste y Dennis Manuel Antonio lo piden así); a Rodolfo Tucker
  y a Carlos Mauricio Durán no, porque manejan ellos mismos, y se anotan
  como conductores de su servicio en el panel.

Al dar las ventas del día se suman también las reservas de agencias (por
ejemplo, Private Travel CR), el día en que se registran, aunque la
transferencia llegue después (regla del dueño, 12-12-2026).
