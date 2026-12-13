// The arithmetic of the paid stops (src/lib/lunchStop.ts): what a booking is
// charged, what the server drops and what the panel is told. Run with
// `npm test` (Node's own test runner; the file under test imports nothing at
// runtime, so no build step is needed).

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  LIR_FAR_BEACHES,
  LIR_SHORT_BEACHES,
  LUNCH_STOP,
  SUPERMARKET_STOP,
  bookingTotal,
  countTransfers,
  freeLunchStops,
  hasLunchStop,
  hasSupermarketStop,
  isLunchStopFree,
  isLunchStopOffered,
  isSupermarketStopOffered,
  lunchStopSavings,
  panelStopNotes,
  stopsBreakdown,
  stopsCharge,
  transfersUntilLunchStopFree,
  tripAmount,
  withOfferedStops,
} from "../src/lib/lunchStop.ts";

const LIR = "LIR - Liberia Int. Airport";
const FORTUNA = "La Fortuna (Arenal)";
const TAMARINDO = "Tamarindo (Guanacaste)";
const NOSARA = "Nosara (Playa Guiones Area)";
const MONTEVERDE = "Monteverde (Cloud Forest)";

/** A cart item with only what the stops depend on. */
function trip(from, to, price, extra = {}) {
  return { from, to, price, ...extra };
}

test("the figures the owner set", () => {
  assert.equal(LUNCH_STOP.price, 45);
  assert.equal(LUNCH_STOP.freeFrom, 3);
  assert.equal(SUPERMARKET_STOP.price, 20);
});

test("lunch stop: not on the short drives between LIR and the nearby beaches, either way", () => {
  for (const beach of LIR_SHORT_BEACHES) {
    assert.equal(isLunchStopOffered(LIR, beach), false, `LIR → ${beach}`);
    assert.equal(isLunchStopOffered(beach, LIR), false, `${beach} → LIR`);
  }
  for (const beach of LIR_FAR_BEACHES) {
    assert.equal(isLunchStopOffered(LIR, beach), true, `LIR → ${beach}`);
    assert.equal(isLunchStopOffered(beach, LIR), true, `${beach} → LIR`);
  }
  assert.equal(isLunchStopOffered(LIR, FORTUNA), true);
  assert.equal(isLunchStopOffered(FORTUNA, TAMARINDO), true);
  // A short beach is only "short" from the airport.
  assert.equal(isLunchStopOffered(TAMARINDO, MONTEVERDE), true);
});

test("supermarket stop: only on arrivals from LIR to a beach", () => {
  for (const beach of [...LIR_SHORT_BEACHES, ...LIR_FAR_BEACHES]) {
    assert.equal(isSupermarketStopOffered(LIR, beach), true, `LIR → ${beach}`);
    assert.equal(isSupermarketStopOffered(beach, LIR), false, `${beach} → LIR`);
  }
  assert.equal(isSupermarketStopOffered(LIR, FORTUNA), false);
  assert.equal(isSupermarketStopOffered(FORTUNA, TAMARINDO), false);
  assert.equal(isSupermarketStopOffered("SJO - Juan Santamaria Int. Airport", TAMARINDO), false);
});

test("one transfer with a lunch stop pays the route plus US$45", () => {
  const trips = [trip(LIR, FORTUNA, 220, { lunchStop: true })];
  assert.equal(isLunchStopFree(trips), false);
  assert.equal(transfersUntilLunchStopFree(trips), 2);
  assert.equal(stopsCharge(trips), 45);
  assert.equal(bookingTotal(trips), 265);
  assert.equal(tripAmount(trips[0], trips), 265);
});

test("two transfers still pay each lunch stop", () => {
  const trips = [
    trip(LIR, FORTUNA, 220, { lunchStop: true }),
    trip(FORTUNA, MONTEVERDE, 239, { lunchStop: true }),
  ];
  assert.equal(transfersUntilLunchStopFree(trips), 1);
  assert.equal(stopsCharge(trips), 90);
  assert.equal(bookingTotal(trips), 220 + 239 + 90);
  assert.equal(freeLunchStops(trips), 0);
  assert.equal(lunchStopSavings(trips), 0);
});

test("three transfers: every lunch stop is free and the receipt says how much", () => {
  const trips = [
    trip(LIR, FORTUNA, 220, { lunchStop: true }),
    trip(FORTUNA, MONTEVERDE, 239, { lunchStop: true }),
    trip(MONTEVERDE, LIR, 235, { lunchStop: true }),
  ];
  assert.equal(isLunchStopFree(trips), true);
  assert.equal(transfersUntilLunchStopFree(trips), 0);
  assert.equal(stopsCharge(trips), 0);
  assert.equal(bookingTotal(trips), 220 + 239 + 235);
  assert.equal(freeLunchStops(trips), 3);
  assert.equal(lunchStopSavings(trips), 135);
  assert.deepEqual(stopsBreakdown(trips), {
    routes: 694,
    lunchStops: 3,
    lunchList: 135,
    supermarketStops: 0,
    supermarketList: 0,
    lunchDiscount: 135,
    total: 694,
  });
});

test("a full-day service does not count toward the 3 and never carries a stop", () => {
  const day = trip("La Fortuna", "La Fortuna", 250, { dayService: "la-fortuna-driver", lunchStop: true });
  const trips = [
    trip(LIR, FORTUNA, 220, { lunchStop: true }),
    day,
    trip(FORTUNA, LIR, 220, { lunchStop: true }),
  ];
  assert.equal(countTransfers(trips), 2);
  assert.equal(isLunchStopFree(trips), false);
  assert.equal(hasLunchStop(day), false);
  assert.equal(stopsCharge(trips), 90);
  assert.equal(bookingTotal(trips), 220 + 250 + 220 + 90);
});

test("a short LIR ↔ beach transfer has no lunch stop but counts toward the 3", () => {
  const short = trip(TAMARINDO, LIR, 110, { lunchStop: true });
  const trips = [
    trip(LIR, FORTUNA, 220, { lunchStop: true }),
    trip(FORTUNA, TAMARINDO, 325, { lunchStop: true }),
    short,
  ];
  assert.equal(hasLunchStop(short), false);
  assert.equal(countTransfers(trips), 3);
  assert.equal(isLunchStopFree(trips), true);
  assert.equal(freeLunchStops(trips), 2);
  assert.equal(lunchStopSavings(trips), 90);
  assert.equal(bookingTotal(trips), 220 + 325 + 110);
  // Alone, the same flag is charged nothing: the stop is not sold there.
  assert.equal(bookingTotal([short]), 110);
});

test("the supermarket stop is US$20 and never free, even with 3 transfers", () => {
  const arrival = trip(LIR, NOSARA, 190, { lunchStop: true, supermarketStop: true });
  const one = [arrival];
  assert.equal(bookingTotal(one), 190 + 45 + 20);
  const three = [arrival, trip(NOSARA, FORTUNA, 330), trip(FORTUNA, LIR, 220)];
  assert.equal(isLunchStopFree(three), true);
  assert.equal(bookingTotal(three), 190 + 330 + 220 + 20);
  assert.deepEqual(stopsBreakdown(three), {
    routes: 740,
    lunchStops: 1,
    lunchList: 45,
    supermarketStops: 1,
    supermarketList: 20,
    lunchDiscount: 45,
    total: 760,
  });
  // Not on a departure, and not on an inland arrival.
  assert.equal(hasSupermarketStop(trip(NOSARA, LIR, 190, { supermarketStop: true })), false);
  assert.equal(hasSupermarketStop(trip(LIR, FORTUNA, 220, { supermarketStop: true })), false);
});

test("a flag only counts when it is exactly true", () => {
  for (const value of ["true", 1, "yes", {}, null, undefined]) {
    const t = trip(LIR, NOSARA, 190, { lunchStop: value, supermarketStop: value });
    assert.equal(hasLunchStop(t), false);
    assert.equal(hasSupermarketStop(t), false);
    assert.equal(bookingTotal([t]), 190);
  }
});

test("the server keeps only the stops the route sells", () => {
  // Short arrival: the lunch stop is dropped, the supermarket stop stays.
  const short = withOfferedStops(trip(LIR, TAMARINDO, 110, { lunchStop: true, supermarketStop: true, notes: "x" }));
  assert.equal("lunchStop" in short, false);
  assert.equal(short.supermarketStop, true);
  assert.equal(short.notes, "x");
  // Inland arrival: the other way round.
  const inland = withOfferedStops(trip(LIR, FORTUNA, 220, { lunchStop: true, supermarketStop: true }));
  assert.equal(inland.lunchStop, true);
  assert.equal("supermarketStop" in inland, false);
  // A day service keeps neither, and a string flag is not a flag.
  const day = withOfferedStops(trip("La Fortuna", "La Fortuna", 250, { dayService: "x", lunchStop: true, supermarketStop: true }));
  assert.equal("lunchStop" in day, false);
  assert.equal("supermarketStop" in day, false);
  const forged = withOfferedStops(trip(LIR, FORTUNA, 220, { lunchStop: "true" }));
  assert.equal("lunchStop" in forged, false);
  // It does not touch the price it was given.
  assert.equal(inland.price, 220);
});

test("the per-trip amounts always add up to the booking total and to the receipt", () => {
  const carts = [
    [trip(LIR, FORTUNA, 220, { lunchStop: true })],
    [trip(LIR, NOSARA, 190, { lunchStop: true, supermarketStop: true }), trip(NOSARA, LIR, 190, { lunchStop: true })],
    [
      trip(LIR, TAMARINDO, 110, { lunchStop: true, supermarketStop: true }),
      trip(TAMARINDO, FORTUNA, 325, { lunchStop: true }),
      trip(FORTUNA, LIR, 220.5, { lunchStop: true }),
      trip("La Fortuna", "La Fortuna", 250, { dayService: "x" }),
    ],
    [trip(LIR, FORTUNA, 220), trip(FORTUNA, LIR, 220)],
  ];
  for (const trips of carts) {
    const perTrip = trips.reduce((sum, t) => sum + tripAmount(t, trips), 0);
    const b = stopsBreakdown(trips);
    assert.equal(Math.round(perTrip * 100), Math.round(bookingTotal(trips) * 100));
    assert.equal(b.total, bookingTotal(trips));
    assert.equal(
      Math.round((b.routes + b.lunchList + b.supermarketList - b.lunchDiscount) * 100),
      Math.round(b.total * 100),
    );
  }
});

test("the panel gets the instruction for the driver and, apart, what was charged", () => {
  const paid = [trip(LIR, NOSARA, 190, { lunchStop: true, supermarketStop: true })];
  assert.deepEqual(panelStopNotes(paid[0], paid), [
    "Parada para almorzar (aprox. 1.5 h)",
    "Interno: parada para almorzar cobrada, US$45",
    "Parada larga en supermercado, hasta 1 h",
    "Interno: parada en supermercado cobrada, US$20",
  ]);
  const free = [paid[0], trip(NOSARA, FORTUNA, 330), trip(FORTUNA, LIR, 220)];
  assert.deepEqual(panelStopNotes(free[0], free).slice(0, 2), [
    "Parada para almorzar (aprox. 1.5 h)",
    "Interno: parada para almorzar de cortesía por 3 traslados o más en la reserva",
  ]);
  // The instruction carries no money, so it reaches the provider's sheet.
  for (const note of panelStopNotes(paid[0], paid).filter((n) => !n.startsWith("Interno"))) {
    assert.doesNotMatch(note, /\$|US\$|cobrad|gratis|cortes/i);
  }
  assert.deepEqual(panelStopNotes(trip(LIR, FORTUNA, 220), paid), []);
});
