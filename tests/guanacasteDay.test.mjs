// The Guanacaste closed days (src/lib/guanacasteDay.ts): on January 1, 2027
// no transfer that starts and ends in Guanacaste can be booked (Liberia
// Airport to the beaches, beach to beach); every other route stays open,
// Liberia Airport to La Fortuna and Monteverde included. Run with `npm test`
// (Node's own test runner; the file under test imports nothing).

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  GUANACASTE_CLOSED,
  isGuanacasteBeach,
  isGuanacasteBlocked,
  isGuanacasteClosedDay,
  isGuanacastePlace,
  upcomingGuanacasteClosedDays,
} from "../src/lib/guanacasteDay.ts";
import { LIR_SHORT_BEACHES } from "../src/lib/lunchStop.ts";

const DAY = "2027-01-01";
const LIR = "LIR - Liberia Int. Airport";
const SJO = "SJO - Juan Santamaria Int. Airport";
const FORTUNA = "La Fortuna (Arenal)";
const TAMARINDO = "Tamarindo (Guanacaste)";
const COCO = "Playas del Coco (Guanacaste)";

/** Every Guanacaste beach of the shared `routes` table, by its exact name. */
const BEACHES = [
  ...LIR_SHORT_BEACHES,
  "Samara / Playa Carrillo (Guanacaste)",
  "Nosara (Playa Guiones Area)",
  "Punta Islita (Hotel & Beach)",
];

/** Guanacaste places of the same table that are not a beach. */
const INLAND = ["Rincon de la Vieja (National Park)", "Rio Perdido", "Penas Blancas (Nicaragua Border)"];

/** Places of the same table outside Guanacaste. */
const ELSEWHERE = [
  SJO,
  FORTUNA,
  "Monteverde (Cloud Forest)",
  "Manuel Antonio / Quepos",
  "Playa Hermosa (near Jaco)",
  "Jaco",
  "Bijagua (Origins Lodge)",
  "Rio Celeste",
  "Los Chiles (Nicaragua Border)",
  "Santa Teresa (Nicoya Peninsula)",
  "Puerto Viejo (Caribbean Coast)",
  "San Jose Downtown",
];

test("closes January 1, 2027 and no other day", () => {
  assert.deepEqual(GUANACASTE_CLOSED.DATES, [DAY]);
  assert.equal(isGuanacasteClosedDay(DAY), true);
  assert.equal(isGuanacasteClosedDay(`${DAY}T00:00:00`), true);
  assert.equal(isGuanacasteClosedDay("2026-12-31"), false);
  assert.equal(isGuanacasteClosedDay("2027-01-02"), false);
  assert.equal(isGuanacasteClosedDay(null), false);
});

test("knows every Guanacaste place of the routes table, and nothing else", () => {
  assert.equal(BEACHES.length, 23);
  for (const beach of BEACHES) assert.equal(isGuanacasteBeach(beach), true, beach);
  for (const place of [LIR, ...INLAND, ...ELSEWHERE]) assert.equal(isGuanacasteBeach(place), false, place);
  for (const place of [LIR, ...BEACHES, ...INLAND]) assert.equal(isGuanacastePlace(place), true, place);
  for (const place of ELSEWHERE) assert.equal(isGuanacastePlace(place), false, place);
  assert.equal(isGuanacasteBeach("Sámara / Playa Carrillo (Guanacaste)"), true);
  assert.equal(isGuanacastePlace("Rincón de la Vieja (National Park)"), true);
  assert.equal(isGuanacastePlace(undefined), false);
});

test("refuses every transfer between Liberia Airport and a Guanacaste place", () => {
  for (const place of [...BEACHES, ...INLAND]) {
    assert.equal(isGuanacasteBlocked(DAY, LIR, place), true, `LIR → ${place}`);
    assert.equal(isGuanacasteBlocked(DAY, place, LIR), true, `${place} → LIR`);
  }
});

test("keeps Liberia Airport open to La Fortuna, Monteverde and the rest of the country", () => {
  for (const place of ELSEWHERE) {
    assert.equal(isGuanacasteBlocked(DAY, LIR, place), false, `LIR → ${place}`);
    assert.equal(isGuanacasteBlocked(DAY, place, LIR), false, `${place} → LIR`);
  }
});

test("refuses every transfer between two Guanacaste beaches, or a beach and another local place", () => {
  for (const from of BEACHES) {
    for (const to of BEACHES) {
      if (from !== to) assert.equal(isGuanacasteBlocked(DAY, from, to), true, `${from} → ${to}`);
    }
  }
  assert.equal(isGuanacasteBlocked(DAY, "Rincon de la Vieja (National Park)", TAMARINDO), true);
  assert.equal(isGuanacasteBlocked(DAY, COCO, "Rio Perdido"), true);
});

test("keeps the rest of the country open, a beach to elsewhere included", () => {
  assert.equal(isGuanacasteBlocked(DAY, FORTUNA, SJO), false);
  assert.equal(isGuanacasteBlocked(DAY, SJO, "Manuel Antonio / Quepos"), false);
  assert.equal(isGuanacasteBlocked(DAY, TAMARINDO, FORTUNA), false);
  assert.equal(isGuanacasteBlocked(DAY, "Monteverde (Cloud Forest)", COCO), false);
  assert.equal(isGuanacasteBlocked(DAY, "Playa Hermosa (near Jaco)", "Jaco"), false);
});

test("applies on that day only", () => {
  for (const date of ["2026-12-31", "2027-01-02"]) {
    assert.equal(isGuanacasteBlocked(date, LIR, TAMARINDO), false);
    assert.equal(isGuanacasteBlocked(date, TAMARINDO, COCO), false);
  }
});

test("drops out of the notice the day after", () => {
  assert.deepEqual(upcomingGuanacasteClosedDays("2026-12-30"), [DAY]);
  assert.deepEqual(upcomingGuanacasteClosedDays(DAY), [DAY]);
  assert.deepEqual(upcomingGuanacasteClosedDays("2027-01-02"), []);
});
