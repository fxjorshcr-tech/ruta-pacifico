// The child seats (src/lib/childSeats.ts): an optional paid extra, per seat
// and per transfer. What a request is cleaned to, what a booking is charged,
// what the receipt prints, what the panel is told and what the owner reads.
// Run with `npm test` (Node's own test runner, no build step).
//
// src/lib/childSeats.ts imports nothing at runtime. The receipt and the copy
// live in src/i18n/, which imports through the "@/…" alias: the hook in
// aliasHooks.mjs resolves it, so those two files are loaded with import().

import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

import {
  CHILD_SEAT_AGES,
  CHILD_SEAT_KINDS,
  CHILD_SEAT_PRICES,
  bookingChildSeats,
  bookingChildSeatsCharge,
  childSeatsCharge,
  childSeatsPrice,
  countChildSeats,
  hasChildrenWithoutSeats,
  ownerChildSeatLines,
  panelChildSeatColumns,
  panelChildSeatList,
  panelChildSeatNotes,
  sanitizeChildSeats,
  tripChildSeats,
  withCleanChildSeats,
} from "../src/lib/childSeats.ts";
import {
  bookingTotal,
  isLunchStopFree,
  panelStopNotes,
  stopsBreakdown,
  tripAmount,
  withOfferedStops,
} from "../src/lib/lunchStop.ts";

register("./aliasHooks.mjs", import.meta.url);
const { receiptLines, receiptLinesFor } = await import("../src/i18n/stops.ts");
const { CHILD_SEATS, childSeatList, childSeatsFaq, childSeatsLlmsSection, tripSeatLine, withChildSeatsFaq, withPaidChildSeats } =
  await import("../src/i18n/childSeats.ts");

const LIR = "LIR - Liberia Int. Airport";
const FORTUNA = "La Fortuna (Arenal)";
const TAMARINDO = "Tamarindo (Guanacaste)";
const NOSARA = "Nosara (Playa Guiones Area)";

/** A cart item with only what the seats and the stops depend on. */
function trip(from, to, price, extra = {}) {
  return { from, to, price, ...extra };
}

/** A full-day service, as buildDayServiceBooking saves it: `price` is the day alone. */
function day(price, extra = {}) {
  return trip("La Fortuna (Arenal)", "Private driver for a day in La Fortuna", price, {
    dayService: "la-fortuna-driver",
    ...extra,
  });
}

const sum = (lines) => lines.reduce((acc, line) => acc + line.amount, 0);

test("the prices the owner set", () => {
  assert.deepEqual(CHILD_SEAT_PRICES, { infant: 10, seat: 10, booster: 7 });
  assert.deepEqual(CHILD_SEAT_KINDS, ["infant", "seat", "booster"]);
  assert.equal(CHILD_SEAT_AGES.infant.toMonths, 12);
  assert.deepEqual(CHILD_SEAT_AGES.seat, { fromYears: 1, toYears: 4 });
  assert.deepEqual(CHILD_SEAT_AGES.booster, { fromYears: 4, toYears: 11 });
});

test("a request is cleaned to whole numbers, never more seats than children", () => {
  assert.deepEqual(sanitizeChildSeats({ infant: 1, seat: 1, booster: 2 }, 4), { infant: 1, seat: 1, booster: 2 });
  // Missing kinds are 0; decimals are cut down.
  assert.deepEqual(sanitizeChildSeats({ booster: 2 }, 3), { infant: 0, seat: 0, booster: 2 });
  assert.deepEqual(sanitizeChildSeats({ seat: 1.9 }, 2), { infant: 0, seat: 1, booster: 0 });
  // Extra keys are dropped: only the three kinds are kept.
  assert.deepEqual(sanitizeChildSeats({ seat: 1, price: 0, free: true }, 1), { infant: 0, seat: 1, booster: 0 });
  // More seats than children: cut in the order infant, car seat, booster.
  assert.deepEqual(sanitizeChildSeats({ infant: 2, seat: 2, booster: 2 }, 3), { infant: 2, seat: 1, booster: 0 });
  assert.deepEqual(sanitizeChildSeats({ booster: 99 }, 2), { infant: 0, seat: 0, booster: 2 });
});

test("garbage is not a seat request", () => {
  for (const input of [null, undefined, "", "2", 3, true, [], [1, 1, 1], () => 1, {}, { infant: 0, seat: 0, booster: 0 }]) {
    assert.equal(sanitizeChildSeats(input, 3), undefined);
  }
  // Only real numbers above 0 count: no strings, negatives, NaN or Infinity.
  for (const value of ["1", "many", -1, NaN, Infinity, -Infinity, null, {}, [2], true]) {
    assert.equal(sanitizeChildSeats({ seat: value }, 3), undefined);
    assert.deepEqual(sanitizeChildSeats({ seat: value, booster: 1 }, 3), { infant: 0, seat: 0, booster: 1 });
  }
  // No children, no seats, whatever was sent. The children count is checked the same way.
  for (const children of [0, -2, "2", null, undefined, NaN, {}]) {
    assert.equal(sanitizeChildSeats({ seat: 1, booster: 1 }, children), undefined);
  }
  assert.deepEqual(sanitizeChildSeats({ seat: 2 }, 1.7), { infant: 0, seat: 1, booster: 0 });
});

test("the charge is per seat and per transfer, with no discount", () => {
  assert.equal(childSeatsPrice({ infant: 1, seat: 0, booster: 0 }), 10);
  assert.equal(childSeatsPrice({ infant: 0, seat: 1, booster: 0 }), 10);
  assert.equal(childSeatsPrice({ infant: 0, seat: 0, booster: 1 }), 7);
  assert.equal(childSeatsPrice({ infant: 1, seat: 1, booster: 2 }), 34);
  assert.equal(childSeatsPrice(undefined), 0);
  assert.equal(countChildSeats({ infant: 1, seat: 1, booster: 2 }), 4);
  assert.equal(countChildSeats(undefined), 0);

  const one = trip(LIR, FORTUNA, 219, { children: 3, childSeats: { seat: 1, booster: 2 } });
  assert.equal(childSeatsCharge(one), 24);
  assert.equal(tripAmount(one, [one]), 219 + 24);
  assert.equal(bookingTotal([one]), 219 + 24);

  // The same seats on every leg are charged on every leg, also with 3 transfers or more.
  const legs = [
    trip(LIR, TAMARINDO, 109, { children: 2, childSeats: { booster: 2 } }),
    trip(TAMARINDO, FORTUNA, 319, { children: 2, childSeats: { booster: 2 } }),
    trip(FORTUNA, LIR, 219, { children: 2, childSeats: { booster: 2 } }),
  ];
  assert.equal(isLunchStopFree(legs), true);
  assert.equal(bookingChildSeats(legs), 6);
  assert.equal(bookingChildSeatsCharge(legs), 42);
  assert.equal(bookingTotal(legs), 109 + 319 + 219 + 42);
});

test("a booking with no seat data is charged nothing for seats", () => {
  const old = [trip(LIR, FORTUNA, 219, { children: 2 }), trip(FORTUNA, LIR, 219)];
  assert.equal(bookingChildSeatsCharge(old), 0);
  assert.equal(bookingTotal(old), 438);
  assert.equal(tripAmount(old[0], old), 219);
  assert.equal(stopsBreakdown(old).childSeats, 0);
  assert.deepEqual(receiptLines(old), []);
  assert.equal(hasChildrenWithoutSeats(old[0]), true);
  assert.equal(hasChildrenWithoutSeats(old[1]), false);
});

test("what is stored is read through the same cleaning", () => {
  // Stored as the browser sent it: more seats than children, and a forged kind.
  const forged = trip(LIR, FORTUNA, 219, { children: 1, childSeats: { infant: 5, seat: "3", booster: -2, vip: 9 } });
  assert.deepEqual(tripChildSeats(forged), { infant: 1, seat: 0, booster: 0 });
  assert.equal(childSeatsCharge(forged), 10);
  assert.equal(bookingTotal([forged]), 229);
  // Seats on a trip without children are not seats.
  const noKids = trip(LIR, FORTUNA, 219, { children: 0, childSeats: { booster: 2 } });
  assert.equal(tripChildSeats(noKids), undefined);
  assert.equal(bookingTotal([noKids]), 219);
});

test("the server keeps only a clean request", () => {
  const clean = withCleanChildSeats(trip(LIR, FORTUNA, 219, { children: 2, childSeats: { seat: 9, booster: 1 }, notes: "x" }));
  assert.deepEqual(clean.childSeats, { infant: 0, seat: 2, booster: 0 });
  assert.equal(clean.notes, "x");
  assert.equal(clean.price, 219);
  for (const childSeats of [{ seat: 0 }, "2 boosters", null, [1], { booster: "2" }]) {
    assert.equal("childSeats" in withCleanChildSeats(trip(LIR, FORTUNA, 219, { children: 2, childSeats })), false);
  }
  assert.equal("childSeats" in withCleanChildSeats(trip(LIR, FORTUNA, 219, { childSeats: { seat: 1 } })), false);
  // The two server passes, stops and seats, do not undo each other.
  const both = withCleanChildSeats(
    withOfferedStops(trip(LIR, TAMARINDO, 109, { lunchStop: true, children: 1, childSeats: { booster: 4 } })),
  );
  assert.equal("lunchStop" in both, false);
  assert.deepEqual(both.childSeats, { infant: 0, seat: 0, booster: 1 });
  // It does not change the trip it was given.
  const original = trip(LIR, FORTUNA, 219, { children: 1, childSeats: { seat: 3 } });
  withCleanChildSeats(original);
  assert.deepEqual(original.childSeats, { seat: 3 });
});

test("totals, per-trip amounts and the breakdown always add up", () => {
  const carts = [
    // Seats only.
    [trip(LIR, TAMARINDO, 109, { children: 2, childSeats: { infant: 1, booster: 1 } })],
    // Seats and a paid lunch stop.
    [trip(LIR, FORTUNA, 219, { lunchStop: true, children: 3, childSeats: { seat: 1, booster: 2 } })],
    // Two transfers: the lunch stop is still paid.
    [
      trip(LIR, NOSARA, 189, { lunchStop: true, children: 1, childSeats: { infant: 1 } }),
      trip(NOSARA, LIR, 189, { lunchStop: true, children: 1 }),
    ],
    // Three transfers: the lunch stops ride free, the seats do not.
    [
      trip(LIR, NOSARA, 189, { lunchStop: true, children: 2, childSeats: { seat: 2 } }),
      trip(NOSARA, FORTUNA, 329, { lunchStop: true, children: 2, childSeats: { seat: 2 } }),
      trip(FORTUNA, LIR, 219.5, { lunchStop: true, children: 2, childSeats: { seat: 1, booster: 1 } }),
      day(250, { children: 2, childSeats: { booster: 2 } }),
    ],
    // No seats at all.
    [trip(LIR, FORTUNA, 219, { children: 2 }), trip(FORTUNA, LIR, 219)],
  ];
  for (const trips of carts) {
    const b = stopsBreakdown(trips);
    const perTrip = trips.reduce((acc, t) => acc + tripAmount(t, trips), 0);
    assert.equal(Math.round(perTrip * 100), Math.round(bookingTotal(trips) * 100));
    assert.equal(b.total, bookingTotal(trips));
    assert.equal(b.childSeats, bookingChildSeats(trips));
    assert.equal(b.childSeatsCharge, bookingChildSeatsCharge(trips));
    assert.equal(
      Math.round((b.routes + b.lunchList - b.lunchDiscount + b.childSeatsCharge) * 100),
      Math.round(b.total * 100),
    );
  }
  // The free-lunch rule takes the lunch stops off and nothing else.
  const three = stopsBreakdown(carts[3]);
  assert.equal(three.lunchDiscount, 135);
  assert.equal(three.childSeatsCharge, 20 + 20 + 17 + 14);
  assert.equal(three.dayServices, 250);
  assert.equal(three.total, 189 + 329 + 219.5 + 250 + 71);
});

test("the receipt of a seats-only booking is not empty and adds up", () => {
  const trips = [trip(LIR, TAMARINDO, 109, { children: 2, childSeats: { infant: 1, booster: 1 } })];
  assert.deepEqual(receiptLines(trips, "en"), [
    { key: "routes", label: "Transfer", amount: 109 },
    { key: "seats", label: "Child seats × 2", amount: 17 },
  ]);
  assert.deepEqual(receiptLines(trips, "es"), [
    { key: "routes", label: "Traslado", amount: 109 },
    { key: "seats", label: "Sillas para niños × 2", amount: 17 },
  ]);
  // The lines are shown only when they add up to what was charged.
  assert.equal(receiptLinesFor(trips, 126).length, 2);
  assert.deepEqual(receiptLinesFor(trips, 109), []);
  const single = [trip(LIR, TAMARINDO, 109, { children: 1, childSeats: { booster: 1 } })];
  assert.equal(receiptLines(single).at(-1).label, "Child seat");
});

test("the receipt adds up with a lunch stop, paid or free", () => {
  const paid = [trip(LIR, FORTUNA, 219, { lunchStop: true, children: 3, childSeats: { seat: 1, booster: 2 } })];
  assert.deepEqual(receiptLines(paid).map((l) => [l.key, l.amount]), [
    ["routes", 219],
    ["lunch", 45],
    ["seats", 24],
  ]);
  assert.equal(sum(receiptLines(paid)), bookingTotal(paid));
  assert.equal(receiptLinesFor(paid, bookingTotal(paid)).length, 3);

  const free = [
    trip(LIR, FORTUNA, 219, { lunchStop: true, children: 1, childSeats: { infant: 1 } }),
    trip(FORTUNA, NOSARA, 329, { lunchStop: true, children: 1, childSeats: { infant: 1 } }),
    trip(NOSARA, LIR, 189, { children: 1 }),
  ];
  assert.deepEqual(receiptLines(free).map((l) => [l.key, l.amount]), [
    ["routes", 737],
    ["lunch", 90],
    ["discount", -90],
    ["seats", 20],
  ]);
  assert.equal(sum(receiptLines(free)), bookingTotal(free));
  assert.equal(bookingTotal(free), 757);
  assert.equal(receiptLinesFor(free, 757).length, 4);
});

test("a full-day service counts as one transfer for the seats", () => {
  // `price` is the day alone: the seats are added once, in the total.
  const trips = [day(250, { children: 2, childSeats: { seat: 1, booster: 1 } })];
  assert.equal(childSeatsCharge(trips[0]), 17);
  assert.equal(tripAmount(trips[0], trips), 267);
  assert.equal(bookingTotal(trips), 267);
  assert.deepEqual(receiptLines(trips, "en"), [
    { key: "days", label: "Full day", amount: 250 },
    { key: "seats", label: "Child seats × 2", amount: 17 },
  ]);
  assert.deepEqual(receiptLines(trips, "es").map((l) => l.label), ["Día completo", "Sillas para niños × 2"]);
  assert.equal(receiptLinesFor(trips, 267).length, 2);
  // A day without seats needs no breakdown, as before.
  assert.deepEqual(receiptLines([day(300, { children: 1 })]), []);
  assert.equal(bookingTotal([day(300, { children: 1 })]), 300);
  // A day next to transfers: one line each, and they still add up.
  const mixed = [trips[0], trip(FORTUNA, LIR, 219, { children: 2, childSeats: { booster: 2 } })];
  assert.deepEqual(receiptLines(mixed).map((l) => [l.key, l.amount]), [
    ["routes", 219],
    ["days", 250],
    ["seats", 31],
  ]);
  assert.equal(sum(receiptLines(mixed)), bookingTotal(mixed));
});

test("the panel gets the seats for the driver and, apart, what was charged", () => {
  const withSeats = trip(LIR, FORTUNA, 219, { children: 4, childSeats: { infant: 1, seat: 1, booster: 2 } });
  assert.equal(panelChildSeatList({ infant: 1, seat: 1, booster: 2 }), "1 nido, 1 silla, 2 boosters");
  assert.equal(panelChildSeatList({ infant: 2, seat: 2, booster: 1 }), "2 nidos, 2 sillas, 1 booster");
  assert.deepEqual(panelChildSeatNotes(withSeats), [
    "Sillas: 1 nido, 1 silla, 2 boosters",
    "Interno: sillas cobradas, US$34 · al proveedor US$20",
  ]);
  // The instruction carries no money, so it reaches the provider's sheet.
  for (const note of panelChildSeatNotes(withSeats).filter((n) => !n.startsWith("Interno:"))) {
    assert.doesNotMatch(note, /\$|cobrad|pagar/i);
  }
  // Children and no seats: said plainly. No children: nothing.
  assert.deepEqual(panelChildSeatNotes(trip(LIR, FORTUNA, 219, { children: 2 })), [
    "Niños sin sillas pedidas: traen las suyas",
  ]);
  assert.deepEqual(panelChildSeatNotes(trip(LIR, FORTUNA, 219, { children: 0 })), []);
  assert.deepEqual(panelChildSeatNotes(trip(LIR, FORTUNA, 219)), []);
  // Next to a lunch stop, as panelRegistry joins them.
  const both = trip(LIR, FORTUNA, 219, { lunchStop: true, children: 1, childSeats: { booster: 1 } });
  assert.equal(
    ["Vuelo UA 1234", ...panelStopNotes(both, [both]), ...panelChildSeatNotes(both)].join(" · "),
    "Vuelo UA 1234 · Parada para almorzar (aprox. 1.5 h) · Interno: parada para almorzar cobrada, US$45 · Sillas: 1 booster · Interno: sillas cobradas, US$7 · al proveedor US$5",
  );
});

test("the panel columns carry the request and what was charged on the leg", () => {
  const withSeats = trip(LIR, FORTUNA, 219, { children: 3, childSeats: { seat: 1, booster: 2 } });
  assert.deepEqual(panelChildSeatColumns(withSeats), {
    child_seats: { infant: 0, seat: 1, booster: 2 },
    child_seats_usd: 24,
    // The provider is paid US$5 per seat, whatever the kind: 3 seats.
    child_seats_cost_usd: 15,
  });
  // `price_usd` of the row (tripAmount) already includes it.
  assert.equal(tripAmount(withSeats, [withSeats]) - 219, panelChildSeatColumns(withSeats).child_seats_usd);
  // No seats requested, or no children: null and 0.
  for (const t of [trip(LIR, FORTUNA, 219, { children: 2 }), trip(LIR, FORTUNA, 219), trip(LIR, FORTUNA, 219, { childSeats: { seat: 1 } })]) {
    assert.deepEqual(panelChildSeatColumns(t), { child_seats: null, child_seats_usd: 0, child_seats_cost_usd: 0 });
  }
  // A day service writes them too, and a forged request is cleaned first.
  assert.deepEqual(panelChildSeatColumns(day(250, { children: 1, childSeats: { infant: 4 } })), {
    child_seats: { infant: 1, seat: 0, booster: 0 },
    child_seats_usd: 10,
    child_seats_cost_usd: 5,
  });
});

test("the owner reads the charged seats on every notice, per leg", () => {
  const one = [trip(LIR, FORTUNA, 219, { children: 3, childSeats: { seat: 1, booster: 2 } })];
  assert.deepEqual(ownerChildSeatLines(one), [
    {
      leg: 1,
      charged: true,
      amount: 24,
      text: "🪑 Sillas cobradas: 1 silla, 2 boosters · US$24. Al proveedor se le pagan US$15 (US$5 por silla).",
    },
  ]);
  // Children and no seats requested.
  assert.deepEqual(ownerChildSeatLines([trip(LIR, FORTUNA, 219, { children: 2 })]), [
    { leg: 1, charged: false, amount: 0, text: "Niños sin sillas pedidas: traen las suyas." },
  ]);
  // No children anywhere: no line.
  assert.deepEqual(ownerChildSeatLines([trip(LIR, FORTUNA, 219), trip(FORTUNA, LIR, 219, { children: 0 })]), []);
  // Several legs: each line names its leg, and a leg without children is left out.
  const legs = [
    trip(LIR, FORTUNA, 219, { children: 2, childSeats: { infant: 1, seat: 1 } }),
    trip(FORTUNA, TAMARINDO, 319),
    trip(TAMARINDO, LIR, 109, { children: 2 }),
  ];
  assert.deepEqual(ownerChildSeatLines(legs).map((l) => l.text), [
    "Tramo 1: 🪑 Sillas cobradas: 1 nido, 1 silla · US$20. Al proveedor se le pagan US$10 (US$5 por silla).",
    "Tramo 3: Niños sin sillas pedidas: traen las suyas.",
  ]);
  assert.equal(
    ownerChildSeatLines(legs).reduce((acc, l) => acc + l.amount, 0),
    bookingChildSeatsCharge(legs),
  );
  // A payment that did not go through: requested, not charged.
  assert.deepEqual(ownerChildSeatLines(one, { unpaid: true }).map((l) => l.text), [
    "🪑 Sillas pedidas: 1 silla, 2 boosters · US$24, dentro del total. Al cobrar, al proveedor se le pagan US$15 (US$5 por silla).",
  ]);
});

test("the customer reads the seats with their names and what they add", () => {
  const seats = { infant: 1, seat: 1, booster: 2 };
  assert.equal(childSeatList(seats, "en"), "1 infant seat, 1 car seat, 2 boosters");
  assert.equal(childSeatList(seats, "es"), "1 silla para bebé (nido), 1 silla para niño, 2 boosters");
  assert.equal(childSeatList({ infant: 2, seat: 2, booster: 1 }, "es"), "2 sillas para bebé (nido), 2 sillas para niño, 1 booster");
  const line = tripSeatLine(trip(LIR, FORTUNA, 219, { children: 4, childSeats: seats }), "en");
  assert.deepEqual(line, { seats, count: 4, list: "1 infant seat, 1 car seat, 2 boosters", amount: 34 });
  assert.equal(tripSeatLine(trip(LIR, FORTUNA, 219, { children: 2 })), null);
  assert.equal(
    CHILD_SEATS.en.sentence,
    "Child seats are an optional extra: infant seat or car seat US$10, booster US$7, per seat and per transfer. Add them when you book, or bring your own.",
  );
  assert.equal(
    CHILD_SEATS.es.sentence,
    "Las sillas para niños son un extra opcional: silla para bebé (nido) o silla para niño US$10, booster US$7, por silla y por traslado. Agrégalas al reservar o trae las tuyas.",
  );
});

/** Every string of a copy object, whatever arguments its functions take. */
function strings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (typeof value === "function") strings(value(true), strings(value(false), strings(value("1 booster"), out)));
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, out);
  return out;
}

test("no seat copy says the seats cost nothing or come with the price", () => {
  const claims = /\bfree\b|complimentary|no (extra |additional )?(charge|cost)|\bincluded\b|gratis|gratuit|sin costo|cortes[ií]a|\bincluid[ao]s?\b/i;
  const all = [...strings(CHILD_SEATS.en), ...strings(CHILD_SEATS.es), childSeatsLlmsSection()];
  assert.ok(all.length > 60);
  for (const text of all) assert.doesNotMatch(text, claims);
  // Every explanation carries the prices from src/lib/childSeats.ts.
  for (const text of [CHILD_SEATS.en.faq.answer, CHILD_SEATS.es.faq.answer, childSeatsLlmsSection()]) {
    assert.match(text, /US\$10/);
    assert.match(text, /US\$7/);
  }
});

test("a stored FAQ that still says the seats are free gets the current answer", () => {
  const stale = { id: "1", category: "car_seats", question: "Do you provide car seats for children?", answer: "Yes! We provide child car seats and booster seats FREE of charge." };
  assert.equal(withPaidChildSeats(stale, "en").answer, CHILD_SEATS.en.faq.answer);
  assert.equal(withPaidChildSeats(stale, "en").question, stale.question);
  const staleEs = { id: "1", category: "car_seats", question: "¿Ofrecen sillas para niños?", answer: "¡Sí! Ofrecemos sillas para niños y asientos elevadores (boosters) GRATIS." };
  assert.equal(withPaidChildSeats(staleEs, "es").answer, CHILD_SEATS.es.faq.answer);
  // Left alone: a seat question that does not say free, and any other question.
  const install = { id: "2", category: "car_seats", question: "Can the driver help install my car seat?", answer: "Our drivers can assist." };
  assert.equal(withPaidChildSeats(install, "en"), install);
  const wifi = { id: "3", category: "general", question: "Is there WiFi?", answer: "Yes, free WiFi, and child seats on request." };
  assert.equal(withPaidChildSeats(wifi, "en"), wifi);
  const wheelchair = { id: "4", category: "general", question: "¿Los vehículos son accesibles para sillas de ruedas?", answer: "Te ayudamos gratis." };
  assert.equal(withPaidChildSeats(wheelchair, "es"), wheelchair);
  // On a page, our question goes first and the stored row with the same answer is not repeated.
  const page = withChildSeatsFaq([withPaidChildSeats(stale, "en"), install], "en");
  assert.deepEqual(page.map((f) => f.id), ["child-seats", "2"]);
  assert.deepEqual(page[0], childSeatsFaq("en"));
});
