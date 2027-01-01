// Who gets "Your trip, step by step" and when (src/lib/howItWorksDue.ts).
// The email goes only to a booking that is paid (owner's rule, 01-01-2027):
// sent along with the "payment pending" email, customers read it as a
// confirmation and wrote to ask whether their payment had gone through. A
// wrong answer here writes to somebody who has not paid, or twice, so each
// rule has its case. Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import { HOW_IT_WORKS_MAX_PER_RUN, dueHowItWorks } from "../src/lib/howItWorksDue.ts";

const TODAY = "2027-01-01";
let n = 0;

/** A paid web leg of a booking that is due; every field can be overridden. */
function row(over = {}) {
  n += 1;
  return {
    id: `row-${n}`,
    booking_code: "RP-TEST01",
    company: "ruta",
    source: "web",
    status: "confirmed",
    customer_email: "ana@example.com",
    service_date: "2027-01-10",
    paid_at: "2027-01-01",
    how_it_works_sent_at: null,
    ...over,
  };
}

const codes = (rows, today = TODAY) => dueHowItWorks(rows, today).map((b) => b.bookingCode);

test("a paid booking is due, an unpaid one is not", () => {
  const paid = row();
  const [booking] = dueHowItWorks([paid], TODAY);
  assert.equal(booking.bookingCode, "RP-TEST01");
  assert.equal(booking.email, "ana@example.com");
  assert.deepEqual(booking.rowIds, [paid.id]);
  assert.equal(booking.nextService, "2027-01-10");
  assert.equal(booking.lastService, "2027-01-10");
  assert.deepEqual(codes([row({ paid_at: null, status: "pending" })]), []);
});

test("a booking with one leg still owed waits for it", () => {
  assert.deepEqual(codes([row(), row({ service_date: "2027-01-14", paid_at: null, status: "pending" })]), []);
});

test("a cancelled booking and a quote are never written to", () => {
  assert.deepEqual(codes([row({ status: "cancelled" })]), []);
  assert.deepEqual(codes([row({ status: "quote" })]), []);
  // A cancelled leg does not hold the rest of the booking back, even unpaid.
  assert.deepEqual(codes([row(), row({ status: "cancelled", paid_at: null })]), ["RP-TEST01"]);
});

test("nobody gets it twice: one marked row marks the whole booking", () => {
  const sentAt = "2027-01-01T15:00:00Z";
  assert.deepEqual(codes([row({ how_it_works_sent_at: sentAt })]), []);
  // A leg added to the booking after the email went out does not send it again.
  assert.deepEqual(codes([row({ how_it_works_sent_at: sentAt }), row({ service_date: "2027-01-14" })]), []);
  // The mark counts on a cancelled leg and on a leg entered by hand too.
  assert.deepEqual(codes([row(), row({ status: "cancelled", how_it_works_sent_at: sentAt })]), []);
  assert.deepEqual(codes([row(), row({ source: "whatsapp", how_it_works_sent_at: sentAt })]), []);
});

test("a booking whose last service has passed is left alone; one today still counts", () => {
  assert.deepEqual(codes([row({ service_date: "2026-12-31" })]), []);
  assert.deepEqual(codes([row({ service_date: TODAY })]), ["RP-TEST01"]);
  // Paid late, with the first leg already driven: the next one is what counts.
  const [booking] = dueHowItWorks(
    [row({ service_date: "2026-12-30", status: "completed" }), row({ service_date: "2027-01-05" })],
    TODAY,
  );
  assert.equal(booking.nextService, "2027-01-05");
  assert.equal(booking.lastService, "2027-01-05");
});

test("a booking without a customer email is skipped", () => {
  assert.deepEqual(codes([row({ customer_email: null })]), []);
  assert.deepEqual(codes([row({ customer_email: "  " })]), []);
  assert.deepEqual(codes([row({ customer_email: "not an address" })]), []);
  // The address of another leg of the same booking serves.
  const [booking] = dueHowItWorks(
    [row({ customer_email: null }), row({ customer_email: " ana@example.com ", service_date: "2027-01-14" })],
    TODAY,
  );
  assert.equal(booking.email, "ana@example.com");
});

test("only bookings made on the website: WhatsApp, email and agency sales are not", () => {
  for (const source of ["whatsapp", "email", "agency", "phone", null]) {
    assert.deepEqual(codes([row({ source })]), []);
  }
  // A leg entered by hand next to the web ones is not counted.
  const web = row();
  const [booking] = dueHowItWorks(
    [web, row({ source: "whatsapp", paid_at: null, service_date: "2027-01-20" })],
    TODAY,
  );
  assert.deepEqual(booking.legs, [web]);
  assert.equal(booking.lastService, "2027-01-10");
  // Both rows are marked, so the hand-entered one never sends it again.
  assert.equal(booking.rowIds.length, 2);
});

test("a booking typed in the panel and paid through its pay link counts as the website's", () => {
  // The pay link ties the panel row to a stored booking: the customer pays on the site like anyone else.
  const linked = { source: "whatsapp", external_ref: "ruta:RP-TEST01:1" };
  assert.deepEqual(codes([row(linked)]), ["RP-TEST01"]);
  // Still owed, it waits like any other.
  assert.deepEqual(codes([row({ ...linked, paid_at: null, status: "pending" })]), []);
  // A reference of the other site, or none, is not a booking of this website.
  assert.deepEqual(codes([row({ source: "whatsapp", external_ref: "cwt:booking:booking_1:S1" })]), []);
  assert.deepEqual(codes([row({ source: "whatsapp", external_ref: null })]), []);
});

test("only Ruta Pacifico's rows: Can't Wait Travel sends its own", () => {
  assert.deepEqual(codes([row({ company: "cwt", booking_code: "CWT-2027-001" })]), []);
  // A row without a company is Can't Wait Travel's (the column's default).
  assert.deepEqual(codes([row({ company: null })]), []);
  assert.deepEqual(codes([row({ company: "ruta" })]), ["RP-TEST01"]);
});

test("several legs of one booking make one email", () => {
  const legs = [
    row({ service_date: "2027-01-14" }),
    row({ service_date: "2027-01-10" }),
    row({ service_date: "2027-01-18" }),
  ];
  const due = dueHowItWorks(legs, TODAY);
  assert.equal(due.length, 1);
  assert.deepEqual(
    due[0].legs.map((l) => l.service_date),
    ["2027-01-10", "2027-01-14", "2027-01-18"],
  );
  assert.deepEqual([...due[0].rowIds].sort(), legs.map((l) => l.id).sort());
  assert.equal(due[0].nextService, "2027-01-10");
  assert.equal(due[0].lastService, "2027-01-18");
});

test("the nearest service goes first, and a row without a booking code is ignored", () => {
  const rows = [
    row({ booking_code: "RP-TEST03", service_date: "2027-02-01" }),
    row({ booking_code: "RP-TEST02", service_date: "2027-01-03" }),
    row({ booking_code: "RP-TEST04", service_date: "2027-01-03" }),
    row({ booking_code: null }),
    row({ booking_code: "  " }),
  ];
  assert.deepEqual(codes(rows), ["RP-TEST02", "RP-TEST04", "RP-TEST03"]);
});

test("a run sends ten at most", () => {
  assert.equal(HOW_IT_WORKS_MAX_PER_RUN, 10);
});
