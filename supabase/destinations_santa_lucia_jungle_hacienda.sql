-- Santa Lucía Jungle Hacienda (Tárcoles): ficha de destino para rutapacifico.com
-- Solo esta fila (EN + ES). Idempotente: se puede correr varias veces.
-- Nivel 3: sus rutas quedan visibles para Google solo cuando el otro extremo
-- es de nivel 1 (SJO, LIR, La Fortuna, Monteverde y Manuel Antonio).
-- (Regla del dueño, 26-12-2026: rutas de aeropuerto visibles para Google.)

insert into public.destinations_ruta_pacifico
  (slug, name, short_name, region, tier, intro_md, arrival_md, tips_md, best_for)
values
('santa-lucia-jungle-hacienda-tarcoles', 'Santa Lucia Jungle Hacienda (Tarcoles)', 'Santa Lucía Jungle Hacienda', 'Central Pacific', 3, $md$Santa Lucía Jungle Hacienda is Marriott's Autograph Collection hotel in Tárcoles, on the Central Pacific: an 84-room retreat set in the forest next to Carara National Park, 3 km south of the park. Guests come for the jungle rather than a beach town: Carara's trails and scarlet macaws are minutes away, the crocodiles of the Tárcoles River are on the way in, and Jacó is about half an hour south.

At about an hour and a half from San José's airport (SJO), it works well as the first or last stop of a Costa Rica trip.$md$, $md$From SJO airport the transfer takes about 1.5 hours: the Route 27 toll highway to Orotina, then the coastal highway south, across the Tárcoles River and past Carara National Park. From Liberia Airport (LIR) allow 3 to 3.5 hours on the Pan-American Highway and the coastal highway. From Manuel Antonio it is about 2 hours north; from Monteverde, 2 to 2.5 hours. Your driver drops you at the hotel entrance.$md$, $md$- The Tárcoles River bridge, with its crocodiles, is on the way in from San José; ask your driver for the quick stop.
- Go to Carara National Park early: wildlife, scarlet macaws included, is most active in the first hours of the morning.
- The hotel sits in the forest, not on a beach; Herradura and Jacó are about half an hour south.
- Book the airport pickup for 4.5 hours before an international departure from SJO: 1.5 hours of driving plus 3 hours at the airport.$md$, array['Jungle resort', 'Carara & scarlet macaws', 'Close to SJO'])
on conflict (slug) do update set
  name = excluded.name, short_name = excluded.short_name, region = excluded.region,
  tier = excluded.tier, intro_md = excluded.intro_md, arrival_md = excluded.arrival_md,
  tips_md = excluded.tips_md, best_for = excluded.best_for, updated_at = now();

update public.destinations_ruta_pacifico set
  intro_md_es = $es$Santa Lucía Jungle Hacienda es el hotel de Autograph Collection, de Marriott, en Tárcoles, Pacífico Central: un refugio de 84 habitaciones en medio del bosque, junto al Parque Nacional Carara, 3 km al sur del parque. Aquí se viene por la selva más que por un pueblo de playa: los senderos de Carara y sus lapas rojas quedan a minutos, los cocodrilos del río Tárcoles están de camino y Jacó queda a una media hora al sur.

A cerca de hora y media del aeropuerto de San José (SJO), funciona bien como primera o última parada de un viaje por Costa Rica.$es$,
  arrival_md_es = $es$Desde el aeropuerto SJO el traslado toma aproximadamente 1.5 horas: la autopista de peaje Ruta 27 hasta Orotina y luego la Costanera hacia el sur, cruzando el río Tárcoles y pasando el Parque Nacional Carara. Desde el aeropuerto de Liberia (LIR) calcula de 3 a 3.5 horas por la Interamericana y la Costanera. Desde Manuel Antonio son unas 2 horas hacia el norte; desde Monteverde, de 2 a 2.5 horas. El chofer te deja en la entrada del hotel.$es$,
  tips_md_es = $es$- El puente del río Tárcoles, con sus cocodrilos, queda de camino desde San José; pídele al chofer la parada rápida.
- Ve temprano al Parque Nacional Carara: la fauna, lapas rojas incluidas, está más activa en las primeras horas de la mañana.
- El hotel está en el bosque, no sobre la playa; Herradura y Jacó quedan a una media hora al sur.
- Reserva la recogida hacia el aeropuerto 4,5 horas antes de un vuelo internacional desde SJO: 1,5 horas de camino más 3 horas en el aeropuerto.$es$,
  best_for_es = array['Resort en la selva','Carara y lapas rojas','Cerca de SJO'],
  image_alt_es = null
where slug = 'santa-lucia-jungle-hacienda-tarcoles';

-- Verificar:
-- select slug, name, tier, length(intro_md) as en, length(intro_md_es) as es
-- from public.destinations_ruta_pacifico where slug = 'santa-lucia-jungle-hacienda-tarcoles';
