// src/lib/newYearGreeting.ts
// The Happy New Year 2027 greeting (EN/ES): one email for every customer of
// Ruta Pacífico in the operations panel, with the year's art and three lines
// signed by the owner. It goes out once, at midnight of January 1 in Costa
// Rica (owner, 31-12-2026: "un arte de Año Nuevo y mandarlo a todos los
// clientes, programado para las 12 de la noche"). Can't Wait Travel sends the same email with its own art
// and voice (cwt-web/reservas-app/src/lib/new-year-greeting.ts).
//
// Who gets it is a list, not a rule: the `greeting_sends` table, filled from
// the panel that evening (confirmed and completed services with an email;
// no agencies, cancellations, no-shows or unpaid bookings). This file holds
// what the email says and the loop that hands each one to the email
// provider, free of the database and the network so both can be tested;
// src/lib/newYearGreetingRun.ts plugs them in and /api/cron/new-year-greeting
// runs it. The file can go once January 2027 is over.

export type GreetingLang = "en" | "es";

/** The campaign's key in `greeting_sends`. */
export const NEW_YEAR_CAMPAIGN = "new-year-2027";
/** 12:00 a.m. of January 1, 2027 in Costa Rica (UTC-6). */
export const NEW_YEAR_SEND_AT = "2027-01-01T06:00:00.000Z";
/** A day later nobody is written to any more. */
export const NEW_YEAR_CLOSES_AT = "2027-01-02T06:00:00.000Z";
/** Emails handed to the provider in one run at most. */
export const GREETING_MAX_PER_RUN = 70;
/** A send that keeps failing is given up after this many tries. */
export const GREETING_MAX_ATTEMPTS = 3;

const BRAND = "Ruta Pacífico";
const SITE = "https://rutapacifico.com";
const SITE_LABEL = "rutapacifico.com";
const FONT = "Arial,Helvetica,sans-serif";
/** The art, 1080 x 1350 (public/brand/happy-new-year-2027.jpg). */
export const NEW_YEAR_ART_URL = `${SITE}/brand/happy-new-year-2027.jpg`;

const STR = {
  en: {
    subject: `Happy New Year from ${BRAND}`,
    preheader: "Thank you for choosing us. Pura vida!",
    alt: `Happy New Year 2027 · ${BRAND}`,
    hello: (name: string | null) => (name ? `Hi ${name},` : "Hi,"),
    body: "Happy New Year! Thank you for choosing us. We wish you a 2027 full of good trips.",
    bye: "Pura vida,",
    why: `You are receiving this email because you booked a transfer with ${BRAND}.`,
  },
  es: {
    subject: `¡Feliz Año Nuevo de parte de ${BRAND}!`,
    preheader: "Gracias por elegirnos. ¡Pura vida!",
    alt: `Feliz Año Nuevo 2027 · ${BRAND}`,
    hello: (name: string | null) => (name ? `Hola, ${name}:` : "Hola:"),
    body: "¡Feliz Año Nuevo! Gracias por elegirnos. Te deseamos un 2027 lleno de buenos viajes.",
    bye: "Pura vida,",
    why: `Recibes este correo porque reservaste un traslado con ${BRAND}.`,
  },
};

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * The name to greet with: one plain first name as the panel has it, or null
 * (the email then opens with "Hi,"). Anything else (two words, a number, a
 * company) is not worth the risk of greeting somebody by the wrong name.
 */
export function greetingName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").trim();
  return /^\p{L}[\p{L}'’-]{1,19}$/u.test(name) ? name : null;
}

export function renderNewYearEmail(input: { firstName?: string | null; lang?: string | null }): {
  subject: string;
  html: string;
  text: string;
  lang: GreetingLang;
} {
  const lang: GreetingLang = input.lang === "es" ? "es" : "en";
  const L = STR[lang];
  const hello = L.hello(greetingName(input.firstName));

  const html = `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(L.subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:${FONT};">
  <div style="display:none;max-height:0;overflow:hidden;color:#f3f4f6;">${esc(L.preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f3f4f6;"><tr><td align="center" style="padding:20px 10px;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;">
    <tr><td style="padding:0;font-size:0;line-height:0;">
      <a href="${SITE}" style="text-decoration:none;"><img src="${NEW_YEAR_ART_URL}" width="600" alt="${esc(L.alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font-size:18px;line-height:1.4;color:#111827;"></a>
    </td></tr>
    <tr><td style="padding:26px 32px 30px;font-size:16px;color:#111827;line-height:1.6;">
      <p style="margin:0 0 12px;">${esc(hello)}</p>
      <p style="margin:0 0 18px;color:#374151;">${esc(L.body)}</p>
      <p style="margin:0;color:#374151;">${esc(L.bye)}<br><strong style="color:#111827;">Jorge</strong><br>${esc(BRAND)}</p>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#9ca3af;">${esc(L.why)} · <a href="${SITE}" style="color:#9ca3af;">${SITE_LABEL}</a></p>
  </td></tr></table>
</body></html>`;

  const text = [hello, "", L.body, "", L.bye, "Jorge", BRAND, "", L.why, SITE].join("\n");

  return { subject: L.subject, html, text, lang };
}

// ---------------------------------------------------------------------------
// The run: the list in, the email provider out.

/** A row of `greeting_sends`. */
export interface GreetingRow {
  id: number;
  email: string;
  first_name: string | null;
  lang: string | null;
  attempts: number;
  resend_id: string | null;
  status: string;
}

export interface GreetingPatch {
  status?: string;
  resend_id?: string | null;
  scheduled_for?: string | null;
  last_event?: string | null;
  attempts?: number;
  error?: string | null;
}

/** This company's rows of the campaign. */
export interface GreetingStore {
  /** Rows in any of these states, the longest untouched first. */
  list(statuses: string[], limit: number): Promise<GreetingRow[]>;
  /** Takes a pending row for this run. False when another run already has it. */
  claim(id: number): Promise<boolean>;
  update(id: number, patch: GreetingPatch): Promise<void>;
  /** How many rows are in each state. */
  counts(): Promise<Record<string, number>>;
}

/** What the provider says it has used of the plan (null: it did not say). */
export interface GreetingQuota {
  daily: string | null;
  monthly: string | null;
}

export interface MailAnswer {
  ok: boolean;
  /** HTTP status; 0 when the request never got an answer. */
  status: number;
  id?: string;
  error?: string;
  errorName?: string;
  lastEvent?: string | null;
  scheduledAt?: string | null;
  quota: GreetingQuota;
}

export interface GreetingMailer {
  send(mail: { to: string; subject: string; html: string; text: string; scheduledAt?: string }): Promise<MailAnswer>;
  retrieve(id: string): Promise<MailAnswer>;
  cancel(id: string): Promise<MailAnswer>;
}

export interface GreetingRunOptions {
  /** The moment the run started, in ms. */
  now: number;
  /** The run stops taking rows at this moment, in ms. */
  deadline: number;
  max?: number;
  pauseMs?: number;
  /** Go on although the provider reports a daily quota (its free plan: 100 emails a day). */
  allowFreePlan?: boolean;
}

export interface ScheduleResult {
  /** Emails the provider took in this run. */
  scheduled: number;
  failed: number;
  /** Rows still pending after this run. */
  waiting: number;
  /** Why the run stopped early, if it did: closed, quota, auth or free_plan. */
  stopped: string | null;
  /** When the provider will send them; null when they went out right away. */
  sendAt: string | null;
  quota: GreetingQuota;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Hands the pending greetings to the email provider. Before midnight each
 * one is scheduled there for NEW_YEAR_SEND_AT, so nothing has to run at
 * midnight and a scheduled email can still be cancelled; from two minutes
 * before on it is sent right away. A row is claimed before its email is
 * created, so two overlapping runs never write to the same customer twice,
 * and a row whose email may have been created is never tried again.
 */
export async function scheduleGreetings(
  store: GreetingStore,
  mailer: GreetingMailer,
  opts: GreetingRunOptions,
): Promise<ScheduleResult> {
  const result: ScheduleResult = {
    scheduled: 0,
    failed: 0,
    waiting: 0,
    stopped: null,
    sendAt: null,
    quota: { daily: null, monthly: null },
  };
  if (opts.now >= Date.parse(NEW_YEAR_CLOSES_AT)) {
    result.stopped = "closed";
    return result;
  }
  const sendAt = opts.now < Date.parse(NEW_YEAR_SEND_AT) - 120_000 ? NEW_YEAR_SEND_AT : null;
  result.sendAt = sendAt;

  const rows = await store.list(["pending"], opts.max ?? GREETING_MAX_PER_RUN);
  for (const row of rows) {
    if (Date.now() >= opts.deadline) break;
    if (!(await store.claim(row.id))) continue;

    const mail = renderNewYearEmail({ firstName: row.first_name, lang: row.lang });
    const answer = await mailer.send({
      to: row.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(sendAt ? { scheduledAt: sendAt } : {}),
    });
    if (answer.quota.daily !== null) result.quota.daily = answer.quota.daily;
    if (answer.quota.monthly !== null) result.quota.monthly = answer.quota.monthly;

    if (answer.ok && answer.id) {
      await store.update(row.id, {
        status: sendAt ? "scheduled" : "sent",
        resend_id: answer.id,
        scheduled_for: sendAt,
        error: null,
      });
      result.scheduled += 1;
    } else {
      // Out of quota is the plan's limit, not this row's fault: it keeps its tries.
      const quotaHit = answer.status === 429 && /quota/i.test(`${answer.errorName ?? ""} ${answer.error ?? ""}`);
      const attempts = row.attempts + (quotaHit ? 0 : 1);
      await store.update(row.id, {
        status: attempts >= GREETING_MAX_ATTEMPTS ? "failed" : "pending",
        attempts,
        error: (answer.error ?? "send failed").slice(0, 300),
      });
      result.failed += 1;
      if (quotaHit) {
        result.stopped = "quota";
        break;
      }
      if (answer.status === 401 || answer.status === 403 || answer.errorName === "not_configured") {
        result.stopped = "auth";
        break;
      }
      if (answer.status === 429) await wait(1500);
    }

    // Only the provider's free plan reports a daily quota, and it allows 100
    // emails a day for everything the site sends: the owner decides first.
    if (result.quota.daily !== null && !opts.allowFreePlan) {
      result.stopped = "free_plan";
      break;
    }
    await wait(opts.pauseMs ?? 250);
  }

  result.waiting = (await store.counts()).pending ?? 0;
  return result;
}

/** Asks the provider what became of each email, and writes it on its row. */
export async function checkGreetings(
  store: GreetingStore,
  mailer: GreetingMailer,
  opts: GreetingRunOptions,
): Promise<{ checked: number; of: number; events: Record<string, number> }> {
  const rows = await store.list(["scheduled", "sent"], opts.max ?? 500);
  const events: Record<string, number> = {};
  let checked = 0;
  for (const row of rows) {
    if (Date.now() >= opts.deadline) break;
    if (!row.resend_id) continue;
    const answer = await mailer.retrieve(row.resend_id);
    const event = answer.ok ? (answer.lastEvent ?? "unknown") : "error";
    events[event] = (events[event] ?? 0) + 1;
    const patch: GreetingPatch = answer.ok ? { last_event: event } : {};
    if (event === "canceled") patch.status = "canceled";
    else if (answer.ok && event !== "scheduled" && event !== "unknown" && row.status === "scheduled") patch.status = "sent";
    // Also when the provider did not answer: the row goes to the end of the line.
    await store.update(row.id, patch);
    checked += 1;
    await wait(answer.status === 429 ? 1500 : (opts.pauseMs ?? 120));
  }
  return { checked, of: rows.length, events };
}

/** Takes the campaign back: what was not handed over yet, and what the provider has scheduled. */
export async function cancelGreetings(
  store: GreetingStore,
  mailer: GreetingMailer,
  opts: GreetingRunOptions,
): Promise<{ canceled: number; failed: number; left: number }> {
  let canceled = 0;
  let failed = 0;
  for (const row of await store.list(["pending"], 1000)) {
    await store.update(row.id, { status: "canceled" });
    canceled += 1;
  }
  for (const row of await store.list(["scheduled"], 1000)) {
    if (Date.now() >= opts.deadline) break;
    if (!row.resend_id) continue;
    const answer = await mailer.cancel(row.resend_id);
    if (answer.ok) {
      await store.update(row.id, { status: "canceled", last_event: "canceled" });
      canceled += 1;
    } else {
      await store.update(row.id, { error: (answer.error ?? "cancel failed").slice(0, 300) });
      failed += 1;
    }
    await wait(answer.status === 429 ? 1500 : (opts.pauseMs ?? 120));
  }
  return { canceled, failed, left: (await store.counts()).scheduled ?? 0 };
}
