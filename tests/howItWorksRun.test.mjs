// The run that sends "Your trip, step by step" to paid web bookings
// (src/lib/howItWorksRun.ts), against a panel held in memory. Nothing is
// sent: the emails are captured on their way to the mail service. A mistake
// here writes to a customer twice, or to many at once, so the marks, the dry
// run and the cap each have their case. Run with `npm test`.

import assert from "node:assert/strict";
import { register } from "node:module";
import { beforeEach, test } from "node:test";

register("./aliasHooks.mjs", import.meta.url);

process.env.RESEND_API_KEY = "test-key";
process.env.EMAIL_FROM = "Ruta Pacifico <reservations@example.test>";
process.env.EMAIL_NOTIFICATIONS_TO = "reservations@example.test";
const sent = [];
/** What the mail service answers; a test swaps it to make a send fail. */
let answer = () => new Response(JSON.stringify({ id: "test" }), { status: 200 });
globalThis.fetch = async (_url, init) => {
  sent.push(JSON.parse(init.body));
  return answer();
};

const { panelTrips, sendDueHowItWorks } = await import("../src/lib/howItWorksRun.ts");
const { sendBookingEmails } = await import("../src/lib/bookingEmails.ts");

/**
 * The part of the database client the run uses, over plain arrays.
 * `failSelect` names a table that cannot be read; `failUpdates` makes every
 * write to the panel fail.
 */
function fakeDb(tables, opts = {}) {
  const from = (table) => {
    const tests = [];
    let patch = null;
    let limit = Infinity;
    let order = null;
    const run = () => {
      if (patch ? opts.failUpdates : opts.failSelect === table) {
        return { data: null, error: { message: `${table} is not available` } };
      }
      let rows = (tables[table] ?? []).filter((row) => tests.every((t) => t(row)));
      if (patch) {
        for (const row of rows) Object.assign(row, patch);
      } else {
        if (order) {
          const dir = order.ascending === false ? -1 : 1;
          rows = [...rows].sort((a, b) => dir * String(a[order.col] ?? "").localeCompare(String(b[order.col] ?? "")));
        }
        rows = rows.slice(0, limit);
      }
      return { data: rows.map((row) => ({ ...row })), error: null };
    };
    const q = {
      select: () => q,
      update: (values) => ((patch = values), q),
      eq: (col, value) => (tests.push((row) => row[col] === value), q),
      neq: (col, value) => (tests.push((row) => row[col] !== value), q),
      in: (col, values) => (tests.push((row) => values.includes(row[col])), q),
      gte: (col, value) => (tests.push((row) => String(row[col] ?? "") >= value), q),
      is: (col, value) => (tests.push((row) => (row[col] ?? null) === value), q),
      // Only the "starts with" form the run uses: 'prefix%'.
      like: (col, pattern) => (tests.push((row) => String(row[col] ?? "").startsWith(pattern.replace(/%$/, ""))), q),
      not: (col, op, value) => {
        if (op === "is" && value === null) tests.push((row) => (row[col] ?? null) !== null);
        else if (op === "in") tests.push((row) => !String(value).replace(/[()"]/g, "").split(",").includes(String(row[col])));
        else throw new Error(`not(${op}) is not part of this fake`);
        return q;
      },
      order: (col, how = {}) => ((order = { col, ascending: how.ascending }), q),
      limit: (count) => ((limit = count), q),
      maybeSingle: async () => {
        const { data, error } = run();
        return { data: data?.[0] ?? null, error };
      },
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return q;
  };
  return { from };
}

const NOW = new Date("2027-01-01T18:00:00Z"); // noon of January 1 in Costa Rica
let n = 0;

/** A paid web leg in the panel, as /api/bookings registers it; every field can be overridden. */
function leg(code, over = {}) {
  n += 1;
  return {
    id: `row-${n}`,
    booking_code: code,
    company: "ruta",
    source: "web",
    status: "confirmed",
    customer_email: `${code.toLowerCase()}@example.test`,
    customer_name: "Ana Mora",
    customer_language: "en",
    service_date: "2027-01-10",
    pickup_time: "13:00:00",
    pickup_location: "LIR Airport, United Airlines",
    dropoff_location: "Tamarindo, Hotel Diria",
    adults: 2,
    children: 0,
    flight_info: "UA2009",
    notes: null,
    child_seats: null,
    paid_at: "2027-01-01",
    how_it_works_sent_at: null,
    ...over,
  };
}

/** The booking as the website stores it when the card flow is on (`rp_bookings`). */
function stored(code, trips) {
  return {
    id: `rp-${code}`,
    created_at: "2026-12-30T15:00:00Z",
    confirmation_code: code,
    locale: "es",
    customer_name: "Ana Mora",
    customer_email: "typed-on-the-site@example.test",
    customer_phone: "+1 5550100",
    total_amount: 239,
    status: "confirmed",
    trips: trips.map((trip, i) => ({
      id: String(i + 1),
      from: "LIR - Liberia Int. Airport",
      to: "Tamarindo (Guanacaste)",
      duracion: "1,5 H",
      adults: 2,
      children: 0,
      flight: "UA2009",
      pickup: "United Airlines",
      dropoff: "Hotel Diria",
      vehicleKey: "staria",
      vehicleName: "Hyundai Staria",
      vehiclePax: "1 – 5 passengers",
      price: 239,
      isAirportPickup: true,
      ...trip,
    })),
  };
}

const run = (tables, opts = {}, db = fakeDb(tables)) => sendDueHowItWorks(db, { now: NOW, pauseMs: 0, ...opts });
const readable = (html) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

beforeEach(() => {
  sent.length = 0;
  answer = () => new Response(JSON.stringify({ id: "test" }), { status: 200 });
});

test("the booking emails no longer bring the step-by-step with them, paid or not", async () => {
  const booking = {
    name: "Ana Mora",
    email: "ana@example.test",
    phone: "+1 5550100",
    total: 239,
    confirmationCode: "RP-MAIL01",
    createdAt: "2027-01-01T15:00:00Z",
    locale: "en",
    trips: stored("RP-MAIL01", [{ date: "2027-01-10", time: "13:00" }]).trips,
  };
  await sendBookingEmails(booking);
  await sendBookingEmails({
    ...booking,
    paid: { transactionId: "tx-1", authCode: "123456", amount: 239, paidAt: "2027-01-01T15:05:00Z" },
  });
  // Each time, the customer's email and the internal copy did go out.
  assert.equal(sent.filter((mail) => !mail.scheduled_at && mail.subject.includes("RP-MAIL01")).length, 4);
  assert.deepEqual(
    sent.filter((mail) => /step by step|paso a paso/i.test(mail.subject)),
    [],
  );
});

test("writes once to each paid booking, to the address in the panel, and marks every row of it", async () => {
  const paid = [
    leg("RP-PAID01"),
    leg("RP-PAID01", { service_date: "2027-01-14", pickup_location: "Tamarindo, Hotel Diria", dropoff_location: "LIR Airport", flight_info: null }),
    leg("RP-PAID01", { status: "cancelled", paid_at: null }),
  ];
  const unpaid = leg("RP-OWES01", { paid_at: null, status: "pending" });
  const other = leg("CWT-2027-001", { company: "cwt" });
  const tables = { admin_bookings: [...paid, unpaid, other], rp_bookings: [] };

  const result = await run(tables);
  assert.equal(result.ok, true);
  assert.equal(result.dry, false);
  assert.deepEqual([result.sent, result.skipped, result.errors, result.waiting], [1, 0, 0, 0]);
  assert.deepEqual(result.codes.sent, ["RP-PAID01"]);
  assert.equal(sent.length, 1);
  assert.deepEqual([sent[0].to].flat(), ["rp-paid01@example.test"]);
  assert.equal(sent[0].subject, "Your trip, step by step · RP-PAID01");
  // Right away: the run itself is what waits for the payment.
  assert.equal(sent[0].scheduled_at, undefined);
  assert.ok(paid.every((row) => typeof row.how_it_works_sent_at === "string"));
  assert.equal(unpaid.how_it_works_sent_at, null);
  assert.equal(other.how_it_works_sent_at, null);

  // The next run has nobody left to write to.
  const again = await run(tables);
  assert.deepEqual([again.ok, again.sent, again.skipped, again.errors], [true, 0, 0, 0]);
  assert.equal(sent.length, 1);
});

test("a booking typed in the panel and paid through its pay link gets it too; one without a link does not", async () => {
  const linked = leg("RP-H300", { source: "whatsapp", external_ref: "ruta:RP-H300:1" });
  const byHand = leg("RP-H301", { source: "whatsapp", external_ref: null });
  const tables = { admin_bookings: [linked, byHand], rp_bookings: [stored("RP-H300", [{ date: "2027-01-10", time: "13:00" }])] };

  const result = await run(tables);
  assert.deepEqual([result.ok, result.sent, result.skipped, result.errors], [true, 1, 0, 0]);
  assert.deepEqual(result.codes.sent, ["RP-H300"]);
  assert.deepEqual(result.codes.from_panel, []);
  assert.equal(sent.length, 1);
  assert.equal(typeof linked.how_it_works_sent_at, "string");
  assert.equal(byHand.how_it_works_sent_at, null);
});

test("a booking the site only keeps in the panel is written from its panel rows", async () => {
  const rows = [
    leg("RP-PANEL1", {
      children: 2,
      child_seats: { infant: 0, seat: 1, booster: 1 },
      notes: "Please call on arrival · Parada para almorzar (aprox. 1.5 h) · Interno: parada para almorzar cobrada, US$45",
    }),
    leg("RP-PANEL1", { service_date: "2027-01-12", pickup_time: "10:30", pickup_location: "Tamarindo, Hotel Diria", dropoff_location: "Full day at Las Catalinas (return at 6:30 PM)", flight_info: null }),
  ];
  const result = await run({ admin_bookings: rows, rp_bookings: [] });
  assert.deepEqual(result.codes.sent, ["RP-PANEL1"]);
  assert.deepEqual(result.codes.from_panel, ["RP-PANEL1"]);

  const text = readable(sent[0].html);
  assert.match(text, /LIR Airport → Tamarindo/);
  assert.match(text, /LIR Airport, United Airlines/);
  assert.match(text, /Tamarindo, Hotel Diria/);
  assert.match(text, /1:00 PM/);
  assert.match(text, /UA2009/);
  // Nothing the owner or the customer wrote in the notes reaches the email.
  assert.doesNotMatch(text, /Interno|cobrada|Please call/);

  const trips = panelTrips(rows);
  assert.equal(trips[0].lunchStop, true);
  assert.deepEqual(trips[0].childSeats, { infant: 0, seat: 1, booster: 1 });
  assert.equal(trips[0].isAirportPickup, true);
  assert.equal(trips[1].dayService, "las-catalinas-day");
  assert.equal(trips[1].dropoff, "Tamarindo, Hotel Diria");
  assert.equal(trips[1].lunchStop, undefined);
});

test("what the customer typed as the address never turns a hotel pickup into an airport arrival", () => {
  const [trip] = panelTrips([
    leg("RP-PANEL2", { pickup_location: "La Fortuna, cabin on the road to the airport", dropoff_location: "Monteverde, Hotel Belmar" }),
  ]);
  assert.equal(trip.from, "La Fortuna");
  assert.equal(trip.to, "Monteverde");
  assert.equal(trip.isAirportPickup, false);
  assert.equal(trip.pickup, "La Fortuna, cabin on the road to the airport");
});

test("a panel row without a clock time or a place is skipped, unmarked, and named", async () => {
  const noTime = leg("RP-NOTIME", { pickup_time: null });
  const words = leg("RP-WORDS1", { pickup_time: "por confirmar" });
  const noPlace = leg("RP-NOPLAC", { dropoff_location: " " });
  const fine = leg("RP-FINE01");
  const result = await run({ admin_bookings: [noTime, words, noPlace, fine], rp_bookings: [] });
  assert.deepEqual(result.codes.sent, ["RP-FINE01"]);
  assert.deepEqual(
    result.codes.skipped.map((s) => s.code).sort(),
    ["RP-NOPLAC", "RP-NOTIME", "RP-WORDS1"],
  );
  assert.ok(result.codes.skipped.every((s) => s.reason === "a panel row has no clock time or no place"));
  assert.ok([noTime, words, noPlace].every((row) => row.how_it_works_sent_at === null));
  assert.equal(sent.length, 1);
});

test("a time the owner typed by hand is read as he wrote it, morning or afternoon", () => {
  const time = (pickup_time) => panelTrips([leg("RP-CLOCK1", { pickup_time })])?.[0].time ?? null;
  assert.equal(time("9:05"), "09:05");
  assert.equal(time("14:30:00"), "14:30");
  assert.equal(time("2:30 PM"), "14:30");
  assert.equal(time("12:15 a. m."), "00:15");
  assert.equal(time("12:00 pm"), "12:00");
  assert.equal(time("25:00"), null);
  assert.equal(time("13:00 PM"), null);
  assert.equal(time("10:30 aprox"), null);
});

test("the booking the website stored is used while it says what the panel says", async () => {
  const row = leg("RP-CARD01");
  const tables = {
    admin_bookings: [row],
    rp_bookings: [stored("RP-CARD01", [{ date: "2027-01-10", time: "13:00" }])],
  };
  const result = await run(tables);
  assert.deepEqual(result.codes.sent, ["RP-CARD01"]);
  assert.deepEqual(result.codes.from_panel, []);
  // The stored booking's language and route names; the panel's address for the customer.
  assert.equal(sent[0].subject, "Tu viaje, paso a paso · RP-CARD01");
  assert.deepEqual([sent[0].to].flat(), ["rp-card01@example.test"]);
  assert.match(readable(sent[0].html), /LIR - Liberia Int\. Airport → Tamarindo \(Guanacaste\)/);
});

test("a time changed in the panel wins over the stored booking", async () => {
  const row = leg("RP-CARD02", { pickup_time: "15:30:00" });
  const tables = {
    admin_bookings: [row],
    rp_bookings: [stored("RP-CARD02", [{ date: "2027-01-10", time: "13:00" }])],
  };
  const result = await run(tables);
  assert.deepEqual(result.codes.sent, ["RP-CARD02"]);
  assert.deepEqual(result.codes.from_panel, ["RP-CARD02"]);
  const text = readable(sent[0].html);
  assert.match(text, /3:30 PM/);
  assert.doesNotMatch(text, /1:00 PM/);
});

test("a stored booking that cannot be read is skipped, unmarked, and tried again", async () => {
  const row = leg("RP-CARD03");
  const tables = {
    admin_bookings: [row],
    rp_bookings: [stored("RP-CARD03", [{ date: "2027-01-10", time: "13:00" }])],
  };
  const down = await run(tables, {}, fakeDb(tables, { failSelect: "rp_bookings" }));
  assert.deepEqual([down.ok, down.sent, down.skipped], [true, 0, 1]);
  assert.deepEqual(down.codes.skipped, [{ code: "RP-CARD03", reason: "the booking could not be read" }]);
  assert.equal(sent.length, 0);
  assert.equal(row.how_it_works_sent_at, null);

  const back = await run(tables);
  assert.deepEqual(back.codes.sent, ["RP-CARD03"]);
  assert.deepEqual(back.codes.from_panel, []);
});

test("a dry run names the bookings and neither sends nor marks", async () => {
  const row = leg("RP-DRY001");
  const result = await run({ admin_bookings: [row], rp_bookings: [] }, { dry: true });
  assert.deepEqual([result.ok, result.dry, result.sent, result.skipped, result.errors], [true, true, 0, 0, 0]);
  assert.deepEqual(result.codes.would_send, ["RP-DRY001"]);
  assert.equal(sent.length, 0);
  assert.equal(row.how_it_works_sent_at, null);
});

test("a send that fails leaves the booking unmarked, and the next run tries again", async () => {
  const row = leg("RP-FAIL01");
  const tables = { admin_bookings: [row], rp_bookings: [] };
  answer = () => new Response(JSON.stringify({ message: "rate limited" }), { status: 429 });

  const failed = await run(tables);
  assert.deepEqual([failed.ok, failed.sent, failed.errors], [true, 0, 1]);
  assert.deepEqual(failed.codes.errors, [{ code: "RP-FAIL01", reason: "send failed" }]);
  assert.equal(row.how_it_works_sent_at, null);

  answer = () => new Response(JSON.stringify({ id: "test" }), { status: 200 });
  const retried = await run(tables);
  assert.deepEqual(retried.codes.sent, ["RP-FAIL01"]);
  assert.equal(typeof row.how_it_works_sent_at, "string");
});

test("a run writes to ten bookings at most, the nearest services first", async () => {
  const codes = Array.from({ length: 12 }, (_, i) => `RP-CAP${String(i + 1).padStart(3, "0")}`);
  // The later the code, the nearer its service.
  const panel = codes.map((code, i) => leg(code, { service_date: `2027-01-${String(30 - i).padStart(2, "0")}` }));
  const tables = { admin_bookings: panel, rp_bookings: [] };

  const first = await run(tables);
  assert.deepEqual([first.ok, first.sent, first.waiting], [true, 10, 2]);
  assert.deepEqual(first.codes.sent, [...codes].reverse().slice(0, 10));
  assert.deepEqual(first.codes.waiting, ["RP-CAP002", "RP-CAP001"]);
  assert.equal(sent.length, 10);

  const second = await run(tables);
  assert.deepEqual([second.ok, second.sent, second.waiting], [true, 2, 0]);
  assert.equal(sent.length, 12);
  assert.equal(new Set(sent.map((mail) => [mail.to].flat()[0])).size, 12);
});

test("nothing is sent when the panel cannot be read or marked, nor past the deadline", async () => {
  const row = leg("RP-DOWN01");
  const tables = { admin_bookings: [row], rp_bookings: [] };

  const unread = await run(tables, {}, fakeDb(tables, { failSelect: "admin_bookings" }));
  assert.equal(unread.ok, false);
  assert.match(unread.error, /query failed/);

  const unmarked = await run(tables, {}, fakeDb(tables, { failUpdates: true }));
  assert.deepEqual([unmarked.ok, unmarked.sent, unmarked.errors], [true, 0, 1]);
  assert.deepEqual(unmarked.codes.errors, [{ code: "RP-DOWN01", reason: "claim failed" }]);

  const late = await run(tables, { deadline: Date.now() - 1 });
  assert.deepEqual([late.ok, late.sent, late.waiting], [true, 0, 1]);

  assert.equal(sent.length, 0);
  assert.equal(row.how_it_works_sent_at, null);
});
