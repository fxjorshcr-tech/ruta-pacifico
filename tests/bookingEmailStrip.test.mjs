// The internal copy of a booking email is the customer's email with a strip
// on top (phone, language, child seats and what the provider is paid). The
// panel quotes that copy, with its design, under the payment link it sends
// inside the booking's conversation, and cuts the strip out first
// (customerCopyHtml in cwt-web/reservas-app/src/lib/mail/core.ts): what the
// customer sees quoted must be the email they received. This holds the real
// template to what the panel relies on. Run with `npm test`.

import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register("./aliasHooks.mjs", import.meta.url);

// Nothing is sent: the emails are captured on their way to the mail service.
process.env.RESEND_API_KEY = "test-key";
process.env.EMAIL_FROM = "Ruta Pacifico <reservations@example.test>";
process.env.EMAIL_NOTIFICATIONS_TO = "reservations@example.test";
const sent = [];
globalThis.fetch = async (_url, init) => {
  sent.push(JSON.parse(init.body));
  return new Response(JSON.stringify({ id: "test" }), { status: 200 });
};

const { sendBookingEmails } = await import("../src/lib/bookingEmails.ts");

const MARK = "Hit Reply to answer the customer directly";
const trip = (over) => ({
  duracion: "3 H", adults: 2, children: 2, vehicleKey: "staria", vehicleName: "Hyundai Staria",
  vehiclePax: "1 – 5 passengers", isAirportPickup: false, ...over,
});
const booking = {
  name: "Amanda Example", email: "amanda@example.test", phone: "+1 5550100", total: 485,
  confirmationCode: "RP-TEST01", createdAt: "2026-12-27T01:35:00Z", locale: "en",
  trips: [
    trip({ id: "1", from: "LIR - Liberia Int. Airport", to: "La Fortuna (Arenal)", date: "2027-03-06", time: "11:30", flight: "UA2009", pickup: "United Airlines", dropoff: "Baldi Hot Springs", price: 219, isAirportPickup: true, childSeats: { infant: 0, seat: 1, booster: 1 } }),
    trip({ id: "2", from: "La Fortuna (Arenal)", to: "Flamingo (Guanacaste)", duracion: "4,5 H", date: "2027-03-09", time: "11:30", pickup: "Baldi Hot Springs", dropoff: "Margaritaville Beach Resort", price: 249 }),
  ],
};

/** The hidden preview line differs between the two copies and is not part of what is read. */
const PREHEADER = /<div style="display:none[^"]*">[\s\S]*?<\/div>/;
const norm = (html) => html.replace(PREHEADER, "").replace(/\s+/g, " ").replace(/> </g, "><").trim();
const readable = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

async function bookingEmails(input) {
  sent.length = 0;
  await sendBookingEmails(input);
  const mails = sent.filter((mail) => mail.subject.includes(input.confirmationCode) && !mail.scheduled_at);
  const copy = mails.find((mail) => mail.html.includes(MARK));
  const customer = mails.find((mail) => !mail.html.includes(MARK) && mail.to.includes(input.email));
  assert.ok(copy && customer, "both booking emails are built");
  return { copy: copy.html, customer: customer.html };
}

/** The strip as the panel finds it: the table around the "Hit Reply" line. */
function strip(copy) {
  const mark = copy.indexOf(MARK);
  const start = copy.lastIndexOf("<table", mark);
  const end = copy.indexOf("</table>", mark) + "</table>".length;
  return { start, end, html: copy.slice(start, end) };
}

for (const [label, input] of [
  ["a booking waiting for its payment link", booking],
  ["a booking paid by card", { ...booking, paid: { transactionId: "tx-1", authCode: "123456", amount: 485, paidAt: "2026-12-27T01:40:00Z" } }],
]) {
  test(`the internal strip is one block the panel can cut out: ${label}`, async () => {
    const { copy, customer } = await bookingEmails(input);
    assert.equal(copy.split(MARK).length - 1, 1, "the line that ends the strip appears once");
    const block = strip(copy);
    assert.equal(block.html.split("<table").length - 1, 1, "the strip is a single table");
    // Everything only we should read is inside it: the phone, and what the provider is paid for the seats.
    assert.ok(block.html.includes("5550100"));
    assert.match(readable(block.html), /Al proveedor|Sillas/);
    // The line is the last thing read in the strip.
    const after = readable(block.html.slice(block.html.indexOf(MARK)));
    assert.match(after, /^Hit Reply to answer the customer directly\. Booked [^<]+\(Costa Rica time\)$/);
    // Without the strip, the copy is the email the customer received.
    const without = copy.slice(0, block.start) + copy.slice(block.end);
    assert.equal(norm(without), norm(customer));
    assert.ok(!without.includes("5550100"));
  });
}
