// The payment link the owner sends from the panel joins the conversation of
// the booking email through a reference both sides work out from the booking
// code (src/lib/bookingThread.ts). Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import { bookingThreadHeaders, bookingThreadId } from "../src/lib/bookingThread.ts";

// What the mail panel accepts as a Message-ID (isMessageId in cwt-web/reservas-app/src/lib/mail/core.ts).
const MESSAGE_ID = /^<[^<>\s]+@[^<>\s]+>$/;

test("a booking has one reference, the same every time", () => {
  assert.equal(bookingThreadId("RP-FYA3GN"), "<booking.RP-FYA3GN@rutapacifico.com>");
  assert.equal(bookingThreadId(" RP-FYA3GN "), bookingThreadId("RP-FYA3GN"));
  assert.notEqual(bookingThreadId("RP-FYA3GN"), bookingThreadId("RP-FYA3GM"));
});

test("the reference is a Message-ID the panel can answer", () => {
  for (const code of ["RP-FYA3GN", "RP-H129", "RP-2H9CUT"]) assert.match(bookingThreadId(code), MESSAGE_ID);
  // Nothing in a code can break the header.
  assert.match(bookingThreadId("RP <x>@y\r\nBcc: z"), MESSAGE_ID);
});

test("booking emails carry it in References", () => {
  assert.deepEqual(bookingThreadHeaders("RP-FYA3GN"), { References: "<booking.RP-FYA3GN@rutapacifico.com>" });
});
