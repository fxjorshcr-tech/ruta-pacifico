// The search box resolves a hotel, a beach or a dock to the route point we
// price (src/lib/hotels.ts). A name that resolves to the wrong point quotes
// the wrong fare, so every alias has to land on exactly one. Run with
// `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CURATED_HOTELS,
  LANDMARK_ALIASES,
  resolveHotelMatches,
} from "../src/lib/hotels.ts";

// The route points of the shared `routes` table (20-12-2026).
const POINTS = [
  "Alajuela City",
  "Bajos del Toro (Cloud Forest)",
  "Bijagua (Origins Lodge)",
  "Brasilito (Guanacaste)",
  "Cahuita",
  "Conchal (Guanacaste)",
  "Dominical (Beach Town)",
  "Esterillos (Este & Oeste Beach)",
  "Flamingo (Guanacaste)",
  "Guapiles",
  "Hacienda Pinilla (Guanacaste)",
  "Herradura (Los Sueños)",
  "Jaco",
  "JW Marriott Guanacaste (Hacienda Pinilla)",
  "JW Marriott Costa Elena (La Cruz)",
  "La Fortuna (Arenal)",
  "La Pavona (Tortuguero)",
  "La Paz Waterfall Gardens",
  "Las Catalinas, Guanacaste",
  "LIR - Liberia Int. Airport",
  "Los Chiles (Nicaragua Border)",
  "Malpaís (Nicoya Peninsula)",
  "Manuel Antonio / Quepos",
  "Manzanillo",
  "Monteverde (Cloud Forest)",
  "Montezuma (Nicoya Peninsula)",
  "Nosara (Playa Guiones Area)",
  "Ocotal (Guanacaste)",
  "Ojochal",
  "Papagayo Peninsula, Guanacaste",
  "Penas Blancas (Nicaragua Border)",
  "Playa Avellanas (Guanacaste)",
  "Playa Chiquita",
  "Playa Cocles",
  "Playa Grande (Guanacaste)",
  "Playa Hermosa (Guanacaste)",
  "Playa Hermosa (near Jaco)",
  "Playa Junquillal (Guanacaste)",
  "Playa Negra (Guanacaste)",
  "Playa Panama (Guanacaste)",
  "Playa Potrero (Guanacaste)",
  "Playas del Coco (Guanacaste)",
  "Puerto Caldera",
  "Puerto Jimenez (Osa Peninsula)",
  "Puerto Viejo (Caribbean Coast)",
  "Punta Islita (Hotel & Beach)",
  "Punta Leona (Resort)",
  "Punta Uva",
  "Puntarenas",
  "Puntarenas Ferry Terminal",
  "Rincon de la Vieja (National Park)",
  "Rio Celeste",
  "Rio Perdido",
  "RIU Guanacaste Hotel / RIU Palace Hotel (Guanacaste)",
  "Samara / Playa Carrillo (Guanacaste)",
  "San Gerardo de Dota (Cloud Forest)",
  "San Jose Downtown",
  "Santa Teresa (Nicoya Peninsula)",
  "Sarapiqui, Heredia",
  "Sierpe",
  "SJO - Juan Santamaria Int. Airport",
  "Tamarindo (Guanacaste)",
  "Uvita",
];

const pointsFor = (name) =>
  resolveHotelMatches(name, POINTS)
    .filter((m) => m.hotel === name)
    .map((m) => m.location);

test("every Caribbean hotel lands on one beach, the one it sits on", () => {
  const group = CURATED_HOTELS.find((g) => g.match.includes("cocles"));
  assert.ok(group, "the Caribbean group exists");
  for (const hotel of group.hotels) {
    assert.equal(
      pointsFor(hotel.name).length,
      1,
      `${hotel.name} → ${pointsFor(hotel.name).join(" | ")}`
    );
  }
  assert.deepEqual(pointsFor("Le Caméléon Boutique Hotel"), ["Playa Cocles"]);
  assert.deepEqual(pointsFor("Hotel Aguas Claras"), ["Playa Chiquita"]);
  assert.deepEqual(pointsFor("Tree House Lodge"), ["Punta Uva"]);
  assert.deepEqual(pointsFor("Almonds & Corals Hotel"), ["Manzanillo"]);
  assert.deepEqual(pointsFor("Hotel La Diosa"), ["Cahuita"]);
  assert.deepEqual(pointsFor("Hotel Banana Azul"), [
    "Puerto Viejo (Caribbean Coast)",
  ]);
});

test("every landmark resolves to exactly one route point", () => {
  for (const landmark of LANDMARK_ALIASES) {
    const plain = (p) =>
      p
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "");
    const hits = POINTS.filter(
      (p) =>
        landmark.match.some((kw) => plain(p).includes(kw)) &&
        !(landmark.exclude ?? []).some((kw) => plain(p).includes(kw))
    );
    assert.equal(hits.length, 1, `${landmark.name} → ${hits.join(" | ")}`);
  }
});

test("the ferry to Paquera is the ferry terminal, not the city", () => {
  const hits = resolveHotelMatches("paquera", POINTS).map((m) => m.location);
  assert.deepEqual(hits, ["Puntarenas Ferry Terminal"]);
  assert.deepEqual(
    resolveHotelMatches("naviera", POINTS).map((m) => m.location),
    ["Puntarenas Ferry Terminal"]
  );
});

test("Guanacaste beaches inside a priced point are found by name", () => {
  const first = (q) => resolveHotelMatches(q, POINTS)[0];
  assert.equal(first("playa langosta").location, "Tamarindo (Guanacaste)");
  assert.equal(first("penca").location, "Playa Potrero (Guanacaste)");
  assert.equal(first("danta").location, "Las Catalinas, Guanacaste");
  assert.equal(
    first("matapalo").location,
    "RIU Guanacaste Hotel / RIU Palace Hotel (Guanacaste)"
  );
  assert.equal(first("pelada").location, "Nosara (Playa Guiones Area)");
  assert.equal(first("mansita").location, "Hacienda Pinilla (Guanacaste)");
  assert.equal(first("jobo").location, "JW Marriott Costa Elena (La Cruz)");
  assert.equal(first("sardinal").location, "Playas del Coco (Guanacaste)");
});

test("the JW Marriott in Hacienda Pinilla and Hacienda Pinilla itself stay apart", () => {
  const JW = "JW Marriott Guanacaste (Hacienda Pinilla)";
  assert.deepEqual(pointsFor("JW Marriott Guanacaste Resort & Spa"), [JW]);
  assert.deepEqual(pointsFor("Hacienda Pinilla Beach Club"), ["Hacienda Pinilla (Guanacaste)"]);
  assert.deepEqual(pointsFor("Playa Mansita"), ["Hacienda Pinilla (Guanacaste)"]);
  // The Costa Elena resort is another place, 2 hours north.
  assert.ok(!pointsFor("JW Marriott Guanacaste Resort & Spa").includes("JW Marriott Costa Elena (La Cruz)"));
});

test("Playa Negra and Junquillal are their own points, apart from the Caribbean Playa Negra", () => {
  assert.deepEqual(pointsFor("Hotel Playa Negra"), ["Playa Negra (Guanacaste)"]);
  assert.deepEqual(pointsFor("Los Pargos"), ["Playa Negra (Guanacaste)"]);
  assert.deepEqual(pointsFor("Iguanazul Hotel"), ["Playa Junquillal (Guanacaste)"]);
  assert.deepEqual(pointsFor("Hotel Banana Azul"), ["Puerto Viejo (Caribbean Coast)"]);
  assert.deepEqual(pointsFor("Las Avellanas Villas"), ["Playa Avellanas (Guanacaste)"]);
});

test("the names travelers use for the Caribbean are found", () => {
  const locations = (q) => resolveHotelMatches(q, POINTS).map((m) => m.location);
  assert.ok(locations("talamanca").includes("Puerto Viejo (Caribbean Coast)"));
  assert.ok(locations("limon").includes("Puerto Viejo (Caribbean Coast)"));
  assert.ok(locations("gandoca").includes("Manzanillo"));
});

test("Playa Hermosa de Jacó is its own point, apart from Jacó and from the Guanacaste beach", () => {
  const HERMOSA = "Playa Hermosa (near Jaco)";
  const groupOf = (kw) => CURATED_HOTELS.find((g) => g.match.includes(kw));

  // Jacó hotels stay on Jaco / Herradura: the new point is priced higher.
  for (const hotel of groupOf("jaco").hotels) {
    assert.ok(!pointsFor(hotel.name).includes(HERMOSA), hotel.name);
  }
  assert.deepEqual(pointsFor("Selina Jaco"), ["Jaco"]);

  // The Guanacaste Playa Hermosa hotels stay in Guanacaste.
  for (const hotel of groupOf("playas del coco").hotels) {
    assert.ok(!pointsFor(hotel.name).includes(HERMOSA), hotel.name);
  }
  assert.deepEqual(pointsFor("Villas Sol Beach Resort"), ["Playa Hermosa (Guanacaste)"]);

  // Its own hotels land on it and nowhere else.
  const own = groupOf("playa hermosa (near jaco)");
  assert.ok(own, "the Playa Hermosa de Jacó group exists");
  for (const hotel of own.hotels) {
    assert.deepEqual(pointsFor(hotel.name), [HERMOSA], hotel.name);
  }
});
