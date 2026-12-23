import { sendEmail, escapeHtml, EMAIL_FONT_STACK, EMAIL_FONT_LINK } from "@/lib/email";
import { HTML_LANG, localeUrl, type Locale } from "@/lib/i18n";
import { RESERVATIONS_EMAIL, WHATSAPP_DISPLAY, WHATSAPP_RAW } from "@/lib/contact";
import type { BookingEmailInput } from "@/lib/bookingEmails";
import { CARD_PAYMENTS_ENABLED } from "@/lib/paymentMode";
import { customerLocale } from "@/lib/bookingEmails";
import { DAY_SERVICES, DAY_SERVICE_PHOTOS, dayOffersFor, type DayOffer } from "@/lib/dayServices";
import { DAY_OFFER_EMAIL } from "@/i18n/dayOfferEmail";

/**
 * The day after a booking, the customer gets one short email offering the
 * full-day services that fit the trip (src/lib/dayServices.ts): the van and
 * driver for a day in La Fortuna, the day at Las Catalinas, or both. Who
 * gets it is decided by `dayOffersFor`; nothing is sent when no day could
 * still be booked. Customer copy only, scheduled through Resend (no cron),
 * in the visual shell of the "step by step" email.
 */

/** The email lands this long after the booking emails. */
export const DAY_OFFER_DELAY_MS = 24 * 60 * 60 * 1000;
/**
 * A one-way booking also gets "your way back?" (src/lib/returnOfferEmail.ts)
 * a day after: this one then waits a second day, so the customer never
 * receives two offers on the same morning.
 */
export const DAY_OFFER_DELAY_AFTER_RETURN_OFFER_MS = 48 * 60 * 60 * 1000;

const SITE_URL = "https://rutapacifico.com";
const ORANGE = "#e36414";
const DARK = "#1a1a1a";

type Copy = (typeof DAY_OFFER_EMAIL)[Locale];

interface Card {
  title: string;
  line: string;
  bullets: string[];
  button: string;
  url: string;
  photo: string;
  imageAlt: string;
}

function cardOf(offer: DayOffer, t: Copy, locale: Locale): Card {
  const url = localeUrl(locale, DAY_SERVICES[offer.service].path);
  const photo = DAY_SERVICE_PHOTOS[offer.service];
  if (offer.service === "la-fortuna-driver") {
    const c = t.fortuna;
    return { title: c.title, line: c.line, bullets: [...c.bullets], button: c.button, url, photo, imageAlt: c.imageAlt };
  }
  const c = t.catalinas;
  return {
    title: c.title,
    line: c.line,
    bullets: [c.pickup(offer.zone), ...c.bullets],
    button: c.button,
    // The form opens with the customer's area already chosen.
    url: offer.zone ? `${url}?zone=${encodeURIComponent(offer.zone.zone)}` : url,
    photo,
    imageAlt: c.imageAlt,
  };
}

/** Which of the three subjects and intros applies. */
function variant(offers: DayOffer[]): "fortuna" | "catalinas" | "both" {
  if (offers.length > 1) return "both";
  return offers[0].service === "la-fortuna-driver" ? "fortuna" : "catalinas";
}

function cardHtml(card: Card): string {
  return `
    <tr><td style="padding:0 28px 18px;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #ececec;border-radius:14px;overflow:hidden;background:#fff;">
        <tr><td style="padding:0;"><img src="${card.photo}" alt="${escapeHtml(card.imageAlt)}" width="544" style="display:block;width:100%;height:auto;max-height:190px;object-fit:cover;"></td></tr>
        <tr><td style="padding:18px 20px 20px;border-left:4px solid ${ORANGE};">
          <div style="font-size:17px;font-weight:700;color:${DARK};">${escapeHtml(card.title)}</div>
          <div style="margin-top:4px;font-size:14px;font-weight:700;color:${ORANGE};">${escapeHtml(card.line)}</div>
          <ul style="margin:12px 0 0;padding-left:18px;font-size:14px;color:#444;line-height:1.6;">
            ${card.bullets.map((b) => `<li style="margin:0 0 6px;">${escapeHtml(b)}</li>`).join("")}
          </ul>
          <a href="${escapeHtml(card.url)}" style="display:inline-block;margin-top:10px;background:${ORANGE};color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:999px;">${escapeHtml(card.button)}</a>
        </td></tr>
      </table>
    </td></tr>`;
}

export function renderDayOfferEmail(
  b: BookingEmailInput,
  offers: DayOffer[],
  cardPayments: boolean = CARD_PAYMENTS_ENABLED,
): { subject: string; html: string; text: string; locale: Locale } {
  const locale = customerLocale(b);
  const t: Copy = DAY_OFFER_EMAIL[locale];
  const kind = variant(offers);
  const cards = offers.map((o) => cardOf(o, t, locale));
  const firstName = b.name.trim().split(/\s+/)[0] || b.name;
  const wa = `https://wa.me/${WHATSAPP_RAW}?text=${encodeURIComponent(t.whatsappText(b.confirmationCode))}`;
  const subject = t.subject[kind];

  const html = `<!DOCTYPE html>
<html lang="${HTML_LANG[locale]}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">${EMAIL_FONT_LINK}<title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f3ee;font-family:${EMAIL_FONT_STACK};">
  <div style="display:none;max-height:0;overflow:hidden;color:#f6f3ee;">${escapeHtml(t.preheader[kind])}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f6f3ee;"><tr><td align="center" style="padding:20px 10px;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,.06);">
    <tr><td style="background:linear-gradient(135deg,#c2410c 0%,${ORANGE} 60%,#f59e0b 100%);padding:30px 28px;text-align:center;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.8);">Ruta Pacifico</div>
      <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#fff;">${escapeHtml(subject)}</h1>
    </td></tr>
    <tr><td style="padding:26px 28px 18px;font-size:15px;color:${DARK};line-height:1.6;">
      <p style="margin:0 0 8px;font-weight:700;">${escapeHtml(t.hello(firstName))}</p>
      <p style="margin:0;color:#444;">${escapeHtml(t.intro[kind])}</p>
    </td></tr>
    ${cards.map(cardHtml).join("")}
    ${cardPayments ? "" : `<tr><td style="padding:0 28px 12px;font-size:14px;color:#1a1a1a;line-height:1.6;">${escapeHtml(t.payByLink)}</td></tr>`}
    <tr><td style="padding:0 28px 18px;font-size:13px;color:#777;line-height:1.6;">${escapeHtml(t.terms)}</td></tr>
    <tr><td style="padding:0 28px 28px;font-size:15px;color:#444;line-height:1.6;">
      <p style="margin:0;">${escapeHtml(t.whatsapp)} <a href="${wa}" style="color:${ORANGE};font-weight:700;text-decoration:none;white-space:nowrap;">${WHATSAPP_DISPLAY}</a></p>
      <p style="margin:14px 0 0;font-weight:700;color:${DARK};">${escapeHtml(t.signOff)}</p>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;color:#9a9a9a;">${escapeHtml(t.why(b.confirmationCode))}</p>
  <p style="margin:6px 0 0;font-size:12px;color:#9a9a9a;">${escapeHtml(t.footer)} · <a href="mailto:${RESERVATIONS_EMAIL}" style="color:#9a9a9a;">${RESERVATIONS_EMAIL}</a> · <a href="${SITE_URL}" style="color:#9a9a9a;">rutapacifico.com</a></p>
  </td></tr></table>
</body></html>`;

  const text = [
    t.hello(firstName),
    "",
    t.intro[kind],
    "",
    ...cards.flatMap((c) => [c.title, c.line, ...c.bullets.map((x) => `- ${x}`), `${c.button}: ${c.url}`, ""]),
    ...(cardPayments ? [] : [t.payByLink, ""]),
    t.terms,
    "",
    `${t.whatsapp} ${WHATSAPP_DISPLAY} (${wa})`,
    "",
    t.signOff,
  ].join("\n");

  return { subject, html, text, locale };
}

/**
 * Queue the offer for a day after the booking emails, when the trip has a
 * day that fits. Returns whether an email was scheduled. Never throws.
 * `delayMs` is how long after `now` it lands; with a longer delay the days
 * are judged as of a day before it lands, exactly as with the usual one.
 */
export async function scheduleDayOfferEmail(
  b: BookingEmailInput,
  now: Date = new Date(),
  delayMs: number = DAY_OFFER_DELAY_MS,
): Promise<boolean> {
  try {
    if (!/\S+@\S+\.\S+/.test(b.email || "")) return false;
    const offers = dayOffersFor(b.trips, new Date(now.getTime() + delayMs - DAY_OFFER_DELAY_MS));
    if (offers.length === 0) return false;
    const { subject, html, text } = renderDayOfferEmail(b, offers);
    const scheduledAt = new Date(now.getTime() + delayMs).toISOString();
    const r = await sendEmail({ to: b.email, subject, html, text, scheduledAt });
    if (!r.ok) console.error("[Email] Day-offer schedule failed:", r.error);
    return r.ok;
  } catch (err) {
    console.error("[Email] Day-offer schedule threw:", err);
    return false;
  }
}
