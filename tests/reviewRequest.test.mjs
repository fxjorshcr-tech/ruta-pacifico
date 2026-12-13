// Who gets the review request and when (src/lib/reviewRequest.ts). A wrong
// answer here writes to a customer mid-trip, twice, or to an agency's
// traveler, so each rule has its case. Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  REVIEW_AFTER_AIRPORT_DAYS,
  REVIEW_AFTER_OTHER_DAYS,
  REVIEW_WINDOW_DAYS,
  driverFirstName,
  dueReviewRequests,
  endsAtAirport,
  nameKey,
} from "../src/lib/reviewRequest.ts";

const TODAY = "2026-12-13";
let n = 0;

/** A panel row; every field can be overridden. */
function row(over = {}) {
  n += 1;
  return {
    id: `row-${n}`,
    customer_email: "ana@example.com",
    customer_name: "Ana Mora",
    customer_language: "en",
    booking_code: "RP-TEST01",
    service_date: "2026-12-12",
    pickup_time: "09:00",
    pickup_location: "Tamarindo (Guanacaste)",
    dropoff_location: "LIR - Liberia Int. Airport",
    driver_name: "Julio Cespedes",
    status: "completed",
    source: "web",
    notes: null,
    review_sent_at: null,
    ...over,
  };
}

test("the numbers the owner set", () => {
  assert.equal(REVIEW_AFTER_AIRPORT_DAYS, 1);
  assert.equal(REVIEW_AFTER_OTHER_DAYS, 4);
  assert.equal(REVIEW_WINDOW_DAYS, 7);
});

test("an airport drop-off is asked the day after, not the same day", () => {
  const yesterday = row();
  const [request] = dueReviewRequests([yesterday], TODAY);
  assert.equal(request.rowId, yesterday.id);
  assert.equal(request.afterAirport, true);
  assert.equal(request.driverFirstName, "Julio");
  assert.equal(request.rides, 1);
  assert.deepEqual(dueReviewRequests([row({ service_date: TODAY })], TODAY), []);
});

test("an arrival with nothing else booked waits four days", () => {
  const arrival = { pickup_location: "LIR - Liberia Int. Airport", dropoff_location: "Tamarindo, Hotel Diria" };
  assert.deepEqual(dueReviewRequests([row({ ...arrival, service_date: "2026-12-10" })], TODAY), []);
  const [request] = dueReviewRequests([row({ ...arrival, service_date: "2026-12-09" })], TODAY);
  assert.equal(request.afterAirport, false);
  assert.equal(request.serviceDate, "2026-12-09");
});

test("a customer with a later service is not asked yet", () => {
  const arrival = row({ service_date: "2026-12-08", dropoff_location: "Tamarindo" });
  assert.deepEqual(dueReviewRequests([arrival, row({ service_date: "2026-12-20", status: "confirmed" })], TODAY), []);
  // An unpaid booking for later still means they may ride with us again.
  assert.deepEqual(dueReviewRequests([arrival, row({ service_date: "2026-12-20", status: "pending" })], TODAY), []);
  // A service today may not be over yet.
  assert.deepEqual(dueReviewRequests([arrival, row({ service_date: TODAY, status: "confirmed" })], TODAY), []);
  // A cancelled return does not hold the request back.
  assert.equal(dueReviewRequests([arrival, row({ service_date: "2026-12-20", status: "cancelled" })], TODAY).length, 1);
});

test("a later leg entered by hand without the email still holds the request", () => {
  const arrival = row({ service_date: "2026-12-08", dropoff_location: "Tamarindo", booking_code: "RP-H052" });
  // Same booking code, no email on the row.
  const byCode = row({ customer_email: null, customer_name: "A. Mora", booking_code: "rp-h052", service_date: "2026-12-16", status: "confirmed" });
  assert.deepEqual(dueReviewRequests([arrival, byCode], TODAY), []);
  // Same name, written with other capitals and accents, another code.
  const byName = row({ customer_email: "", customer_name: "ANA  Móra", booking_code: "RP-OTHER", service_date: "2026-12-16", status: "confirmed" });
  assert.deepEqual(dueReviewRequests([arrival, byName], TODAY), []);
  // Somebody else's service does not.
  const other = row({ customer_email: null, customer_name: "Ana Morales", booking_code: "RP-OTHER", service_date: "2026-12-16", status: "confirmed" });
  assert.equal(dueReviewRequests([arrival, other], TODAY).length, 1);
});

test("a customer whose review the owner already recorded is not asked", () => {
  assert.deepEqual(dueReviewRequests([row()], TODAY, ["Ana Mora"]), []);
  assert.deepEqual(dueReviewRequests([row()], TODAY, [" ana  MORA "]), []);
  assert.deepEqual(dueReviewRequests([row()], TODAY, ["ANA@example.com"]), []);
  assert.equal(dueReviewRequests([row()], TODAY, ["Ana Morales", "", "J"]).length, 1);
});

test("the request is about the last service, and counts the rides", () => {
  const first = row({ service_date: "2026-12-07", dropoff_location: "La Fortuna (Arenal)", driver_name: "Diego" });
  const last = row({ service_date: "2026-12-12", pickup_time: "13:00", driver_name: "Allan Guanacaste" });
  const sameDayEarlier = row({ service_date: "2026-12-12", pickup_time: "06:00", dropoff_location: "Liberia centro" });
  const [request] = dueReviewRequests([last, first, sameDayEarlier], TODAY);
  assert.equal(request.rowId, last.id);
  assert.equal(request.rides, 3);
  assert.equal(request.driverFirstName, "Allan");
});

test("nobody is asked twice, even by an old row", () => {
  const asked = row({ service_date: "2026-03-01", review_sent_at: "2026-03-02T16:00:00Z" });
  assert.deepEqual(dueReviewRequests([row(), asked], TODAY), []);
  // The address is the same customer whatever its capitals.
  assert.deepEqual(dueReviewRequests([row({ customer_email: "Ana@Example.com " }), asked], TODAY), []);
});

test("agency travelers, unserved bookings and held-back bookings are left alone", () => {
  assert.deepEqual(dueReviewRequests([row({ source: "agency" })], TODAY), []);
  assert.deepEqual(dueReviewRequests([row({ status: "pending" })], TODAY), []);
  assert.deepEqual(dueReviewRequests([row({ status: "cancelled" })], TODAY), []);
  assert.deepEqual(dueReviewRequests([row({ customer_email: "sin correo" })], TODAY), []);
  assert.deepEqual(dueReviewRequests([row({ customer_email: null })], TODAY), []);
  for (const notes of ["Sin reseña: se quejó del aire", "no reseña", "NO PEDIR RESEÑA", "no review please"]) {
    assert.deepEqual(dueReviewRequests([row({ notes })], TODAY), [], notes);
  }
  assert.equal(dueReviewRequests([row({ notes: "Parada para almorzar. Interno: $45" })], TODAY).length, 1);
});

test("a ride older than the window is no longer asked about", () => {
  assert.equal(dueReviewRequests([row({ service_date: "2026-12-06" })], TODAY).length, 1);
  assert.deepEqual(dueReviewRequests([row({ service_date: "2026-12-05" })], TODAY), []);
});

test("each customer is one request, freshest ride first", () => {
  const due = dueReviewRequests(
    [
      row({ customer_email: "old@example.com", service_date: "2026-12-08" }),
      row({ customer_email: "new@example.com", service_date: "2026-12-12" }),
      row({ customer_email: "new@example.com", service_date: "2026-12-10", dropoff_location: "Nosara" }),
    ],
    TODAY,
  );
  assert.deepEqual(due.map((d) => d.email), ["new@example.com", "old@example.com"]);
});

test("a name is a key only when it can tell two people apart", () => {
  assert.equal(nameKey("  Saneeta   RAI "), "saneeta rai");
  assert.equal(nameKey("José Peña"), "jose pena");
  for (const vague of ["J", "Amy", "", null, "traveler"]) assert.equal(nameKey(vague), null, String(vague));
});

test("airports and driver names as the panel writes them", () => {
  for (const place of ["LIR - Liberia Int. Airport", "SJO - Juan Santamaria Int. Airport", "Aeropuerto de Liberia", "Daniel Oduber"]) {
    assert.equal(endsAtAirport(place), true, place);
  }
  for (const place of ["Liberia centro", "Tamarindo", "San José Downtown", "", null]) {
    assert.equal(endsAtAirport(place), false, String(place));
  }
  assert.equal(driverFirstName("Julio Cespedes"), "Julio");
  assert.equal(driverFirstName("  Rodolfo Rodríguez "), "Rodolfo");
  assert.equal(driverFirstName("Fernando"), "Fernando");
  for (const notAName of ["", null, "Por confirmar", "Julio / Diego", "Julio y Diego", "Chofer 2", "TBD", "Al", "Sin asignar"]) {
    assert.equal(driverFirstName(notAName), null, String(notAName));
  }
});
