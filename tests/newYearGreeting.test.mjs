// The Happy New Year 2027 greeting (src/lib/newYearGreeting.ts): what the
// email says and the run that hands each one to the email provider. A
// mistake here writes to every customer at once, twice, or at the wrong
// hour, so each rule has its case. Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  GREETING_MAX_ATTEMPTS,
  NEW_YEAR_ART_URL,
  NEW_YEAR_CLOSES_AT,
  NEW_YEAR_SEND_AT,
  cancelGreetings,
  checkGreetings,
  greetingName,
  renderNewYearEmail,
  scheduleGreetings,
} from "../src/lib/newYearGreeting.ts";

const EVENING = Date.parse("2027-01-01T02:00:00.000Z"); // 8:00 p.m. of December 31 in Costa Rica
const NO_QUOTA = { daily: null, monthly: null };

function row(id, over = {}) {
  return { id, email: `customer${id}@example.com`, first_name: "Amanda", lang: "en", attempts: 0, resend_id: null, status: "pending", ...over };
}

function fakeStore(rows) {
  return {
    rows,
    async list(statuses, limit) {
      return rows.filter((r) => statuses.includes(r.status)).slice(0, limit).map((r) => ({ ...r }));
    },
    async claim(id) {
      const found = rows.find((r) => r.id === id);
      if (!found || found.status !== "pending") return false;
      found.status = "sending";
      return true;
    },
    async update(id, patch) {
      Object.assign(rows.find((r) => r.id === id), patch);
    },
    async counts() {
      const counts = {};
      for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
      return counts;
    },
  };
}

function fakeMailer(answer = (_mail, n) => ({ ok: true, status: 200, id: `re_${n}`, quota: NO_QUOTA })) {
  const sent = [];
  const canceled = [];
  const events = {};
  const mailer = {
    async send(mail) {
      sent.push(mail);
      return answer(mail, sent.length);
    },
    async retrieve(id) {
      return { ok: true, status: 200, id, lastEvent: events[id] ?? "scheduled", quota: NO_QUOTA };
    },
    async cancel(id) {
      canceled.push(id);
      return { ok: true, status: 200, id, quota: NO_QUOTA };
    },
  };
  return { mailer, sent, canceled, events };
}

const run = (now = EVENING) => ({ now, deadline: Date.now() + 60_000, pauseMs: 0 });

test("the greeting goes out at midnight of January 1, 2027 in Costa Rica", () => {
  const when = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Costa_Rica", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(NEW_YEAR_SEND_AT));
  assert.equal(when, "2027-01-01, 00:00");
  assert.equal(Date.parse(NEW_YEAR_CLOSES_AT) - Date.parse(NEW_YEAR_SEND_AT), 24 * 3600 * 1000);
});

test("it says the text the owner approved, in English", () => {
  const mail = renderNewYearEmail({ firstName: "Amanda", lang: "en" });
  assert.equal(mail.subject, "Happy New Year from Ruta Pacífico");
  assert.equal(mail.text, [
    "Hi Amanda,",
    "",
    "Happy New Year! Thank you for choosing us. We wish you a 2027 full of good trips.",
    "",
    "Pura vida,",
    "Jorge",
    "Ruta Pacífico",
    "",
    "You are receiving this email because you booked a transfer with Ruta Pacífico.",
    "https://rutapacifico.com",
  ].join("\n"));
  assert.ok(mail.html.includes("Hi Amanda,"));
  assert.ok(mail.html.includes(`src="${NEW_YEAR_ART_URL}"`));
  assert.equal(NEW_YEAR_ART_URL, "https://rutapacifico.com/brand/happy-new-year-2027.jpg");
});

test("it goes in Spanish to whoever booked in Spanish, and in English to everybody else", () => {
  const es = renderNewYearEmail({ firstName: "Marisol", lang: "es" });
  assert.equal(es.lang, "es");
  assert.equal(es.subject, "¡Feliz Año Nuevo de parte de Ruta Pacífico!");
  assert.ok(es.text.includes("Hola, Marisol:"));
  assert.ok(es.text.includes("¡Feliz Año Nuevo! Gracias por elegirnos. Te deseamos un 2027 lleno de buenos viajes."));
  assert.ok(es.html.includes('<html lang="es">'));
  assert.equal(renderNewYearEmail({ firstName: "Hans", lang: "de" }).lang, "en");
  assert.equal(renderNewYearEmail({ firstName: "Hans", lang: null }).lang, "en");
});

test("it greets by one plain first name, or by none", () => {
  assert.equal(greetingName("Amanda"), "Amanda");
  assert.equal(greetingName(" Maria-Dolores "), "Maria-Dolores");
  assert.equal(greetingName("Andréanne"), "Andréanne");
  assert.equal(greetingName("O'Neil"), "O'Neil");
  for (const bad of ["Amanda Smith", "A", "R2D2", "ab@cd.com", "<b>Bo</b>", "", null, undefined]) {
    assert.equal(greetingName(bad), null);
  }
  assert.ok(renderNewYearEmail({ firstName: "Travel Agency 24", lang: "en" }).text.startsWith("Hi,\n"));
  assert.ok(renderNewYearEmail({ firstName: null, lang: "es" }).text.startsWith("Hola:\n"));
  assert.ok(!renderNewYearEmail({ firstName: "<script>", lang: "en" }).html.includes("<script>"));
});

test("every pending greeting is scheduled for midnight, once", async () => {
  const store = fakeStore([row(1), row(2, { lang: "es", first_name: "Juan" }), row(3), row(4, { status: "canceled" })]);
  const { mailer, sent } = fakeMailer();
  const first = await scheduleGreetings(store, mailer, run());
  assert.deepEqual(
    { scheduled: first.scheduled, failed: first.failed, waiting: first.waiting, stopped: first.stopped, sendAt: first.sendAt },
    { scheduled: 3, failed: 0, waiting: 0, stopped: null, sendAt: NEW_YEAR_SEND_AT },
  );
  assert.deepEqual(sent.map((m) => m.to), ["customer1@example.com", "customer2@example.com", "customer3@example.com"]);
  assert.ok(sent.every((m) => m.scheduledAt === NEW_YEAR_SEND_AT));
  assert.ok(sent[1].subject.startsWith("¡Feliz Año Nuevo"));
  assert.deepEqual(store.rows.slice(0, 3).map((r) => [r.status, r.resend_id]), [["scheduled", "re_1"], ["scheduled", "re_2"], ["scheduled", "re_3"]]);
  assert.equal(store.rows[3].status, "canceled");

  const second = await scheduleGreetings(store, mailer, run());
  assert.equal(second.scheduled, 0);
  assert.equal(sent.length, 3);
});

test("it is sent right away once midnight is two minutes off, and to nobody a day later", async () => {
  const late = fakeStore([row(1)]);
  const lateMail = fakeMailer();
  const result = await scheduleGreetings(late, lateMail.mailer, run(Date.parse(NEW_YEAR_SEND_AT) - 60_000));
  assert.equal(result.sendAt, null);
  assert.equal(lateMail.sent[0].scheduledAt, undefined);
  assert.equal(late.rows[0].status, "sent");

  const closed = fakeStore([row(1)]);
  const closedMail = fakeMailer();
  const after = await scheduleGreetings(closed, closedMail.mailer, run(Date.parse(NEW_YEAR_CLOSES_AT)));
  assert.equal(after.stopped, "closed");
  assert.equal(closedMail.sent.length, 0);
  assert.equal(closed.rows[0].status, "pending");
});

test("a row another run already took is never sent, and a run stops at its cap", async () => {
  const store = fakeStore([row(1), row(2), row(3), row(4)]);
  const original = store.claim;
  store.claim = async (id) => (id === 2 ? false : original(id));
  const { mailer, sent } = fakeMailer();
  const result = await scheduleGreetings(store, mailer, { ...run(), max: 3 });
  assert.deepEqual(sent.map((m) => m.to), ["customer1@example.com", "customer3@example.com"]);
  assert.equal(result.scheduled, 2);
  assert.equal(result.waiting, 2);
});

test("a failed send goes back to the list, and is given up after three tries", async () => {
  const store = fakeStore([row(1), row(2, { attempts: GREETING_MAX_ATTEMPTS - 1 }), row(3)]);
  const { mailer } = fakeMailer((mail, n) =>
    mail.to === "customer3@example.com"
      ? { ok: true, status: 200, id: `re_${n}`, quota: NO_QUOTA }
      : { ok: false, status: 500, error: "Resend 500: boom", quota: NO_QUOTA });
  const result = await scheduleGreetings(store, mailer, run());
  assert.deepEqual([result.scheduled, result.failed, result.waiting, result.stopped], [1, 2, 1, null]);
  assert.deepEqual([store.rows[0].status, store.rows[0].attempts, store.rows[0].error, store.rows[0].resend_id], ["pending", 1, "Resend 500: boom", null]);
  assert.deepEqual([store.rows[1].status, store.rows[1].attempts], ["failed", GREETING_MAX_ATTEMPTS]);
  assert.equal(store.rows[2].status, "scheduled");
});

test("the run stops at once when the plan is out of quota or the key is refused", async () => {
  const quota = fakeStore([row(1), row(2)]);
  const quotaMail = fakeMailer(() => ({ ok: false, status: 429, errorName: "daily_quota_exceeded", error: "Resend 429", quota: NO_QUOTA }));
  const out = await scheduleGreetings(quota, quotaMail.mailer, run());
  assert.deepEqual([out.scheduled, out.failed, out.waiting, out.stopped], [0, 1, 2, "quota"]);
  assert.equal(quotaMail.sent.length, 1);
  assert.deepEqual([quota.rows[0].status, quota.rows[0].attempts], ["pending", 0]);

  const auth = fakeStore([row(1), row(2)]);
  const authMail = fakeMailer(() => ({ ok: false, status: 403, error: "Resend 403", quota: NO_QUOTA }));
  assert.equal((await scheduleGreetings(auth, authMail.mailer, run())).stopped, "auth");
  assert.equal(authMail.sent.length, 1);
});

test("on the free plan the run stops after the first email, unless the owner said to go on", async () => {
  const free = (_mail, n) => ({ ok: true, status: 200, id: `re_${n}`, quota: { daily: "37", monthly: "410" } });
  const store = fakeStore([row(1), row(2), row(3)]);
  const { mailer, sent } = fakeMailer(free);
  const result = await scheduleGreetings(store, mailer, run());
  assert.deepEqual([result.scheduled, result.waiting, result.stopped, result.quota], [1, 2, "free_plan", { daily: "37", monthly: "410" }]);
  assert.equal(sent.length, 1);

  const again = await scheduleGreetings(store, mailer, { ...run(), allowFreePlan: true });
  assert.deepEqual([again.scheduled, again.waiting, again.stopped], [2, 0, null]);
});

test("afterwards each row says what became of its email", async () => {
  const store = fakeStore([
    row(1, { status: "scheduled", resend_id: "re_1" }),
    row(2, { status: "scheduled", resend_id: "re_2" }),
    row(3, { status: "scheduled", resend_id: "re_3" }),
    row(4),
  ]);
  const { mailer, events } = fakeMailer();
  events.re_2 = "delivered";
  events.re_3 = "canceled";
  const result = await checkGreetings(store, mailer, run());
  assert.deepEqual(result, { checked: 3, of: 3, events: { scheduled: 1, delivered: 1, canceled: 1 } });
  assert.deepEqual(store.rows.map((r) => r.status), ["scheduled", "sent", "canceled", "pending"]);
  assert.equal(store.rows[1].last_event, "delivered");
});

test("everything can be taken back before it goes out", async () => {
  const store = fakeStore([row(1), row(2, { status: "scheduled", resend_id: "re_2" }), row(3, { status: "sent", resend_id: "re_3" })]);
  const { mailer, canceled } = fakeMailer();
  const result = await cancelGreetings(store, mailer, run());
  assert.deepEqual(result, { canceled: 2, failed: 0, left: 0 });
  assert.deepEqual(canceled, ["re_2"]);
  assert.deepEqual(store.rows.map((r) => r.status), ["canceled", "canceled", "sent"]);
});
