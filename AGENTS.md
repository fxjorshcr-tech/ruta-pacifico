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

## Reanudado el 01-01-2027 (en pausa del 20-12-2026 al 01-01-2027)

El sitio volvió a cobrar tarjetas el 01-01-2027. (Regla del dueño,
01-01-2027: «ya es primero de enero, creo que podemos volver a poner las
pasarelas a funcionar».) Ese día se probó con un cobro real de US$5 del dueño
en cada sitio y los dos salieron aprobados (Ruta, autorización 000123; Can't
Wait, 000124).

Estuvo en pausa desde el 20-12-2026: el BAC empezó a rechazar con el código
12 todos los cobros de Can't Wait Travel cuando su mes llegó a unos US$15,000
aprobados; Ruta no tuvo ese rechazo, pero pasó la misma cifra ese día y el
dueño prefirió pausarla también.

- El interruptor es `CARD_PAYMENTS_PAUSED` en `src/lib/paymentMode.ts`. Para
  pausar se pone en `true` y se publica; para volver a cobrar, en `false`.
  Nada más cambia. Cada sitio tiene el suyo.
- Si vuelve el código 12, se le avisa al dueño de inmediato y se pausa (el
  dueño lo aceptó el 01-01-2027). Cada mañana se suma lo aprobado del mes en
  `powertranz_transactions` (`site = 'ruta'`) y se le avisa al pasar
  US$12,000, para pausar antes de US$15,000.
  Interpretación del asistente, no dicha por el dueño: que haya un tope
  mensual de US$15,000 es una deducción, el BAC no lo ha confirmado; las
  cifras de aviso las puso el asistente.

Con la pausa puesta:

- El checkout usa el flujo de antes: «Confirm Booking», la reserva queda
  pendiente en el panel, al cliente le llega «booking received» y al dueño
  el correo «🌴☀️ New booking · RP-… — nombre», para que envíe el enlace de
  Compra Click.
- `/api/powertranz/start` no abre ningún cobro. Un enlace `?pay=` (los del
  panel, los de un correo de tarjeta rechazada y el paso de pago de los días
  completos) muestra «el pago con tarjeta no está disponible» y un botón que
  pide el enlace por correo: `/api/powertranz/pay-later` avisa al dueño, una
  vez por reserva.
- Los enlaces de pago del panel para Ruta no cobran. Al cliente se le envía
  el enlace de Compra Click y el pago se registra como dice «Compra Click»
  en `cwt-web/reservas-app/CLAUDE.md`.

Lo mismo está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`, «Pago
con tarjeta en la web: reanudado el 01-01-2027»): pausar o reanudar una no
cambia la otra.

# Tarifas: la base es de 1 a 5 pasajeros

Al cotizar, la tarifa base es de 1 a 5 pasajeros, nunca "de 1 a 6" ni "hasta
6". Los nombres de las columnas de la tabla compartida `routes` engañan:

- `precio1a6`: de 1 a 5 pasajeros.
- `precio7a9`: de 6 a 9 pasajeros. Un grupo de 6 ya paga esta tarifa.
- `precio10a12`: de 10 a 12 pasajeros.

Aplica a todo precio que se le diga a un cliente o al dueño. (Regla del
dueño, 03-12-2026.)

## Toda tarifa termina en 9

Toda tarifa de la tabla `routes` termina en 9, en los tres tamaños de grupo.
Un precio que no termina en 9 baja al número terminado en 9 que queda justo
debajo (145 → 139, 220 → 219, 325 → 319); nunca sube por esta regla. Aplica
también a una ruta nueva y al resultado de cualquier recargo de esta lista,
que por eso puede quedar unos dólares por debajo de la suma exacta. Tres
excepciones, que quedaron como estaban: LIR ↔ JW Marriott Costa Elena
(US$175), LIR ↔ Sámara (US$210) y LIR ↔ Nosara (US$235). El sitio y los
textos del blog leen el precio de la tabla o se corrigieron ese día. Los
precios anteriores quedaron en la tabla `routes_backup_20261218_terminan_en_9`.
(Regla del dueño, 18-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Un cambio de precio se publica solo

Al cambiar la tabla `routes`, los dos sitios se actualizan solos entre 6 y
11 minutos después (`publish_route_changes()`, pg_cron cada 5 minutos). La
espera de 6 minutos es a propósito: Ruta Pacífico guarda la tabla 5 minutos
en memoria (`src/lib/routes.ts`), y una publicación forzada antes de ese
plazo regenera las páginas de ruta con el precio viejo, que queda hasta un
mes. No se fuerza la publicación: se espera y se comprueba en el sitio
real. Los artículos del blog de Ruta no entran en esa publicación; cada uno
se refresca con `/api/revalidate?path=/blog/<slug>`. (18-12-2026.)

## Grupos de 10 a 12 pasajeros: US$100 más desde el 30-12-2026

La tarifa de 10 a 12 pasajeros (`precio10a12`) subió US$100 en todas las
rutas de la tabla `routes` el 30-12-2026. Ejemplo: LIR → Tamarindo pasó de
US$239 a US$339; SJO → La Fortuna, de US$369 a US$469; LIR → Montezuma, de
US$509 a US$609. Las tarifas de 1 a 5 y de 6 a 9 pasajeros no cambiaron.
Los recargos que valen «en los tres tamaños de grupo» (Playa Hermosa de
Jacó, Santa Lucía, entre zonas de Guanacaste) siguen igual, porque todas
las rutas subieron lo mismo. Los artículos del blog de los dos sitios que
traían esa tarifa escrita (12 de Ruta Pacífico y 2 de Can't Wait) se
corrigieron ese día; sus textos anteriores quedaron en las tablas
`blog_posts_backup_20261230_10a12` y
`blog_posts_ruta_pacifico_backup_20261230_10a12`. Los precios anteriores
quedaron en la tabla `routes_backup_20261230_10a12_mas_100`. (Regla del
dueño, 30-12-2026: «Quiero que subas todos los precios de 10 a 12, por lo
menos en $100 más para todas las tarifas. Para todas, $100 más».)
Interpretación del asistente, no dicha por el dueño: «por lo menos» se
aplicó como US$100 exactos en todas las rutas; una ruta nueva nace con su
tarifa de 10 a 12 ya con esos US$100; las reservas y cotizaciones hechas
antes conservan su precio.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Hoteles alejados de La Fortuna: US$30 extra

Lost Iguana Resort & Spa, Arenal Observatory Lodge y Arenal Lodge llevan un
cobro extra de US$30 por traslado, que se suma a la tarifa normal de la
tabla `routes` para La Fortuna. Ejemplo: La Fortuna → San José centro vale
US$239 de 1 a 5 pasajeros; desde Lost Iguana se cotiza en US$269. El sitio
no lo suma solo: se aplica al cotizar por WhatsApp o correo y al crear el
enlace de pago. (Regla del dueño, 13-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Tramos cortos: no se cotizan

No se cotiza ni se vende un traslado corto dentro de una misma zona: de un
hotel a otro en La Fortuna, del hotel a unas aguas termales o a un
restaurante. No sacamos una buseta para un tramo corto. Si viene dentro de
un itinerario, se cotizan los demás traslados y al cliente se le dice que
ese tramo no lo operamos (lo usual es un taxi desde el hotel). Si quiere la
van ese día, se ofrece el día completo (`src/lib/dayServices.ts`).

Un tramo que no está en la tabla `routes` nunca se cotiza con un precio
propuesto por el asistente: se le pregunta al dueño antes de escribirle al
cliente y antes de dejar el correo en el panel. (Regla del dueño,
23-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Playa Hermosa de Jacó: la tarifa de Jacó más US$30

«Playa Hermosa (near Jaco)» es un punto propio de la tabla `routes`, aparte
de «Jaco» y de «Playa Hermosa (Guanacaste)». Cada ruta suya vale lo que la
misma ruta de Jacó más US$30, en los tres tamaños de grupo. Ejemplo: SJO →
Jacó vale US$179 de 1 a 5 pasajeros; SJO → Playa Hermosa de Jacó, US$209.
La tabla ya lo trae sumado y el sitio lo cobra solo. Si cambia un precio de
Jacó, se cambia también el de Playa Hermosa. No hay ruta directa entre Jacó
y Playa Hermosa: se cotiza conversando. El buscador de hoteles la separa de
las otras dos con `exclude` en `src/lib/hotels.ts`. (Regla del dueño, 15-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Santa Lucía Jungle Hacienda (Tárcoles): Punta Leona más US$30

«Santa Lucia Jungle Hacienda (Tarcoles)» es un punto propio de la tabla
`routes`: el hotel de Marriott junto al parque Carara. Hacia SJO, Alajuela y
San José centro vale lo mismo que Punta Leona (US$169, 179 y 199 de 1 a 5
pasajeros); los hoteles de Belén entran por Alajuela. Hacia el resto del
país vale lo que la misma ruta de Punta Leona más US$30, en los tres tamaños
de grupo. Ejemplo: Punta Leona ↔ JW Marriott Guanacaste vale US$359 de 1 a 5
pasajeros; desde Santa Lucía, US$389. Donde Punta Leona no tiene ruta: hacia el sur va en escalera (Manuel
Antonio US$229, Dominical 259, Uvita 289, Ojochal 309, Sierpe 339 y Puerto
Jiménez 529); Bijagua, Rincón de la Vieja y Río Celeste valen lo que desde
Jacó más US$30; el Caribe, Guápiles, Sarapiquí, La Paz, Bajos del Toro, San
Gerardo de Dota, La Pavona y Los Chiles, lo que desde SJO más US$120; Santa
Teresa, Malpaís, Montezuma, Río Perdido, Peñas Blancas y JW Marriott Costa
Elena, lo que desde SJO más US$30. Los tramos de la zona sí tienen ruta,
como excepción a la regla de tramos cortos: Punta Leona, Herradura, Jacó y
Puerto Caldera US$139; Puntarenas y el ferry 149; Esterillos 159; Playa
Hermosa de Jacó 169 (Jacó más US$30). La tabla ya lo trae sumado y el sitio
lo cobra solo. Si cambia un precio de Punta Leona, se cambia también el de
Santa Lucía. (Regla del dueño, 26-12-2026.)

Para Google quedan visibles sus rutas de aeropuerto (SJO y LIR), no las
demás. En Can't Wait Travel es la marca `routes.is_indexable` de esas cuatro
filas. En Ruta Pacífico es la ficha del hotel en `destinations_ruta_pacifico`
(nivel 3, `supabase/destinations_santa_lucia_jungle_hacienda.sql`), que por
la regla de niveles abre también sus rutas con La Fortuna, Monteverde y
Manuel Antonio. (Regla del dueño, 26-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Guanacaste: US$45 más entre zonas de playa

Todo traslado entre playas de Guanacaste que cruza de una zona a otra lleva
US$45 más, en los tres tamaños de grupo. La tabla `routes` ya lo trae sumado
y el sitio lo cobra solo. Las zonas:

- Coco: Playas del Coco, Playa Hermosa (Guanacaste), Ocotal, Playa Panamá,
  Papagayo y RIU Guanacaste / RIU Palace.
- Tamarindo: del JW Marriott Guanacaste (Hacienda Pinilla) y Hacienda
  Pinilla a Playa Potrero, con Tamarindo, Playa Grande, Conchal, Brasilito y
  Flamingo; van con ella Avellanas, Playa Negra y Junquillal.
- Las Catalinas: zona propia.
- Nosara, Sámara / Playa Carrillo y Punta Islita: sus rutas hacia las tres
  zonas anteriores.

Ejemplo: Tamarindo → Las Catalinas vale US$189 de 1 a 5 pasajeros;
Tamarindo → Playas del Coco, US$189; Tamarindo → Nosara, US$289. Dentro de
una misma zona, hacia los aeropuertos y hacia el resto del país no hay
recargo. Una ruta nueva entre dos zonas nace con el mismo criterio. Los
precios anteriores quedaron en la tabla `routes_backup_20261216_entre_zonas`.
(Regla del dueño, 16-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Guanacaste ↔ Pacífico central y sur: tarifas del 24-12-2026

Las rutas entre Guanacaste (LIR, la zona Coco, la zona Tamarindo, Nosara,
Sámara, Punta Islita, Rincón de la Vieja y Río Celeste) y Manuel Antonio,
Jacó, Herradura, Punta Leona, Playa Hermosa de Jacó, Esterillos, Dominical,
Uvita y Ojochal subieron el 24-12-2026, el mismo monto en los tres tamaños
de grupo: US$40 en Manuel Antonio y el bloque de Jacó (US$20 desde LIR),
US$30 en Dominical, Uvita y Ojochal, US$20 en Esterillos y US$30 hacia Río
Celeste. LIR ↔ Dominical subió US$90 y LIR ↔ Esterillos US$60, porque valían
menos que rutas más cortas. Ejemplo: Tamarindo ↔ Manuel Antonio vale US$449
de 1 a 5 pasajeros; LIR ↔ Jacó, US$349; Tamarindo ↔ Uvita, US$499.

Ese día Bijagua (Origins Lodge) quedó conectada con Manuel Antonio, Jacó,
Playa Hermosa de Jacó, Monteverde, San José centro, Alajuela, Playa Panamá
y Rincón de la Vieja, y JW Marriott Costa Elena ↔ SJO, San José centro y
Alajuela pasó a US$399 / 449 / 499 (la de 10 a 12 pasajeros vale US$599
desde el 30-12-2026). Los precios anteriores quedaron en la
tabla `routes_backup_20261224_guanacaste_pacifico`. (Regla del dueño,
24-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Península de Nicoya ↔ La Fortuna, San José y Monteverde: US$559 desde el 31-12-2026

Las rutas entre Santa Teresa, Malpaís y Montezuma y La Fortuna, el aeropuerto
SJO, San José centro, Alajuela y Monteverde valen US$559 de 1 a 5 pasajeros
desde el 31-12-2026, en los dos sentidos. Antes valían entre US$369 y US$399.
La subida es la misma en los tres tamaños de grupo. Ejemplo: Santa Teresa ↔
La Fortuna pasó de US$399 / 439 / 629 a US$559 / 599 / 789; Santa Teresa ↔
SJO, de US$369 / 419 / 599 a US$559 / 609 / 789. Las demás rutas de la
península no cambiaron (LIR US$349, las playas de Guanacaste, Manuel Antonio
US$459). Santa Lucía Jungle Hacienda ↔ la península sigue su regla, lo que
desde SJO más US$30: quedó en US$589. Los precios anteriores quedaron en la
tabla `routes_backup_20261231_peninsula_nicoya`. Los dos artículos del blog
que traían la tarifa de Santa Lucía ↔ Santa Teresa se corrigieron ese día;
sus textos anteriores quedaron en `blog_posts_backup_20261231_peninsula` y
`blog_posts_ruta_pacifico_backup_20261231_peninsula`. (Regla del dueño,
31-12-2026: «sube los viajes de Santa Teresa y Montezuma y esos a La Fortuna
a 560 cada uno, igual a San José y demás»; al preguntarle hasta dónde,
respondió «San José y Monteverde».)
Interpretación del asistente, no dicha por el dueño: 560 quedó en 559 por la
regla de terminar en 9; «y esos» incluye Malpaís; «San José» son SJO, San
José centro y Alajuela; la subida se aplicó igual en los tres tamaños de
grupo; las reservas y cotizaciones hechas antes conservan su precio.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## JW Marriott Guanacaste (Hacienda Pinilla)

El punto que en la tabla `routes` se llamaba «JW Marriott (Guanacaste)» se
llama «JW Marriott Guanacaste (Hacienda Pinilla)», para que nadie lo
confunda con el «JW Marriott Costa Elena (La Cruz)», que queda a dos horas
al norte. Así se nombra también al cotizar y en el panel. Las tarifas no
cambiaron. Las direcciones de sus páginas tampoco (`KEPT_SLUGS` en
`src/lib/slug.ts`), y un carrito o una reserva guardados con el nombre
anterior siguen valiendo lo mismo (`src/lib/placeNames.ts`). Para renombrar
otro punto se sigue el mismo orden: primero el código en producción, después
la tabla. (Regla del dueño, 20-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Cómo escribimos a los clientes

Todo texto dirigido a un cliente (correos automáticos, cotizaciones,
enlaces de pago, respuestas a reseñas, mensajes que el asistente proponga)
sigue los principios de persuasión de Cialdini, con honestidad primero. La
guía completa vive en el repositorio de Cant Wait Travel:
`cwt-web/reservas-app/docs/ESTILO_MENSAJES_CIALDINI.md`; aplica igual aquí,
con la voz de Ruta Pacífico.

## Los mensajes de venta van primero

Cuando el dueño pide una cotización o un mensaje para un cliente que está
por comprar, se le da de inmediato, antes de seguir con cualquier otro
trabajo en curso, y solo el mensaje listo para copiar: sin explicaciones
ni resúmenes alrededor. Lo que haga falta avisarle va en una línea.
(Regla del dueño, 26-12-2026.)
El mensaje va completo al final de la respuesta, nunca antes de usar una
herramienta ni con un «está arriba»: lo que se escribe antes de una
herramienta no le llega al dueño. Si hay trabajo en el panel, se hace lo
mínimo y el mensaje cierra la respuesta. (Regla del dueño, 26-12-2026,
tras varios «está arriba» que nunca vio.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## El enlace de pago se menciona una sola vez

Mientras el cliente negocia o pregunta, el enlace de pago y los datos para
reservar se piden una sola vez, en la cotización. Las respuestas siguientes
contestan solo lo que preguntó: no cierran con «envíeme sus datos y le
preparo el enlace» ni empujan el pago en cada mensaje, porque nos hace ver
intensos. Se vuelve a hablar del enlace cuando el cliente dice que quiere
reservar. (Regla del dueño, 21-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Nunca se ofrece pago en efectivo

Todo servicio se cobra antes de prestarse. Nunca se le ofrece ni se le
acepta a un cliente pagar en efectivo al conductor o al llegar, aunque
pregunte «¿efectivo o tarjeta?»: quien no ha pagado nos puede dejar
plantados, y el servicio queda sin cobrar. Al responder se le dice cómo se
paga (con tarjeta, por el enlace de pago seguro), sin explicarle por qué no
hay efectivo. (Regla del dueño, 28-12-2026: «JAMÁS. Nunca permitimos eso,
porque la gente nos puede dejar plantados y no tener el dinero cobrado»,
tras una cotización que ofrecía «efectivo al conductor».)
Interpretación del asistente, no dicha por el dueño: SINPE y transferencia
siguen valiendo cuando se cobran antes del servicio; si un cliente insiste
en pagar en efectivo, se le pregunta al dueño.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Sin depósitos: solo pago completo

No se ofrecen depósitos: toda reserva se confirma con el pago completo. Si un
cliente pregunta por la política de depósito, se le dice eso mismo: la
reserva se confirma con el pago completo, con tarjeta, por el enlace de pago
seguro. (Regla del dueño, 31-12-2026: «no vuelvas a ofrecer depósitos. Ya no
más depósitos, únicamente pago completo».)
Interpretación del asistente, no dicha por el dueño: tampoco se ofrecen
abonos ni planes de pago; los depósitos y planes acordados antes de ese día
conservan sus condiciones; si un cliente insiste en dejar un depósito, se le
pregunta al dueño. La regla del viaje lejano sigue igual: esa cotización no
pide el pago.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Viaje lejano: la cotización no pide el pago

Cuando faltan meses para el viaje, la cotización no ofrece ni pide el enlace
de pago: el cliente no va a pagar desde ahora, y el cierre es otro. Tampoco
dice que «todavía no hay nada que pagar»: si quiere pagar, se le cobra.
Cierra sencillo, con que nos escriba si tiene otra pregunta. El enlace se
prepara cuando el cliente dice que quiere reservar. (Regla del dueño,
27-12-2026: «No pidas link de pago, apenas es para agosto, no van a pagar
desde ahorita. El cierre es diferente» y «Tampoco digas que no hay nada que
pagar. Si quiere pagar es obvio que lo vamos a cobrar», tras una cotización
de ese día para un traslado del 1 de agosto de 2027.)
Tampoco lo pide una cotización para un viaje a siete semanas (dueño,
28-12-2026: «no pidas link tan pronto, es muy intenso», en una cotización
para el 19-02-2027). Interpretación del asistente: si el cliente pregunta
cómo se paga, se le responde, sin pedirle los datos para el enlace.
Interpretación del asistente, no dicha por el dueño: «lejano» es cuando
faltan varios meses (el caso fue de siete); el dueño no fijó un plazo. Una
reserva hecha en la web sí recibe su enlace aunque el viaje sea lejano,
porque el cliente ya reservó.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## El correo sigue el mismo hilo

Un seguimiento, o cualquier correo para un cliente que ya nos escribió o al
que ya le escribimos, va en su mismo hilo y nunca como correo nuevo, que
abre otra conversación y confunde al cliente. En el panel: si el último
correo del hilo fue del cliente, se responde sobre su fila; si fue nuestro,
el seguimiento se enlaza a ese correo (`in_reply_to`) y el panel lo envía
dentro del hilo, con el mismo asunto. El correo nuevo queda solo para quien
no tiene ningún hilo con nosotros. El detalle está en
`cwt-web/reservas-app/CLAUDE.md` («Correo: modo manual»). (Regla del dueño,
22-12-2026.)

El enlace de pago de una reserva hecha en la web sale del correo de la
reserva, nunca como correo nuevo. Los dos correos de la reserva (el del
cliente y la copia interna) llevan en `References` la referencia de
`src/lib/bookingThread.ts`, `<booking.CÓDIGO@rutapacifico.com>`. El correo
con el enlace se prepara en el panel con `in_reply_to` igual a esa
referencia y el asunto «Re: » más el del correo de la reserva («Booking
CÓDIGO received — payment pending (link on its way)» o «Reserva CÓDIGO
recibida: pago pendiente (el enlace va en camino)»). Si el cliente ya
respondió ese correo, se responde sobre su fila. (Regla del dueño,
22-12-2026.)

El panel cita debajo el correo de la reserva (la copia interna que llegó al
buzón, sin la franja de arriba) y la tarjeta lo muestra antes de enviar. Sale
citado con su diseño (logo, colores y la tabla de traslados), no como texto;
la franja interna tiene que seguir siendo una sola tabla que termina en el
renglón «Hit Reply…» (`tests/bookingEmailStrip.test.mjs`), que es como el
panel la reconoce para quitarla. (Regla del dueño, 26-12-2026.) Si
esa copia todavía no está en el panel, la tarjeta dice «Falta el correo de
la reserva» y no deja enviar: se toca «Revisar correo». Sin el correo
citado, el dueño lo ve como un correo nuevo. Antes de decirle que un correo
sale en el hilo, se revisa el buzón y se comprueba que esa copia está; si no
se pudo comprobar, se le dice. Las reservas anteriores al 23-12-2026 no
llevan la referencia: para esas se le da el texto y él responde sobre el
correo de la reserva. El detalle está en `cwt-web/reservas-app/CLAUDE.md`
(«Correo: modo manual»). (25-12-2026.)

## La víspera solo se reconfirma

El mensaje o correo del día anterior, y el que lleva el nombre del
conductor, reconfirma lo que está en el panel: fecha, hora, lugar y
conductor. A esas alturas no pregunta por sillas de niño ni ofrece cambiar
la recogida. (Regla del dueño, 21-12-2026.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Nunca se ofrece la placa

Ningún mensaje ni correo al cliente ofrece ni promete la placa del vehículo:
ni la víspera, ni el correo «cómo funciona», ni el mensaje con el nombre del
conductor. (Regla del dueño, 29-12-2026: «Ya no ofrezcas más el plate
number!!», tras una víspera que prometía «your driver's name, the vehicle
and the licence plate».)
Los correos automáticos de los dos sitios (víspera y «cómo funciona») la
prometían; desde ese día dicen «nombre del conductor y vehículo».
Interpretación del asistente, no dicha por el dueño: «vehículo» se quedó en
los correos automáticos, porque el dueño solo habló de la placa.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Conductor asignado: el nombre va de una vez

Antes de escribir una víspera se mira `driver_name` en el panel. Si el
servicio ya tiene conductor, el mensaje o correo lleva su nombre, sea por
WhatsApp o por correo: no dice «unas horas antes recibes el nombre del
conductor». (Regla del dueño, 29-12-2026: «A estos clientes que ya tenemos
el nombre, enviarlo, ya sea por WhatsApp o correo», tras una víspera por
WhatsApp que prometía el nombre para más tarde a un cliente cuyo conductor
ya estaba en el panel.)
La víspera automática todavía no lee `driver_name`: sale sin el nombre
aunque el conductor esté asignado, y a ese cliente hay que enviárselo aparte.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## No se ofrecen documentos

Al cotizar o responder no se ofrece enviar copia de la licencia del ICT, del
seguro ni de ningún otro documento, aunque el cliente pida «prueba»: al
cliente no le importa y alarga el correo. (Regla del dueño, 23-12-2026, tras
una cotización que ofrecía enviar copia de la licencia y del seguro.)
Interpretación del asistente, no dicha por el dueño: sí se puede decir en una
línea que tenemos licencia del ICT y seguro.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Se escribe con mente de vendedor

Estamos para vender. El mensaje para un cliente que quiere comprar le
explica lo que compra y aprovecha lo bueno que tiene; no le pone delante
razones para no comprar. Lo que parece un límite se cuenta por su lado
bueno: a quien aterriza a media tarde no se le advierte que va a oscurecer y
que llegará de noche al hotel; se le dice que le toca el atardecer sobre el
lago y una parada para comer en el camino. Se explica por encima, sin llegar
a tantos detalles. (Regla del dueño, 27-12-2026: «No le digas eso del
tiempo, si no lo va a comprar. […] Estamos para vender, simplemente
explícale las cosas. […] usa mente de vendedor para las cosas», tras un
mensaje que le advertía eso a un cliente antes de pagar un upgrade.)
Interpretación del asistente, no dicha por el dueño: lo que ese día no se
puede cumplir se deja fuera del mensaje; no se promete. La honestidad sigue
primero.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Conciso y asertivo, sin agradecer de más

El mensaje para un cliente va al grano: dice qué pasa y qué tiene que hacer.
No abre con «Thank you for letting me know» ni agradece en cada respuesta, y
no cierra con ofrecimientos largos de ayuda. (Regla del dueño, 28-12-2026:
«Deja de agradecer tanto, nada más sé conciso y asertivo», tras una
respuesta a un cliente al que no le funcionaba el enlace de pago.)
Interpretación del asistente, no dicha por el dueño: el «gracias» se queda
donde corresponde, al recibir una reserva o un pago.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## WhatsApp: tono natural, sin tono de IA

El mensaje de WhatsApp para un cliente suena como lo escribiría el dueño en
el teléfono: frases cortas y sencillas, como se habla, sin párrafos armados
ni frases de folleto («lo ideal es…», «la van y el conductor son solo para
ustedes todo el día»). (Regla del dueño, 30-12-2026: «sin tono a IA, tono
natural!», tras un mensaje para una clienta que pedía un día completo en La
Fortuna.)
Interpretación del asistente, no dicha por el dueño: aplica a los mensajes
de WhatsApp; el correo conserva su formato, con los datos de cada traslado
en renglones. Precios, fechas y horas siguen yendo exactos.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Cuando el dueño dicta el mensaje, se traduce como él lo dijo

Cuando el dueño dicta lo que hay que decirle a un cliente, el mensaje es su
misma narración pasada al idioma del cliente: las mismas ideas, en el mismo
orden y con su manera de decirlas. No se le agregan ejemplos, datos ni
argumentos que él no dijo, y no se rearma con otra estructura. (Regla del
dueño, 31-12-2026: «no le des ejemplo, traduce la forma de narrarlo que yo
le di» y «¿vio qué diferencia? mucho mejor», tras un mensaje para una
clienta que preguntaba por descuentos, al que se le había agregado como
ejemplo la parada para comer gratis.)
Interpretación del asistente, no dicha por el dueño: se corrigen la
ortografía y la gramática, y las demás reglas siguen valiendo (precios y
fechas exactos, nunca efectivo, nunca la placa); si lo dictado choca con una
de ellas, se le avisa en una línea.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Se ofrece afirmando: sin preguntar, sin pedir permiso y sin asumir

El mensaje para un cliente ofrece afirmando, no preguntando: «If you're
interested, we can add it to your booking», nunca «Would you like me to add
it?» ni «Do you also need…?». No abre con «Perfect, Ashley» ni con el nombre
del cliente como muletilla: suena sumiso. Al cotizar se mira el itinerario
completo y se ofrece el tramo que falta (la llegada, la salida), pero sin
asumir que el cliente lo quiere ni preguntárselo: se le da el dato por si lo
necesita, «If you also need the transfer from the hotel to Liberia Airport,
it is US$175». (Regla del dueño, 31-12-2026: «el perfect y el nombre de ella
es sumiso», «¿y el would you like? No, es: si le interesa podemos agregarlo
a su reserva», «¿no ves que aún falta el servicio de Costa Elena a LIR?»,
«estamos asumiendo que ese es el transfer de salida, ella no lo ha dicho» y
«deja de preguntar así», tras cinco versiones de una cotización por
WhatsApp.)
Interpretación del asistente, no dicha por el dueño: un dato que hace falta
para operar (vuelo, hora, dirección) se pide directo, «Send me your flight
number», no como pregunta de cortesía.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Discovery: se vende como convertir el día de traslado en un día de tour

Los traslados largos en Costa Rica cansan. Al cliente con tramos largos, y
sobre todo al que pregunta por paradas en el camino, se le vende el
Discovery con esa idea: vale más invertir un poco y hacer del día de
traslado un día de tour. Lo rápido (supermercado, baño, una foto de unos 15
minutos) y la parada para comer se le dicen como lo que ya va incluido; lo
que pide más tiempo es el Discovery, US$119 por traslado
(`VIP_UPGRADE_PRICE` en `cwt-web/reservas-app/src/lib/route-addons.ts`), con
entradas y comidas por cuenta del cliente. (Regla del dueño, 31-12-2026:
«Hay que venderle el Discovery y meterle la idea en la cabeza de que los
transfers largos en Costa Rica son muy cansados. Entonces es mejor invertir
y hacerlos un día que sea un tour al mismo tiempo. Esa es la idea que hay
que vender», al responder a una clienta que preguntaba qué paradas iban
incluidas.)
El mensaje narra tramo por tramo lo que se puede disfrutar en esa ruta, y
solo ofrece lugares que quedan sobre ella: antes de ofrecer una parada se
comprueba que no obliga a desviarse y devolverse. Sarchí no queda en la
ruta de Alajuela a La Fortuna ni en las del Pacífico. (Dueño, 31-12-2026:
«¿Cómo vamos a ir a Sarchí y luego devolvernos para otro lado? Fíjense en
cuáles rutas están los lugares y hazle un itinerario narrado de todo lo que
se puede disfrutar».)
Interpretación del asistente, no dicha por el dueño: se dice con las horas
reales de cada tramo, sin exagerar; no se promete ver animales.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Discovery: no se dice cuánto tiempo extra

Al ofrecer, cotizar o confirmar el Discovery (el upgrade de
Can't Wait Travel con paradas en el camino), el mensaje dice que
incluye el tiempo extra con el vehículo y el conductor para las paradas del
camino, sin decir cuántas horas. Cuando hay más de una ruta posible, cuál se
toma se decide ese mismo día con el conductor, según el clima. (Regla del
dueño, 27-12-2026: «No le digas cuánto tiempo extra, porque el tiempo es
limitado. Simplemente dígale que incluye el tiempo extra», y «lo deciden con
el clima y el conductor ese mismo día».)
El sitio y los correos automáticos de Can't Wait sí dicen «hasta 3 horas
extra»; el dueño no pidió cambiarlos.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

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
  US$250 de 1 a 5 pasajeros, de 8 a 10 horas; con un conductor con
  conocimientos naturalistas todo el día, US$300.
- Día completo en Las Catalinas (`/las-catalinas-day-trip`): US$275 de 1 a
  5 pasajeros, recogida en el hotel a las 10:00, 10:30 u 11:00 a. m. y
  salida de Las Catalinas a las 6:30 p. m.

La opción de US$300 no es un guía naturalista: es un conductor con
conocimientos naturalistas. Guía al grupo y le explica como un guía, pero no
es un guía certificado; por eso se dice así en todo mensaje, cotización,
correo y texto del sitio o del blog, y nunca se ofrece ni se cotiza como
«guía naturalista». Las reservas guardadas con la etiqueta anterior se
siguen reconociendo (`FORMER_DAY_SERVICE_LABELS` en
`src/i18n/dayServices.ts`). (Regla del dueño, 26-12-2026.)
Los tours privados de Can't Wait (`/private-tours` y sus preguntas
frecuentes) son otro producto y conservan «guías naturalistas»: el dueño
decidió dejarlos así el 26-12-2026.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

Precios, horas y zonas de recogida viven solo en `src/lib/dayServices.ts`;
las páginas, `/api/day-service`, el correo de oferta del día siguiente
(`src/lib/dayOfferEmail.ts`) y llms.txt los leen de ahí. El precio nunca
llega del navegador. Se reserva con la misma regla de los traslados (antes
del mediodía de Costa Rica para el día siguiente) y `/api/powertranz/start`
vuelve a comprobar la fecha al pagar. Grupos de 6 o más se cotizan por
WhatsApp. Los mismos productos existen en Can't Wait Travel
(`cwt-web/reservas-app/src/lib/day-services.ts`): un cambio de precio va en
los dos.

El bloque «¿Necesitas la van todo el día?» (`DayServicesTeaser`) enlaza los
dos días desde la portada, la lista de precios, las preguntas frecuentes y
las páginas de ruta que salen o llegan a La Fortuna o a una playa de
recogida de Las Catalinas (`dayServicesForRoute`). Las preguntas del chofer
por un día (parqueo incluido, el chofer espera en cada parada, sin límite
de kilómetros dentro de la zona, más de 10 horas y dos días o más se
cotizan por WhatsApp), el «día de ejemplo» y el texto con que abre el
WhatsApp de cada página viven en `src/i18n/dayServices.ts`, y llms-full.txt
los copia de ahí. No se publica tarifa de hora extra ni descuento por
varios días: se cotizan conversando. (Regla del dueño, 14-12-2026.)

## Tour privado en La Fortuna por correo o WhatsApp: fórmula provisional

Al cotizar a mano un tour privado de día completo en La Fortuna, el precio
es el día completo (US$250), más US$100 del naturalista, más las entradas.
Se ofrece en dos opciones, con la catarata de La Fortuna y sin ella. (Regla
del dueño, 28-12-2026: «son 250 más el naturalista 100 de ese día porque
Julio lo estará, más las entradas» y «ambos tours, uno con y sin catarata»,
al cotizar volcán y puentes colgantes para el 21-02-2027.)
Queda pendiente: el dueño dijo «mañana vemos bien lo de los tours». La tabla
`tours` y el sitio de Can't Wait siguen con US$220 fijos más un monto por
persona (US$376 para dos en volcán y puentes), que no calza con esta fórmula.
La catarata suma US$50 por persona sobre el tour sin ella (dueño,
28-12-2026: «súmale 50 más cada uno por la catarata»).
Interpretación del asistente, no dicha por el dueño: mientras él no fije las
demás entradas, se usan los montos por persona de la tabla `tours`, que
incluyen el almuerzo (US$78 en volcán y puentes).
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Paradas del traslado: almuerzo y parada rápida

Una parada de pago que el cliente agrega por traslado al reservar, y una
parada rápida que va incluida (regla del dueño, 12-12-2026):

- Parada para almorzar: cerca de hora y media en un restaurante local sobre
  la ruta, US$45 por traslado; la comida la paga el cliente en el
  restaurante. Con 3 traslados privados o más en la misma reserva sale
  gratis en cada traslado que la tenga. Los días completos no cuentan para
  los 3; un traslado cuya ruta no la ofrece sí cuenta.
- No se ofrece en los trayectos cortos entre el aeropuerto de Liberia (LIR)
  y las playas cercanas de Guanacaste, de Costa Elena a Hacienda Pinilla, en
  ninguno de los dos sentidos. Sí se ofrece entre LIR y Sámara, Nosara y la
  península de Nicoya, y en todas las demás rutas.
- Parada rápida: unos 15 minutos en un supermercado, un cajero o un baño. Va
  incluida en todo traslado, sin costo.
- La parada larga en supermercado (US$20, hasta 1 hora, llegadas de LIR a
  la playa) ya no se vende: el dueño la quitó del sistema el 20-12-2026.
  Ningún texto la ofrece y el servidor descarta la marca si un carrito viejo
  todavía la trae. Si un cliente necesita más tiempo en el supermercado, se
  conversa por WhatsApp.

Precios, duración, las listas de destinos y la aritmética viven solo en
`src/lib/lunchStop.ts`; los textos, en `src/i18n/stops.ts`. El navegador solo
dice qué traslados llevan parada: el servidor (`repriceTrips`) descarta la
que la ruta no ofrece y suma el cargo al total. En el panel, la parada va en
las notas del tramo (la instrucción para el chofer y una línea «Interno:»
con lo cobrado) y `price_usd` incluye el cargo, de modo que los tramos suman
lo cobrado. La misma regla existe en Can't Wait Travel
(`cwt-web/reservas-app/src/lib/lunch-stop-perk.ts`): un cambio va en los dos.

Cuando la parada para almorzar sale gratis, el cliente lo tiene que leer
(regla del dueño, 12-12-2026): el correo de confirmación, la página de
confirmación después del pago y el correo «paso a paso» dicen en verde,
en cada tramo, «✓ Sin costo: tu reserva tiene 3 traslados o más». En el
total, la parada conserva su precio de lista (US$45 por tramo) y una sola
línea la descuenta («Parada para almorzar gratis (3 traslados o más)
−$135»), de modo que el total es lo cobrado.

Lo que leen las IA y los clientes va escrito como consejo, no solo como
regla (regla del dueño, 12-12-2026): quien tenga varios traslados gana la
parada gratis si los reserva todos juntos con nosotros. El consejo
(`BOOK_TOGETHER_TIP`), la pregunta «¿Hay precio de paquete si reservo varios
traslados?» y la guía para asistentes (`stopsAssistantGuidance`) viven en
`src/i18n/stops.ts` y salen en llms.txt, llms-full.txt, la página de
precios, las preguntas frecuentes y las páginas de ruta; el carrito y el
pago lo recuerdan con 1 o 2 traslados. Se dice con sus límites (la comida
se paga en el restaurante, los trayectos cortos LIR ↔ playa no la tienen) y
sin afirmar nada que no podamos mostrar: nada de «recomendados por las IA»
ni cifras inventadas.

Los cambios de fecha, hora o lugar de recogida son gratis hasta 48 horas
antes de la recogida, nunca 24: así debe decirlo todo texto del sitio.

# Sillas para niños: se cobran

Las sillas dejaron de ir incluidas (regla del dueño, 25-12-2026). Son un
extra opcional que el cliente escoge al reservar:

- Silla para bebé (nido): US$10. Silla para niño: US$10. Booster: US$7.
- Se cobra por silla y por traslado; un día completo cuenta como un
  traslado. No tienen descuento ni salen gratis con 3 traslados: esa regla
  es solo de la parada para almorzar.
- El cliente decide: pide las nuestras o trae las suyas, sin costo. Nunca
  van marcadas de antemano ni se cobran más sillas que niños.
- Ningún texto del sitio, del blog, de las preguntas frecuentes ni de un
  mensaje dice que las sillas son gratis o que van incluidas. Al cotizar por
  WhatsApp o correo a una familia con niños, se ofrecen con su precio.
- Las sillas son del proveedor que opera el tramo: se le pagan US$5 por
  silla y por traslado, sea nido, silla o booster, aparte de su neto. Ese
  monto es interno: ningún texto para el cliente lo menciona.
  Interpretación del asistente, no dicha por el dueño: si el tramo lo opera
  nuestro chofer, no se le paga a nadie por las sillas.
- Las reservas hechas antes del 25-12-2026 conservan sus sillas sin costo.
- Edades de guía: nido hasta unos 12 meses, silla de 1 a 4 años, booster de
  4 a 11. No obligan: el cliente escoge la silla.

Precios y aritmética viven solo en `src/lib/childSeats.ts`; los textos, en
`src/i18n/childSeats.ts`. El navegador solo dice cuántas de cada tipo: el
servidor (`repriceTrips` y `/api/bookings`) limpia el pedido y suma el
cargo. En el panel, cada tramo lleva en las notas «Sillas: 1 silla, 2
boosters» y «Interno: sillas cobradas, US$24; al proveedor US$15», y tres
columnas de `admin_bookings`: `child_seats` (el pedido), `child_seats_usd`
(lo cobrado al cliente, que ya va dentro de `price_usd`) y
`child_seats_cost_usd` (lo que se le paga al proveedor, que se suma a su
neto). Un tramo con niños y sin sillas dice «Niños sin sillas pedidas: traen
las suyas». La copia interna de cada reserva lo avisa arriba, en español:
«🪑 Sillas pedidas…» mientras no se haya cobrado y «🪑 Sillas cobradas… Al
proveedor se le pagan US$15 (US$5 por silla)» cuando ya se pagó.

Al sacar el pago a proveedores de un día, a cada servicio se le suma
`child_seats_cost_usd`.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Correos automáticos al cliente

Los dos sitios escriben al cliente con el mismo ritmo (regla del dueño,
10-12-2026): lo que existe en Can't Wait Travel existe aquí.

- Al pagar: confirmación con el comprobante (`src/lib/bookingEmails.ts`).
- Cuando la reserva queda pagada: el viaje paso a paso
  (`src/lib/howItWorksEmail.ts`). Nunca sale a una reserva sin pagar ni
  junto al correo de «booking received»: el cliente lo lee como una
  confirmación. (Regla del dueño, 01-01-2027: «no podemos enviar el step by
  step si no está pago», tras dos clientes que al recibirlo preguntaron si
  su pago había pasado.) Lo envía `/api/cron/how-it-works`, que una tarea de
  la base (`how-it-works-ruta`) llama cada 20 minutos: busca las reservas de
  la web que el panel muestra pagadas, por la pasarela o por un Compra Click
  registrado a mano, y que no lo han recibido, y marca
  `admin_bookings.how_it_works_sent_at`. Es un correo por reserva, con la
  fecha y la hora que tiene el panel ese día; `?dry=1` dice a cuáles les
  saldría, sin enviar ni marcar. La regla vive en `src/lib/howItWorksDue.ts`
  (misma que `cwt-web/reservas-app/src/lib/how-it-works-due.ts`: un cambio
  va en los dos).
  Interpretación del asistente, no dicha por el dueño: también lo recibe una
  reserva metida a mano que se paga con su enlace de pago del panel; una
  reserva a mano sin enlace no lo recibe, como antes; las reservas hechas
  antes del cambio quedaron marcadas como enviadas, porque lo recibieron al
  reservar.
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
- Después del último servicio: la solicitud de reseña en Google
  (`src/lib/reviewEmail.ts`, regla del dueño, 13-12-2026). Sale en la misma
  corrida diaria del recordatorio. Si el último servicio terminó en un
  aeropuerto, al día siguiente; si terminó en otro lugar, 4 días después y
  solo si no hay nada más reservado. Un correo por cliente, una sola vez.
  No sale a reservas de agencia, a quien todavía tiene un servicio con
  nosotros (se reconoce por correo, código de reserva o nombre, porque los
  tramos metidos a mano a veces no llevan correo), a quien ya tiene una
  reseña registrada como comisión del chofer (`driver_extras`, «Reseña en
  Google …») ni a una reserva cuyas notas digan «sin reseña». El correo es
  el mismo para todos, con un solo botón al perfil de Google: nunca se
  escoge a quién pedirle según cómo salió el viaje. La regla vive en
  `src/lib/reviewRequest.ts` (misma que
  `cwt-web/reservas-app/src/lib/review-request.ts`: un cambio va en los
  dos) y marca `admin_bookings.review_sent_at`.

Cuándo sale cada uno vive en `src/lib/followUps.ts` (misma tabla que
`cwt-web/reservas-app/src/lib/email-followups.ts`). El resumen de la mañana
para el dueño lo envía Can't Wait Travel e incluye los cobros de Ruta.

## Enlaces para pedir la reseña por WhatsApp

Cuando el dueño pide un mensaje para que un cliente deje su reseña, va el
enlace de la marca que le dio el servicio, solo en su propia línea (regla
del dueño, 16-12-2026):

- Ruta Pacífico: https://g.page/r/CV2kZh_WDs-BEBM/review
- Can't Wait Travel CR: https://g.page/r/CRBWUCYiOodJEBM/review

El mensaje es corto y pide la reseña sin condicionarla a cómo salió el
viaje. Antes de escribirlo se mira en el panel cuál marca atendió al
cliente (`admin_bookings.company`).

La misma lista está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Reseñas de Google en vivo

La portada y la página del aeropuerto de Liberia muestran «Lo que dicen los
viajeros» con las reseñas del perfil de Google (regla del dueño,
13-12-2026). Salen de la misma consulta que la calificación
(`src/lib/googleRating.ts`, Places API (New), una cada 6 horas) y las dibuja
`src/components/GoogleReviews.tsx`.

- Se muestra lo que Google devuelve (hasta cinco), en su orden y tal como
  las escribió cada autor. Nunca se escogen ni se esconden reseñas por sus
  estrellas (`src/lib/googleReviews.ts`).
- Cada reseña lleva el nombre y la foto de su autor, y un enlace para leerla
  en Google Maps; al pie va «Google Maps» y cómo están ordenadas. Son las
  condiciones de Google para mostrar sus reseñas.
- Sin `GOOGLE_PLACES_API_KEY`, o si Google no responde, la sección no se
  dibuja: nunca se muestran reseñas viejas ni escritas a mano.
- No tenemos local: la búsqueda pide también negocios de área de servicio
  (`includePureServiceAreaBusinesses`), o Google no devuelve el perfil.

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
- Cada servicio lleva su neto, para que el proveedor vea cuánto se le paga:
  el `operator_cost_usd` del panel, más las sillas (`child_seats_cost_usd`)
  cuando las lleva. (Regla del dueño, 28-12-2026: «Recuerda siempre sacar el
  neto de cada servicio para que el proveedor lo vea», tras tres mensajes
  que no lo traían.) Interpretación del asistente, no dicha por el dueño: al
  final va también el total del proveedor.

Al dar las ventas del día se suman también las reservas de agencias (por
ejemplo, Private Travel CR), el día en que se registran, aunque la
transferencia llegue después (regla del dueño, 12-12-2026).

También cuentan las ventas que el cliente paga en efectivo, por SINPE o por
transferencia, el día en que se cobran: toda venta cobrada es venta del día,
no solo la de tarjeta (regla del dueño, 17-12-2026).

Los pagos por Compra Click (los enlaces de pago del BAC, fuera de la web)
también son venta del día. Al recibirlos se suman al total del mes en el
panel («Compra Click del mes»), la reserva queda pagada con el recibo y la
autorización, su enlace de la web se marca pagado para que no se cobre dos
veces y el correo de confirmación se deja listo en el panel para que el
dueño lo envíe. El detalle está en `cwt-web/reservas-app/CLAUDE.md`; un
cambio va en los dos. (Regla del dueño, 18-12-2026.)

Si a un cliente no le pasa el pago de un enlace de Compra Click y el enlace
abre bien de nuestro lado, se le hacen dos enlaces más pequeños que sumen lo
mismo y se le pide que use solo esos. El enlace anterior se elimina en el
BAC, para que no se cobre dos veces, y se comprueba abriéndolo. (Caso del
29-12-2026: un enlace de US$975 no le pasaba a un cliente; con dos de US$500
y US$475 pagó en un minuto. El dueño: «bueno saberlo, ese es uno de los
problemas del Compra Click».) Interpretación del asistente, no dicha por el
dueño: la causa parece ser el monto; no se sabe desde qué cifra falla.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

## Pago a proveedores del día: un bloque por proveedor

Cuando el dueño pide el pago a proveedores de un día, va un bloque por
proveedor: sus viajes, cada uno con la empresa a la que pertenece (Ruta
Pacífico o Can't Wait Travel) y su neto, y al final el total de ese
proveedor. Cada bloque tiene que entrar en una captura de pantalla: el dueño
le toma la captura y con ella pasa el pago. No va una sola tabla con todos
los proveedores mezclados. (Regla del dueño, 29-12-2026: «necesito el
desglose del proveedor, listando los viajes y cada viaje a cuál de mis
empresas pertenece y luego el monto total, así yo puedo screenshot y luego
pasar el pago», tras un pago del día entregado en una sola tabla sin la
empresa.)
El bloque es una tabla con cuatro columnas, en este orden: Cliente, Ruta,
Empresa y Neto, y una última fila con el total del proveedor. La empresa va
en su propia columna («Ruta Pacífico» o «Can't Wait»), nunca pegada al
nombre del cliente ni dentro de un bloque de texto. (Regla del dueño,
30-12-2026: «¿Cuántas veces te he dicho que necesito el nombre de la empresa
a la que pertenece el servicio?», tras un pago del día entregado en bloques
de texto, con la empresa junto al nombre del cliente, donde no la vio.)
Interpretación del asistente, no dicha por el dueño: el neto de cada viaje
ya trae sumadas las sillas (`child_seats_cost_usd`), y lo que sigue sin
marcar de días anteriores va aparte, después de los bloques.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Notas del panel: lo interno empieza con «Interno:»

La nota de una reserva sale en la hoja de traslado que se le envía al
proveedor. Ahí solo va lo que el proveedor tiene que hacer: sillas, paradas,
equipaje, dónde esperar, el pin del lugar. Todo lo demás va en su propio
tramo de la nota, separado con « · » y empezando con «Interno:»: lo que
falta confirmar con el cliente, una hora sugerida, el historial de un cambio
(«Interno: hora cambió de 9:00 a 10:00, pedido por WhatsApp»), de dónde
salió un dato y lo cobrado. La hoja deja fuera esos tramos (`providerNote`
en `cwt-web/reservas-app/src/lib/admin/sheet-image.tsx`); sin el prefijo, el
proveedor los lee y se confunde. (Regla del dueño, 25-12-2026, tras una hoja
que decía «Hora sugerida 10:00 AM, por confirmar con el cliente».)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`): un cambio va en los dos.

## Cliente que no viajó: no se cancela, se marca «NO VIAJÓ:»

Cuando un cliente cancela dentro de las 48 horas o no llega, y el proveedor
puede cobrar una penalidad, la reserva no se pone como cancelada: una
cancelada sale del pago a proveedores. Queda como estaba, con su proveedor y
su neto, y la nota empieza con «NO VIAJÓ:» y una explicación corta («NO
VIAJÓ: el cliente canceló el mismo día; se le paga penalidad a Allan»). El
panel reconoce esa marca (`isNoShow` en
`cwt-web/reservas-app/src/lib/admin/ops.ts`): pinta la tarjeta de amarillo
en la lista, pone el aviso en la ficha y dice «penalidad por pagar» o
«penalidad pagada» donde va el pago al proveedor. El neto se deja en el
monto original hasta que el dueño diga cuánto cobró el proveedor. Lo demás
de la nota va como «Interno:», con «sin reseña» para que no salga la
solicitud de reseña. Al cliente se le escribe que su servicio quedó
cancelado. (Regla del dueño, 28-12-2026: «No puedes cancelarlo del todo
porque tal vez tenga que pagarle a Allan» y «ponlo como en otro colorcito,
como en amarillo», tras una cancelación el mismo día del servicio.)
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`): un cambio va en los dos.

# Reembolsos: siempre se registran

Todo reembolso a un cliente, total o parcial, se anota en la tabla
`booking_refunds` el mismo día en que se hace o se pide (regla del dueño,
23-12-2026, después de casi reclamarle al banco rebajas que eran reembolsos
nuestros):

- Qué se anota: marca, código de reserva, cliente, fecha, lo devuelto
  (`amount_usd`), lo retenido (`retained_usd`), el canal (`channel`:
  powertranz, compra_click, wetravel, sinpe, transferencia, efectivo u otro),
  el afiliado del BAC y el pago original (autorización o recibo). La reserva
  lleva además su nota de una línea en el panel.
- Cómo lo rebaja el banco: un reembolso de la pasarela web sale de una
  liquidación del mismo afiliado, unos dos días después y menos el 2,5 % de
  comisión (US$156.60 devueltos se ven como US$152.67 menos). Uno de Compra
  Click puede llegar como débito aparte, «PC07 COBRO DEVOL ****» y los
  últimos cuatro dígitos de la tarjeta.
- Al revisar un estado de cuenta se llenan `bank_date`, `bank_amount_usd` y
  `bank_reference` (el número de liquidación o la referencia del débito) del
  reembolso que corresponde.
- Antes de decir que al banco le falta dinero, se cruza cada diferencia con
  esta tabla. Solo lo que no calza con ningún reembolso se le pregunta al
  dueño, y él decide si se reclama.

Afiliados del BAC: 70611848 es la web de Can't Wait Travel, 70614359 la web
de Ruta Pacífico y 70569434 Compra Click. Las liquidaciones de la web llegan
a los dos días y las de Compra Click al día siguiente; lo cobrado después de
las 9 p. m. pasa a la liquidación siguiente. La mensualidad de comercio
electrónico es de US$56.50 por afiliado web.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Caja y cuenta de los choferes

Cada chofer propio lleva su caja y su cuenta aparte, y nada se mezcla. Julio
Céspedes es el de planta; Joaquín Larios lo cubre en sus días libres. (Regla
del dueño, 30-12-2026: «haz una caja aparte», al dejar a Joaquín del 31-12 al
02-01 con ₡20.000 por día más viáticos.)

- Caja: lo que el dueño deposita para gastos va en `driver_fund_deposits`,
  con el chofer en `driver` («Julio» o «Joaquín»). Lo que el chofer gasta va
  en `monthly_expenses` con `paid_from = 'caja_julio'` y su `driver`; ese
  valor quiere decir «de la caja del chofer», sea quien sea. El saldo es
  depósitos menos gastos de ese chofer.
- Extras y comisiones: `driver_extras`. Lo que el dueño ha dictado: reseña en
  Google ₡4.500 (`comision`), traslado extra ₡4.500 (`viaje`), dos viajes en
  el día ₡9.500 (`doble_viaje`), Discovery ₡9.500, full day ₡9.500 y full day
  con guiada ₡22.500. Un préstamo o un adelanto va como `otro`, en negativo,
  y se descuenta de los extras. Lo liquidado lleva `settled_at`.
- El salario va en `monthly_expenses` (Salarios, `paid_from = 'empresa'`),
  no en la caja.
- Antes de anotar un recibo o una reseña se revisa que no esté ya.
- El panel lo muestra en «Caja de Julio» (`/admin/julio`), con un botón por
  chofer, y el resumen de la mañana trae un renglón por caja.
- La hoja «Cuenta de Julio» que se le envía sale con
  `node scripts/cuenta-julio.js <datos.json> <salida.pdf>`, en
  `cwt-web/reservas-app`: extras,
  préstamos y caja de la quincena. Antes de entregarla se comprueba que los
  dos saldos sean los del panel.

Interpretación del asistente, no dicha por el dueño: los montos de los extras
son los que él ha ido dictando, no una tabla fija; un monto distinto se anota
como él lo diga.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Bitácora de la operación: se registra todo

El asistente lleva la operación como gerente general: todo lo que pasa en
las dos empresas queda registrado, para que una sesión nueva sepa en qué
estamos sin que el dueño lo repita. (Regla del dueño, 30-12-2026: «quiero
que registres todo para que tengas un conocimiento total de las empresas
[…] de todo lo que pasa, tú eres mi gerente general».)

- Lo que cambia en una reserva (hora, vuelo, lugar, conductor, teléfono,
  neto, pago) se anota en el panel en el momento, con su nota «Interno:»
  que dice qué cambió, quién lo dijo y cuándo.
- Además, cada hecho lleva una línea en la tabla `ops_log`, la bitácora:
  reservas nuevas, pagos, cambios, conductores, lo que dice un proveedor,
  cotizaciones, decisiones del dueño, saldos con proveedores o agencias y
  lo que queda pendiente. Un pendiente va con `status = 'abierto'` y se
  cierra (`status = 'cerrado'`, `closed_at = now()`) cuando se resuelve.
- Al empezar una sesión se lee la bitácora antes de responder: los
  pendientes abiertos y lo de los últimos días.
  `select * from ops_log where status = 'abierto' or log_date >= current_date - 3 order by log_date, id;`
- Las reglas siguen yendo a este archivo; la bitácora es para los hechos.
  Lo que no se pudo comprobar se anota como tal, con su fuente (`source`).

Columnas: `log_date`, `company` (cwt, ruta o ambas), `kind` (reserva, pago,
cambio, conductor, proveedor, cliente, decision, dato, pendiente o sitio),
`booking_code`, `subject`, `detail`, `source`, `status` y `closed_at`.
Interpretación del asistente, no dicha por el dueño: la tabla `ops_log` es
la forma escogida para cumplirlo; él pidió que se registre todo, no cómo.
La misma regla está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.

# Récords para superar

El dueño quiere tenerlos presentes para irlos superando (21-12-2026). Suman
las dos empresas. Cuando una cifra se supera, se actualiza aquí y se le dice.

- Mes con más trabajo, por fecha de servicio: diciembre de 2026, con 229
  servicios y US$52,007 en el panel al cierre del mes (noviembre: 127
  servicios, US$26,764).
- Mes con más ventas, por fecha de cobro: diciembre de 2026, US$60,517.00,
  que es el «Facturado en el mes» del panel (web US$30,092.00, Compra Click
  US$29,675.00, agencias US$500.00 y efectivo US$250.00). Noviembre:
  US$52,629.75.
- Día con más ventas: lunes 21-12-2026, US$6,548 en 9 reservas.

Las ventas se cuentan como las ventas del día: tarjeta en la web, Compra
Click, efectivo, SINPE, transferencia y agencias.
La misma lista está en Can't Wait Travel (`cwt-web/reservas-app/CLAUDE.md`):
un cambio va en los dos.
