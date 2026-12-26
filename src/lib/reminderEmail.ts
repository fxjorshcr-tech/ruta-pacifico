import { sendEmail, escapeHtml, getAdminRecipients, EMAIL_FONT_STACK, EMAIL_FONT_LINK } from "@/lib/email";
import { HTML_LANG, INTL_LOCALE, type Locale } from "@/lib/i18n";
import { RESERVATIONS_EMAIL, WHATSAPP_DISPLAY, WHATSAPP_RAW } from "@/lib/contact";
import { formatClock } from "@/lib/dayServices";
import { DAY_SERVICE_TRIP, FORMER_DAY_SERVICE_LABELS } from "@/i18n/dayServices";
import { REMINDER_EMAIL } from "@/i18n/reminderEmail";

/**
 * Day-before reminder: one email per booking with every service it has
 * tomorrow, as the operations panel (`admin_bookings`) holds them, so a
 * time or hotel corrected in the panel is what the customer reads. Sent by
 * /api/cron/booking-reminder; who gets it is decided there and in
 * src/lib/followUps.ts.
 */

const SITE_URL = "https://rutapacifico.com";
const ORANGE = "#e36414";
const DARK = "#1a1a1a";
const AIRPORT = /\b(LIR|SJO)\b|airport|aeropuerto|juan santamar|daniel oduber/i;

type Copy = (typeof REMINDER_EMAIL)[Locale];

/** One service of tomorrow, as its panel row reads. */
export interface ReminderLeg {
  pickupTime: string | null;
  pickupLocation: string | null;
  dropoffLocation: string | null;
  passengers: number;
  flightInfo: string | null;
}

export interface ReminderInput {
  customerEmail: string;
  customerName: string;
  /** "es" writes in Spanish; anything else, English. */
  customerLanguage?: string | null;
  bookingCode: string;
  /** YYYY-MM-DD, the same for every leg. */
  serviceDate: string;
  legs: ReminderLeg[];
}

const DAY_LABELS = new Set<string>([
  ...[DAY_SERVICE_TRIP.en.label, DAY_SERVICE_TRIP.es.label].flatMap((l) => Object.values(l)),
  // Bookings made before 26-12-2026 carry the earlier name of the add-on.
  ...FORMER_DAY_SERVICE_LABELS,
]);

/** A full-day service is stored with its name where a transfer has its drop-off. */
export function isDayServiceLeg(leg: Pick<ReminderLeg, "dropoffLocation">): boolean {
  return DAY_LABELS.has((leg.dropoffLocation || "").trim());
}

const CLOCK = /^\d{1,2}:\d{2}/;

/** "12:00" → "12:00 PM"; a time the owner wrote by hand in the panel ("por confirmar") stays as it is. */
function clock(time: string | null, locale: Locale): string {
  const t = (time || "").trim();
  return CLOCK.test(t) ? formatClock(t, locale) : t;
}

function longDate(iso: string, locale: Locale): string {
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(INTL_LOCALE[locale], { weekday: "long", month: "long", day: "numeric" });
}

function byPickupTime(a: ReminderLeg, b: ReminderLeg): number {
  return (a.pickupTime || "99").localeCompare(b.pickupTime || "99");
}

export function renderReminderEmail(
  input: ReminderInput,
): { subject: string; html: string; text: string; locale: Locale } {
  const locale: Locale = input.customerLanguage === "es" ? "es" : "en";
  const t: Copy = REMINDER_EMAIL[locale];
  const legs = [...input.legs].sort(byPickupTime);
  const allDay = legs.length > 0 && legs.every(isDayServiceLeg);
  const kind = allDay ? "day" : "shuttle";
  const firstName = input.customerName.trim().split(/\s+/)[0] || input.customerName;
  const date = longDate(input.serviceDate, locale);
  // Only a real clock time goes in the subject line.
  const firstTime = (legs[0]?.pickupTime || "").trim();
  const subject = t.subject[kind](CLOCK.test(firstTime) ? formatClock(firstTime, locale) : "");
  const intro = allDay ? t.intro.day : legs.length > 1 ? t.intro.shuttles : t.intro.shuttle;
  const wa = `https://wa.me/${WHATSAPP_RAW}?text=${encodeURIComponent(t.whatsappText(input.bookingCode))}`;
  const fromAirport = legs.some((l) => !isDayServiceLeg(l) && AIRPORT.test(l.pickupLocation || ""));
  const toAirport = legs.some((l) => !isDayServiceLeg(l) && AIRPORT.test(l.dropoffLocation || ""));
  const notes = [
    ...(fromAirport ? [t.airportIn] : []),
    ...(toAirport ? [t.airportOut] : []),
    ...(legs.some(isDayServiceLeg) ? [t.dayNote] : []),
  ];

  /** The rows of one leg, label and value, in reading order. Booking and date are said once, on the first leg. */
  const rowsOf = (leg: ReminderLeg, i: number): Array<{ label: string; value: string; strong?: boolean }> => {
    const time = clock(leg.pickupTime, locale);
    return [
      ...(i === 0
        ? [
            { label: t.labels.booking, value: input.bookingCode },
            { label: t.labels.date, value: date },
          ]
        : []),
      ...(time ? [{ label: t.labels.pickupTime, value: time, strong: true }] : []),
      ...(leg.pickupLocation ? [{ label: t.labels.pickup, value: leg.pickupLocation }] : []),
      ...(leg.dropoffLocation
        ? [{ label: isDayServiceLeg(leg) ? t.labels.service : t.labels.destination, value: leg.dropoffLocation }]
        : []),
      ...(leg.flightInfo ? [{ label: t.labels.flight, value: leg.flightInfo }] : []),
      ...(leg.passengers > 0 ? [{ label: t.labels.passengers, value: t.pax(leg.passengers) }] : []),
    ];
  };

  const legHtml = (leg: ReminderLeg, i: number) => `
    <tr><td style="padding:0 28px 14px;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #ececec;border-radius:14px;overflow:hidden;background:#fff;">
        <tr><td style="padding:16px 20px;border-left:4px solid ${ORANGE};">
          ${legs.length > 1 ? `<div style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${ORANGE};">${escapeHtml(t.legOf(i + 1, legs.length))}</div>` : ""}
          <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">
            ${rowsOf(leg, i)
              .map(
                (r) =>
                  `<tr><td style="padding:5px 12px 5px 0;font-size:13px;color:#8a8a8a;vertical-align:top;white-space:nowrap;">${escapeHtml(r.label)}</td><td style="padding:5px 0;text-align:right;font-size:14px;color:${DARK};${r.strong ? `font-size:18px;font-weight:700;color:${ORANGE};` : ""}">${escapeHtml(r.value)}</td></tr>`,
              )
              .join("")}
          </table>
        </td></tr>
      </table>
    </td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="${HTML_LANG[locale]}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">${EMAIL_FONT_LINK}<title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f3ee;font-family:${EMAIL_FONT_STACK};">
  <div style="display:none;max-height:0;overflow:hidden;color:#f6f3ee;">${escapeHtml(t.preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f6f3ee;"><tr><td align="center" style="padding:20px 10px;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,.06);">
    <tr><td style="background:linear-gradient(135deg,#c2410c 0%,${ORANGE} 60%,#f59e0b 100%);padding:30px 28px;text-align:center;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.8);">Ruta Pacifico</div>
      <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#fff;">${escapeHtml(t.title)}</h1>
      <p style="margin:6px 0 0;font-size:14px;color:rgba(255,255,255,.9);">${escapeHtml(t.subtitle[kind])}</p>
    </td></tr>
    <tr><td style="padding:26px 28px 18px;font-size:15px;color:${DARK};line-height:1.6;">
      <p style="margin:0 0 8px;font-weight:700;">${escapeHtml(t.hello(firstName))}</p>
      <p style="margin:0;color:#444;">${escapeHtml(intro)}</p>
    </td></tr>
    ${legs.map(legHtml).join("")}
    <tr><td style="padding:4px 28px 6px;">
      <div style="font-size:16px;font-weight:700;color:${DARK};">${escapeHtml(t.readyTitle)}</div>
      <ul style="margin:10px 0 0;padding-left:18px;font-size:14px;color:#444;line-height:1.6;">
        ${t.ready.map((r) => `<li style="margin:0 0 6px;">${escapeHtml(r)}</li>`).join("")}
      </ul>
      ${notes
        .map(
          (n) =>
            `<div style="margin-top:12px;background:#fff7ed;border-left:4px solid ${ORANGE};border-radius:0 10px 10px 0;padding:12px 14px;font-size:14px;color:#7c2d12;line-height:1.55;">${escapeHtml(n)}</div>`,
        )
        .join("")}
    </td></tr>
    <tr><td style="padding:18px 28px 28px;font-size:15px;color:#444;line-height:1.6;">
      <p style="margin:0;">${escapeHtml(t.changes)} <a href="${wa}" style="color:${ORANGE};font-weight:700;text-decoration:none;white-space:nowrap;">${WHATSAPP_DISPLAY}</a></p>
      <p style="margin:14px 0 0;font-weight:700;color:${DARK};">${escapeHtml(t.signOff)}</p>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;color:#9a9a9a;">${escapeHtml(t.footer)} · <a href="mailto:${RESERVATIONS_EMAIL}" style="color:#9a9a9a;">${RESERVATIONS_EMAIL}</a> · <a href="${SITE_URL}" style="color:#9a9a9a;">rutapacifico.com</a></p>
  </td></tr></table>
</body></html>`;

  const text = [
    t.hello(firstName),
    "",
    intro,
    "",
    ...legs.flatMap((leg, i) => [
      ...(legs.length > 1 ? [t.legOf(i + 1, legs.length)] : []),
      ...rowsOf(leg, i).map((r) => `${r.label}: ${r.value}`),
      "",
    ]),
    t.readyTitle,
    ...t.ready.map((r) => `- ${r}`),
    ...notes.flatMap((n) => ["", n]),
    "",
    `${t.changes} ${WHATSAPP_DISPLAY} (${wa})`,
    "",
    t.signOff,
  ].join("\n");

  return { subject, html, text, locale };
}

/** Send the reminder now. Returns whether Resend took it. Never throws. */
export async function sendReminderEmail(input: ReminderInput): Promise<boolean> {
  try {
    if (!/\S+@\S+\.\S+/.test(input.customerEmail || "") || input.legs.length === 0) return false;
    const { subject, html, text } = renderReminderEmail(input);
    const r = await sendEmail({
      to: input.customerEmail,
      subject,
      html,
      text,
      // "Reply to this email" has to reach the people who can change the pickup.
      replyTo: getAdminRecipients()[0] ?? RESERVATIONS_EMAIL,
    });
    if (!r.ok) console.error("[Email] Reminder failed:", r.error);
    return r.ok;
  } catch (err) {
    console.error("[Email] Reminder threw:", err);
    return false;
  }
}
