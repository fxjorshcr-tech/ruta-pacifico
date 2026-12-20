// A route point renamed in the shared `routes` table keeps its fare, its
// stops and the address of its pages (src/lib/placeNames.ts, src/lib/slug.ts).
// Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import { isLunchStopOffered } from "../src/lib/lunchStop.ts";
import { currentPlaceName, isSamePlace } from "../src/lib/placeNames.ts";
import { routeSlug, toSlug } from "../src/lib/slug.ts";

const LIR = "LIR - Liberia Int. Airport";
const OLD = "JW Marriott (Guanacaste)";
const NOW = "JW Marriott Guanacaste (Hacienda Pinilla)";
const COSTA_ELENA = "JW Marriott Costa Elena (La Cruz)";

test("the JW Marriott in Hacienda Pinilla keeps the address of its pages", () => {
  assert.equal(toSlug(NOW), "jw-marriott-guanacaste");
  assert.equal(toSlug(OLD), "jw-marriott-guanacaste");
  assert.equal(routeSlug(LIR, NOW), "lir-liberia-int-airport-to-jw-marriott-guanacaste");
  assert.equal(routeSlug(NOW, LIR), "jw-marriott-guanacaste-to-lir-liberia-int-airport");
  assert.equal(toSlug(COSTA_ELENA), "jw-marriott-costa-elena-la-cruz");
});

test("a cart saved with the old name stands for the same place", () => {
  assert.equal(currentPlaceName(OLD), NOW);
  assert.equal(currentPlaceName(" jw marriott (guanacaste) "), NOW);
  assert.equal(currentPlaceName(NOW), NOW);
  assert.equal(currentPlaceName("Tamarindo (Guanacaste)"), "Tamarindo (Guanacaste)");
  assert.ok(isSamePlace(OLD, NOW));
  assert.ok(isSamePlace(NOW, NOW));
  assert.ok(!isSamePlace(NOW, COSTA_ELENA));
  assert.ok(!isSamePlace(NOW, "Hacienda Pinilla (Guanacaste)"));
});

test("the short drive from LIR still has no lunch stop under either name", () => {
  for (const place of [OLD, NOW]) {
    assert.equal(isLunchStopOffered(LIR, place), false);
    assert.equal(isLunchStopOffered(place, LIR), false);
  }
  assert.equal(isLunchStopOffered("La Fortuna (Arenal)", NOW), true);
});
