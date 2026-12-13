-- ============================================================
-- Blog: "Landing at Liberia Airport (LIR)" arrival guide (EN + ES) for
-- rutapacifico.com. Already applied to the shared Supabase project on
-- 9 Dec 2026; this file is the record. Idempotent: keyed by slug.
--
-- Facts checked on 9 Dec 2026: 1.97 M passengers in 2025 and Q1 2026
-- record (Delfino, Tico Times); 14,967-passenger record day on 21 Mar 2026
-- and 14,000+ on peak Saturdays this season (La Republica, Coriport);
-- 14 airlines / 31 destinations and the new winter routes (La Nacion);
-- entry rules (visitcostarica.com, gov.uk); customs form dropped in 2019
-- and exit tax inside the ticket (Tico Times); Monex rate of 442 colones
-- on 3 Dec 2026 (El Observador); PURA Lounge (Tico Times, 30 Jul 2026).
-- Transfer fares are the live routes-table prices (base tier = 1 to 5
-- passengers). Wait times are our own estimate, in line with the
-- /liberia-airport-shuttle page.
-- ============================================================

insert into public.blog_posts_ruta_pacifico
  (slug, title, excerpt, content_md, cover_image_url, cover_image_alt,
   category, tags, faqs, author, published, published_at, updated_at,
   title_es, excerpt_es, content_md_es, faqs_es, cover_image_alt_es)
values (
  'liberia-airport-arrival-guide-immigration-customs-pickup',
  'Landing at Liberia Airport (LIR): Immigration, Customs, Cash, SIM Cards and Finding Your Driver (2027 Guide)',
  'What happens between the plane door and your ride at Liberia Airport (LIR) in the 2026-2027 high season: how long immigration takes and when it is slowest, what customs checks, whether you need colones or a SIM card, where drivers wait, and what each beach costs by private transfer.',
  $md$Most days you are out of Liberia Airport (LIR) 20 to 30 minutes after the plane door opens. In high season, from December to April, when several flights from the United States and Canada land between about 11 a.m. and 3 p.m., allow 45 minutes to an hour, and up to an hour and a half on the Saturdays around Christmas, New Year and Easter. The order is always the same: immigration, baggage claim, a customs X-ray, and the exit doors, where drivers wait outside with name signs. You need no visa or arrival fee with a US, Canadian, UK or EU passport, no form to fill in, and no colones to get to your hotel.

We are based in Liberia, fifteen minutes from the terminal, and meet flights here every day. This is the arrival as our drivers see it, step by step.

## Quick facts

| | |
| --- | --- |
| Airport | Daniel Oduber Quirós International (LIR), branded Guanacaste Airport since 2021 |
| Where | About 12 km west of Liberia, Guanacaste |
| Terminal | One international terminal, opened in 2012 |
| Plane door to curb | 20–30 min on a quiet day; 45–60 min at peak hours in high season |
| Slowest window | Fridays to Mondays, about 11 a.m. to 3 p.m., December to April; Saturday is the busiest day |
| Forms | None for immigration; no customs form for most travellers |
| Stay granted | Up to 180 days for US, Canadian, UK and EU passports, at the officer's discretion |
| Arrival fee | None. The $29 departure tax is already in your airline ticket |
| Cash | ATM and exchange counter in the terminal; US dollars are accepted all over Guanacaste |
| Nearest beaches | Playas del Coco, Playa Hermosa and Papagayo, about 25 to 30 minutes |
| Private transfer | From $105 per vehicle for 1–5 passengers, taxes included |

## Why this season is busier than the last

LIR handled 1.97 million passengers in 2025 and set its one-day record on 21 March 2026, with 14,967 people through the terminal. For the season that runs from December 2026 to April 2027 the airport operator expects more than 14,000 passengers on peak Saturdays. Fourteen airlines fly here this winter from 31 cities, with new routes from Washington Dulles (United), New York JFK (Delta), Nashville (Southwest) and Vancouver (Air Canada).

The terminal has been growing with the traffic: a larger boarding hall and a longer baggage carousel this year, and new jet bridges due in 2027. It is still a small airport with one arrivals hall, which is why the hour you land matters more than anything else on this page.

## Step 1: Immigration

You walk from the plane into the immigration hall. There is nothing to fill in. Have these ready:

- **Passport**, valid for the length of your stay. Costa Rica does not ask US, Canadian, UK or EU visitors for six months of validity, but check your airline's own rule.
- **Return or onward ticket.** The airline checks it when you board, and the officer may ask again.
- **The name of your hotel** or the address where you are staying.

The officer stamps the passport and writes the number of days you may stay: up to 180 for those passports, at the officer's discretion. Look at the number before you leave the desk. A yellow fever certificate is only required if you arrive from a risk country in South America or Africa, not from North America or Europe.

**How long it takes.** A single flight usually clears in about 20 minutes. Three full flights landing in the same half hour do not. If you can choose, a flight that lands before 11 a.m. or after 3 p.m. is the easiest way to skip the queue.

## Step 2: Baggage claim

The carousels are in the next room. This is also where you will find the ATM and the currency exchange counter; more on both below.

## Step 3: Customs

Every bag, hand luggage included, goes through an X-ray on the way out. The paper customs form was dropped for most travellers in 2019; if your crew hands one out, fill it in, otherwise there is nothing to complete.

- Declare cash or instruments worth US$10,000 or more.
- Fresh fruit, vegetables, meat, dairy, plants and seeds are taken away. Packaged snacks are fine.

## Step 4: The exit doors and your driver

After the X-ray you walk out of the building. Drivers are not allowed inside the terminal, so everyone with a name sign is standing outside the doors.

![Ruta Pacifico private transfer van waiting at the curb outside the Liberia Airport (LIR) terminal, Guanacaste](https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/render/image/public/Ruta%20Pacifico/Terminal%20moderno%20con%20furgoneta%20plateada.png?width=1400&height=788&quality=78)

If you booked with us, walk past the taxi line. Your driver is there with a Ruta Pacifico sign and your name on it. We follow the flight by its number, so an early landing or a two-hour delay changes nothing and costs nothing. If you do not see the sign, send a WhatsApp to +506 7080-5578 and we will point you to each other within a minute. The terminal has free Wi-Fi for exactly that.

## Do you need colones?

Not to leave the airport. Dollars are accepted in hotels, restaurants, tours and supermarkets across Guanacaste, and cards work almost everywhere. Colones are useful for small sodas, buses, tips and park entrances.

- **Skip the exchange counter.** The rate is poor. Use the ATM in the terminal or one in Liberia.
- **The colón is strong right now.** The dollar traded at about ₡442 in early December 2026, against roughly ₡497 at the start of the year. A price in colones costs you more dollars than it did a year ago, so paying in dollars where both prices are posted is often the better deal.
- **We stop on the way.** A quick stop of about 15 minutes in Liberia, at an ATM or a supermarket, is part of every transfer. Tell the driver when you get in.

## SIM cards and Wi-Fi

The simplest option is an eSIM installed before you fly, so the phone works when you land. A Claro shop is listed in the terminal, but its hours vary and it can be closed when late flights arrive, so do not depend on it. The terminal Wi-Fi is free, and our vans have WiFi on board.

## Ways to leave the airport

| Option | How it works at LIR | Worth knowing |
| --- | --- | --- |
| Private transfer | Driver waits outside the doors with your name; van leaves when you are ready | One price per vehicle, fixed before you land; flight tracked; child seats included |
| Official airport taxi | Orange taxis at the stand outside arrivals | Agree the fare before you get in; no child seats |
| Rental car | A few desks in the terminal; most agencies are off-site and collect you by shuttle | Allow up to an hour for the shuttle and the paperwork |
| Shared shuttle | Fixed departure times to the main beach towns | You wait for the other passengers and stop at their hotels |
| Uber | Unreliable at the terminal | See [Uber in Guanacaste](/blog/uber-in-guanacaste-costa-rica) before you count on it |
| Public bus | Runs to Liberia town, not to the beaches | Only practical with a backpack and time to spare |

All five ways to reach Tamarindo are compared with prices in [Liberia Airport to Tamarindo](/blog/liberia-airport-to-tamarindo), and whether a car is worth it for your trip in [Do you need a rental car in Guanacaste?](/blog/do-you-need-a-rental-car-in-guanacaste).

## What a private transfer costs from LIR

Prices are per vehicle, not per person, in US dollars, with the 13% VAT, fuel, tolls, WiFi, bottled water and child seats included. Nothing is paid at pickup.

| Destination | Drive from LIR | 1–5 passengers | 6–9 passengers |
| --- | --- | --- | --- |
| [Playas del Coco](/private-shuttle/lir-liberia-int-airport-to-playas-del-coco-guanacaste) / Playa Hermosa | About 25–30 min | $105 | $130 |
| [Papagayo Peninsula](/private-shuttle/lir-liberia-int-airport-to-papagayo-peninsula-guanacaste) | About 30 min | $105 | $130 |
| [Tamarindo](/private-shuttle/lir-liberia-int-airport-to-tamarindo-guanacaste) | About 1 hour | $130 | $165 |
| Flamingo / Conchal / Las Catalinas | About 1 hour | $130 | $165 |
| Sámara / Playa Carrillo | About 2 hours | $210 | $250 |
| [Nosara](/private-shuttle/lir-liberia-int-airport-to-nosara-playa-guiones-area) | About 2 hours | $235 | $275 |
| [La Fortuna / Arenal](/private-shuttle/lir-liberia-int-airport-to-la-fortuna-arenal) | About 3 hours | $209 | $295 |
| Monteverde | About 3 hours | $235 | $290 |

Every route and van size is on the [price list](/prices), and real drive times to each beach, with road conditions, are in [driving times from Liberia Airport](/blog/guanacaste-driving-times-from-liberia-airport).

![Private transfer van parked above the Pacific on the Papagayo Peninsula, Guanacaste](https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Fotos/buseta-papagayo.webp)

## Five things our drivers would tell you

- **Land before 11 or after 3 if you can.** Same airport, a much shorter queue.
- **Sit near the front of the plane.** The first people off the plane are the first in the immigration line.
- **Do not hand your bags to anyone you did not book.** Porters and touts work the exit. Your driver has your name on a sign.
- **Buy groceries in Liberia.** Supermarkets there are bigger and cheaper than at the beach. The quick stop is included; if you need more time, add the supermarket stop when you book: for $20 you can stay up to 1 hour.
- **It is hot.** Liberia afternoons average 33 °C in January and get hotter until April. Water is waiting in the van.

## Flying home from LIR

- **Be at the terminal three hours before an international flight in high season.** Check-in and security queues build when the midday flights leave together.
- **Work back from there.** From Tamarindo, Flamingo or Conchal that means leaving the hotel about four hours before departure; from Coco or Papagayo, about three and a half; from Nosara or Sámara, five.
- **The departure tax is already paid** in your ticket.
- **There is a new lounge.** The PURA Lounge opened in July 2026 on the departures level, open 9 a.m. to 5 p.m., with entry by Priority Pass, LoungeKey or a day pass.

## Booking

The [Liberia Airport shuttle page](/liberia-airport-shuttle) lists every route from LIR with today's price, and a booking takes a couple of minutes. Changes are free up to 48 hours before pickup. If your hotel is not on the list, write to us on WhatsApp and one of the drivers will answer.

![A white-sand Guanacaste beach in the dry season, less than an hour from Liberia Airport](https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Ruta%20Pacifico/guanacaste-beach.webp)
$md$,
  'https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Fotos/aeropuerto-LIR-guanacaste.webp',
  'Aerial view of Liberia International Airport (LIR), Guanacaste, Costa Rica',
  'getting-around',
  array['liberia airport arrival guide', 'liberia airport immigration wait time', 'liberia airport customs', 'LIR airport costa rica', 'guanacaste airport arrivals', 'daniel oduber airport', 'liberia airport sim card', 'liberia airport atm', 'liberia airport shuttle', 'liberia airport to tamarindo'],
  $j$[
  {
    "a": "On a quiet day, 20 to 30 minutes from the plane door to the exit. In high season (December to April), when several US and Canadian flights land between about 11 a.m. and 3 p.m., allow 45 minutes to an hour, and up to an hour and a half on the Saturdays around Christmas, New Year and Easter.",
    "q": "How long does it take to get through immigration and customs at Liberia Airport?"
  },
  {
    "a": "No. There is no immigration form, and the paper customs form was dropped for most travellers in 2019. If your airline crew hands one out, fill it in; otherwise you only show your passport and your return or onward ticket.",
    "q": "Do I need to fill in a form to enter Costa Rica at Liberia Airport?"
  },
  {
    "a": "Visitors with US, Canadian, UK and EU passports can be granted up to 180 days without a visa. The immigration officer decides the number and writes it in the entry stamp, so check it before you leave the desk. The passport must be valid for the length of your stay, and you need a return or onward ticket.",
    "q": "How long can I stay in Costa Rica as a tourist?"
  },
  {
    "a": "Outside the arrivals doors. Drivers are not allowed inside the terminal, so they wait just past the exit with name signs. Ruta Pacifico drivers stand past the taxi line with a Ruta Pacifico sign and your name. If you do not see it, message +506 7080-5578 on WhatsApp using the terminal's free Wi-Fi.",
    "q": "Where do I meet my driver at Liberia Airport?"
  },
  {
    "a": "Yes, both are in the terminal. Use the ATM and skip the exchange counter, which gives a poor rate. You do not need colones to leave the airport: US dollars and cards are accepted across Guanacaste. In early December 2026 the dollar traded at about 442 colones.",
    "q": "Is there an ATM or currency exchange at Liberia Airport?"
  },
  {
    "a": "A Claro shop is listed in the terminal, but its hours vary and it can be closed for late arrivals. The reliable option is an eSIM installed before you fly. The terminal has free Wi-Fi, which is enough to message your driver.",
    "q": "Can I buy a SIM card at Liberia Airport?"
  },
  {
    "a": "Uber is unreliable at the terminal and you should not plan your arrival around it. The dependable options are a pre-booked private transfer, an official orange airport taxi with the fare agreed in advance, a shared shuttle or a rental car.",
    "q": "Is there Uber at Liberia Airport?"
  },
  {
    "a": "Ruta Pacifico charges a fixed $130 per vehicle for 1 to 5 passengers and $165 for 6 to 9, with taxes, flight tracking, child seats, WiFi and one quick grocery or ATM stop included. The drive takes about an hour. Playas del Coco and Papagayo are $105 and about 25 to 30 minutes.",
    "q": "How much is a private transfer from Liberia Airport to Tamarindo?"
  },
  {
    "a": "December to April, Fridays to Mondays, between about 11 a.m. and 3 p.m. Saturday is the busiest day: the airport operator expects more than 14,000 passengers on peak Saturdays between December 2026 and April 2027. The one-day record is 14,967 passengers, set on 21 March 2026.",
    "q": "What is the busiest time at Liberia Airport?"
  },
  {
    "a": "Three hours before an international flight in high season. From Tamarindo, Flamingo or Conchal that means leaving your hotel about four hours before departure. The $29 departure tax is already included in airline tickets.",
    "q": "How early should I get to Liberia Airport for my flight home?"
  }
]$j$::jsonb,
  'Ruta Pacifico Team',
  true, '2026-12-09T20:08:16.711202+00:00', now(),
  'Llegar al Aeropuerto de Liberia (LIR): migración, aduana, efectivo, chip y dónde te espera tu chofer (guía 2027)',
  'Qué pasa entre la puerta del avión y tu traslado en el Aeropuerto de Liberia (LIR) en la temporada alta 2026-2027: cuánto tarda migración y a qué hora es más lenta, qué revisa aduana, si necesitas colones o un chip, dónde esperan los choferes y cuánto cuesta el traslado privado a cada playa.',
  $md$La mayoría de los días sales del Aeropuerto de Liberia (LIR) entre 20 y 30 minutos después de que se abre la puerta del avión. En temporada alta, de diciembre a abril, cuando varios vuelos de Estados Unidos y Canadá aterrizan entre las 11 a. m. y las 3 p. m., calcula de 45 minutos a una hora, y hasta hora y media los sábados cercanos a Navidad, Año Nuevo y Semana Santa. El orden siempre es el mismo: migración, entrega de equipaje, rayos X de aduana y las puertas de salida, donde los choferes esperan afuera con rótulos. Con pasaporte de Estados Unidos, Canadá, Reino Unido o la Unión Europea no necesitas visa ni pagas nada al llegar, no hay formularios que llenar y no necesitas colones para llegar a tu hotel.

Estamos en Liberia, a quince minutos de la terminal, y recibimos vuelos aquí todos los días. Así es la llegada tal como la ven nuestros choferes, paso a paso.

## Datos rápidos

| | |
| --- | --- |
| Aeropuerto | Internacional Daniel Oduber Quirós (LIR), con la marca Guanacaste Aeropuerto desde 2021 |
| Dónde | A unos 12 km al oeste de Liberia, Guanacaste |
| Terminal | Una terminal internacional, abierta en 2012 |
| De la puerta del avión a la calle | 20–30 min en un día tranquilo; 45–60 min en horas pico de temporada alta |
| Horario más lento | De viernes a lunes, de 11 a. m. a 3 p. m., de diciembre a abril; el sábado es el día más cargado |
| Formularios | Ninguno en migración; sin formulario de aduana para la mayoría de los viajeros |
| Estadía autorizada | Hasta 180 días con pasaporte de EE. UU., Canadá, Reino Unido o la UE, a criterio del oficial |
| Costo de entrada | Ninguno. El impuesto de salida de $29 ya viene en el boleto aéreo |
| Efectivo | Cajero automático y casa de cambio en la terminal; en todo Guanacaste aceptan dólares |
| Playas más cercanas | Playas del Coco, Playa Hermosa y Papagayo, a unos 25 a 30 minutos |
| Traslado privado | Desde $105 por vehículo para 1 a 5 pasajeros, impuestos incluidos |

## Por qué esta temporada viene más cargada que la anterior

LIR movió 1,97 millones de pasajeros en 2025 y marcó su récord de un solo día el 21 de marzo de 2026, con 14.967 personas en la terminal. Para la temporada de diciembre de 2026 a abril de 2027, el operador del aeropuerto espera más de 14.000 pasajeros en los sábados pico. Este invierno vuelan aquí catorce aerolíneas desde 31 ciudades, con rutas nuevas desde Washington Dulles (United), Nueva York JFK (Delta), Nashville (Southwest) y Vancouver (Air Canada).

La terminal ha ido creciendo con el tráfico: este año se amplió una sala de abordaje y se alargó una banda de equipaje, y en 2027 llegan puentes de abordaje nuevos. Sigue siendo un aeropuerto pequeño con una sola sala de llegadas, y por eso la hora a la que aterrizas pesa más que cualquier otra cosa de esta guía.

## Paso 1: Migración

Del avión caminas directo a la sala de migración. No hay nada que llenar. Ten a mano:

- **Pasaporte**, vigente durante toda tu estadía. Costa Rica no les pide seis meses de vigencia a los visitantes de EE. UU., Canadá, Reino Unido ni la UE, pero revisa la regla de tu aerolínea.
- **Boleto de regreso o de salida del país.** La aerolínea lo revisa al abordar y el oficial puede pedirlo otra vez.
- **El nombre de tu hotel** o la dirección donde te vas a quedar.

El oficial sella el pasaporte y anota los días que puedes quedarte: hasta 180 con esos pasaportes, a su criterio. Mira el número antes de irte de la ventanilla. El certificado de fiebre amarilla solo se exige si llegas desde un país de riesgo de Sudamérica o África, no desde Norteamérica ni Europa.

**Cuánto tarda.** Un vuelo solo suele pasar en unos 20 minutos. Tres vuelos llenos que aterrizan en la misma media hora, no. Si puedes escoger, un vuelo que llegue antes de las 11 a. m. o después de las 3 p. m. es la forma más fácil de evitar la fila.

## Paso 2: Equipaje

Las bandas están en la sala siguiente. Ahí mismo están el cajero automático y la casa de cambio; más abajo hablamos de los dos.

## Paso 3: Aduana

Todas las maletas, incluido el equipaje de mano, pasan por rayos X a la salida. El formulario de aduana en papel se eliminó para la mayoría de los viajeros en 2019; si la tripulación te da uno, llénalo, y si no, no hay nada que completar.

- Declara efectivo o valores por US$10.000 o más.
- Frutas y verduras frescas, carnes, lácteos, plantas y semillas se decomisan. Los snacks empacados pasan sin problema.

## Paso 4: Las puertas de salida y tu chofer

Después de los rayos X sales del edificio. Los choferes no pueden entrar a la terminal, así que todos los que tienen rótulo con un nombre están afuera de las puertas.

![Buseta de traslado privado de Ruta Pacifico esperando frente a la terminal del Aeropuerto de Liberia (LIR), Guanacaste](https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/render/image/public/Ruta%20Pacifico/Terminal%20moderno%20con%20furgoneta%20plateada.png?width=1400&height=788&quality=78)

Si reservaste con nosotros, pasa la fila de taxis. Tu chofer está ahí con un rótulo de Ruta Pacifico y tu nombre. Seguimos el vuelo por su número, así que llegar antes o con dos horas de atraso no cambia nada ni cuesta nada. Si no ves el rótulo, escríbenos por WhatsApp al +506 7080-5578 y en un minuto los ponemos en contacto. La terminal tiene Wi-Fi gratis justo para eso.

## ¿Necesitas colones?

Para salir del aeropuerto, no. En Guanacaste aceptan dólares en hoteles, restaurantes, tours y supermercados, y las tarjetas funcionan en casi todo lado. Los colones sirven para sodas pequeñas, buses, propinas y entradas a parques.

- **Evita la casa de cambio.** El tipo de cambio es malo. Usa el cajero de la terminal o uno en Liberia.
- **El colón está fuerte.** El dólar se negoció a unos ₡442 a inicios de diciembre de 2026, contra cerca de ₡497 al empezar el año. Un precio en colones te cuesta más dólares que hace un año, así que donde el precio esté en las dos monedas suele convenir pagar en dólares.
- **Paramos en el camino.** Una parada rápida de unos 15 minutos en Liberia, en un cajero o un supermercado, es parte de todos los traslados. Dile al chofer al subir.

## Chip de celular y Wi-Fi

Lo más simple es una eSIM instalada antes de volar, para que el teléfono funcione al aterrizar. En la terminal figura una tienda de Claro, pero su horario varía y puede estar cerrada cuando llegan los vuelos tardíos, así que no dependas de ella. El Wi-Fi de la terminal es gratis y nuestras busetas llevan WiFi a bordo.

## Formas de salir del aeropuerto

| Opción | Cómo funciona en LIR | Vale la pena saber |
| --- | --- | --- |
| Traslado privado | El chofer espera afuera con tu nombre; la buseta sale cuando estés listo | Un precio por vehículo, fijo antes de aterrizar; seguimiento de vuelo; sillas para niños incluidas |
| Taxi oficial del aeropuerto | Taxis anaranjados en la parada frente a llegadas | Acuerda la tarifa antes de subir; sin sillas para niños |
| Carro alquilado | Pocos mostradores en la terminal; la mayoría de las agencias están fuera y te recogen en microbús | Calcula hasta una hora entre el microbús y el papeleo |
| Shuttle compartido | Salidas a horas fijas hacia los principales pueblos de playa | Esperas a los demás pasajeros y paras en sus hoteles |
| Uber | Poco confiable en la terminal | Lee [Uber en Guanacaste](/blog/uber-in-guanacaste-costa-rica) antes de contar con él |
| Bus público | Va a Liberia centro, no a las playas | Solo práctico con mochila y tiempo de sobra |

Las cinco formas de llegar a Tamarindo están comparadas con precios en [del Aeropuerto de Liberia a Tamarindo](/blog/liberia-airport-to-tamarindo), y si te conviene un carro para tu viaje, en [¿hace falta alquilar carro en Guanacaste?](/blog/do-you-need-a-rental-car-in-guanacaste).

## Cuánto cuesta un traslado privado desde LIR

Los precios son por vehículo, no por persona, en dólares, con el 13% de IVA, combustible, peajes, WiFi, agua embotellada y sillas para niños incluidos. No se paga nada en la recogida.

| Destino | Viaje desde LIR | 1–5 pasajeros | 6–9 pasajeros |
| --- | --- | --- | --- |
| [Playas del Coco](/private-shuttle/lir-liberia-int-airport-to-playas-del-coco-guanacaste) / Playa Hermosa | Unos 25–30 min | $105 | $130 |
| [Península Papagayo](/private-shuttle/lir-liberia-int-airport-to-papagayo-peninsula-guanacaste) | Unos 30 min | $105 | $130 |
| [Tamarindo](/private-shuttle/lir-liberia-int-airport-to-tamarindo-guanacaste) | Cerca de 1 hora | $130 | $165 |
| Flamingo / Conchal / Las Catalinas | Cerca de 1 hora | $130 | $165 |
| Sámara / Playa Carrillo | Unas 2 horas | $210 | $250 |
| [Nosara](/private-shuttle/lir-liberia-int-airport-to-nosara-playa-guiones-area) | Unas 2 horas | $235 | $275 |
| [La Fortuna / Arenal](/private-shuttle/lir-liberia-int-airport-to-la-fortuna-arenal) | Unas 3 horas | $209 | $295 |
| Monteverde | Unas 3 horas | $235 | $290 |

Todas las rutas y tamaños de buseta están en la [lista de precios](/prices), y los tiempos reales a cada playa, con el estado de la carretera, en [tiempos de viaje desde el Aeropuerto de Liberia](/blog/guanacaste-driving-times-from-liberia-airport).

![Buseta de traslado privado estacionada frente al Pacífico en la Península Papagayo, Guanacaste](https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Fotos/buseta-papagayo.webp)

## Cinco cosas que te dirían nuestros choferes

- **Aterriza antes de las 11 o después de las 3 si puedes.** El mismo aeropuerto, una fila mucho más corta.
- **Siéntate adelante en el avión.** Los primeros en bajar son los primeros en la fila de migración.
- **No le entregues tus maletas a nadie que no hayas reservado.** En la salida hay maleteros y gente ofreciendo transporte. Tu chofer tiene tu nombre en un rótulo.
- **Compra el súper en Liberia.** Los supermercados son más grandes y baratos que en la playa. La parada rápida va incluida; si necesitas más tiempo, agrega la parada en supermercado al reservar: por $20 puedes quedarte hasta 1 hora.
- **Hace calor.** Las tardes de Liberia promedian 33 °C en enero y siguen subiendo hasta abril. En la buseta te espera agua.

## El vuelo de regreso desde LIR

- **Llega a la terminal tres horas antes de un vuelo internacional en temporada alta.** Las filas de chequeo y seguridad crecen cuando los vuelos del mediodía salen juntos.
- **Cuenta hacia atrás desde ahí.** Desde Tamarindo, Flamingo o Conchal significa salir del hotel unas cuatro horas antes del vuelo; desde el Coco o Papagayo, unas tres y media; desde Nosara o Sámara, cinco.
- **El impuesto de salida ya está pagado** en tu boleto.
- **Hay sala VIP nueva.** El PURA Lounge abrió en julio de 2026 en el nivel de salidas, de 9 a. m. a 5 p. m., con acceso por Priority Pass, LoungeKey o pase de día.

## Reserva

La [página del shuttle del Aeropuerto de Liberia](/liberia-airport-shuttle) tiene todas las rutas desde LIR con el precio de hoy, y reservar toma un par de minutos. Los cambios son gratis hasta 48 horas antes de la recogida. Si tu hotel no aparece en la lista, escríbenos por WhatsApp y te responde uno de los choferes.

![Playa de arena blanca en Guanacaste en época seca, a menos de una hora del Aeropuerto de Liberia](https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Ruta%20Pacifico/guanacaste-beach.webp)
$md$,
  $j$[
  {
    "a": "En un día tranquilo, de 20 a 30 minutos desde la puerta del avión hasta la salida. En temporada alta (diciembre a abril), cuando varios vuelos de Estados Unidos y Canadá aterrizan entre las 11 a. m. y las 3 p. m., calcula de 45 minutos a una hora, y hasta hora y media los sábados cercanos a Navidad, Año Nuevo y Semana Santa.",
    "q": "¿Cuánto se tarda en pasar migración y aduana en el Aeropuerto de Liberia?"
  },
  {
    "a": "No. No hay formulario de migración, y el formulario de aduana en papel se eliminó para la mayoría de los viajeros en 2019. Si la tripulación de tu vuelo entrega uno, llénalo; si no, solo presentas el pasaporte y el boleto de regreso o de salida.",
    "q": "¿Hay que llenar algún formulario para entrar a Costa Rica por el Aeropuerto de Liberia?"
  },
  {
    "a": "Con pasaporte de Estados Unidos, Canadá, Reino Unido o la Unión Europea te pueden autorizar hasta 180 días sin visa. El oficial de migración decide la cantidad y la anota en el sello de entrada, así que revísala antes de irte de la ventanilla. El pasaporte debe estar vigente durante toda la estadía y necesitas boleto de regreso o de salida.",
    "q": "¿Cuánto tiempo puedo quedarme en Costa Rica como turista?"
  },
  {
    "a": "Afuera de las puertas de llegadas. Los choferes no pueden entrar a la terminal, así que esperan justo después de la salida con rótulos. Los choferes de Ruta Pacifico están pasando la fila de taxis, con un rótulo de Ruta Pacifico y tu nombre. Si no lo ves, escribe por WhatsApp al +506 7080-5578 con el Wi-Fi gratis de la terminal.",
    "q": "¿Dónde me encuentro con mi chofer en el Aeropuerto de Liberia?"
  },
  {
    "a": "Sí, los dos están en la terminal. Usa el cajero y evita la casa de cambio, que da un tipo de cambio malo. No necesitas colones para salir del aeropuerto: en todo Guanacaste aceptan dólares y tarjetas. A inicios de diciembre de 2026 el dólar se negoció a unos 442 colones.",
    "q": "¿Hay cajero automático o casa de cambio en el Aeropuerto de Liberia?"
  },
  {
    "a": "En la terminal figura una tienda de Claro, pero su horario varía y puede estar cerrada para los vuelos tardíos. La opción segura es una eSIM instalada antes de volar. La terminal tiene Wi-Fi gratis, suficiente para escribirle a tu chofer.",
    "q": "¿Puedo comprar un chip de celular en el Aeropuerto de Liberia?"
  },
  {
    "a": "Uber es poco confiable en la terminal y no conviene planear la llegada contando con él. Las opciones seguras son un traslado privado reservado, un taxi oficial anaranjado del aeropuerto con la tarifa acordada de antemano, un shuttle compartido o un carro alquilado.",
    "q": "¿Hay Uber en el Aeropuerto de Liberia?"
  },
  {
    "a": "Ruta Pacifico cobra un precio fijo de $130 por vehículo para 1 a 5 pasajeros y $165 para 6 a 9, con impuestos, seguimiento de vuelo, sillas para niños, WiFi y una parada rápida en supermercado o cajero incluidos. El viaje dura cerca de una hora. Playas del Coco y Papagayo cuestan $105 y quedan a unos 25 a 30 minutos.",
    "q": "¿Cuánto cuesta un traslado privado del Aeropuerto de Liberia a Tamarindo?"
  },
  {
    "a": "De diciembre a abril, de viernes a lunes, entre las 11 a. m. y las 3 p. m. El sábado es el día más cargado: el operador del aeropuerto espera más de 14.000 pasajeros en los sábados pico entre diciembre de 2026 y abril de 2027. El récord de un día es de 14.967 pasajeros, el 21 de marzo de 2026.",
    "q": "¿Cuál es la hora más congestionada en el Aeropuerto de Liberia?"
  },
  {
    "a": "Tres horas antes de un vuelo internacional en temporada alta. Desde Tamarindo, Flamingo o Conchal eso significa salir del hotel unas cuatro horas antes del vuelo. El impuesto de salida de $29 ya viene incluido en los boletos aéreos.",
    "q": "¿Con cuánta anticipación debo llegar al Aeropuerto de Liberia para el vuelo de regreso?"
  }
]$j$::jsonb,
  'Vista aérea del Aeropuerto Internacional de Liberia (LIR), Guanacaste, Costa Rica'
)
on conflict (slug) do update set
  title = excluded.title, excerpt = excluded.excerpt, content_md = excluded.content_md,
  cover_image_url = excluded.cover_image_url, cover_image_alt = excluded.cover_image_alt,
  category = excluded.category, tags = excluded.tags, faqs = excluded.faqs,
  author = excluded.author, published = excluded.published, updated_at = now(),
  title_es = excluded.title_es, excerpt_es = excluded.excerpt_es,
  content_md_es = excluded.content_md_es, faqs_es = excluded.faqs_es,
  cover_image_alt_es = excluded.cover_image_alt_es;
