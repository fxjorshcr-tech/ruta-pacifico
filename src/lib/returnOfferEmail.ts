import { sendEmail, escapeHtml, EMAIL_FONT_STACK, EMAIL_FONT_LINK } from "@/lib/email";
import { HTML_LANG, INTL_LOCALE, type Locale } from "@/lib/i18n";
import { RESERVATIONS_EMAIL, WHATSAPP_DISPLAY, WHATSAPP_RAW } from "@/lib/contact";
import type { TripItem } from "@/lib/booking";
import type { BookingEmailInput } from "@/lib/bookingEmails";
import { customerLocale } from "@/lib/bookingEmails";
import { getRoutes, type Route } from "@/lib/routes";
import { routeUrl, travelTime } from "@/lib/pricing";
import { CARD_PAYMENTS_ENABLED } from "@/lib/paymentMode";
import { getTier, isVehicleKey, tierForPax } from "@/lib/vehicles";
import { zoneLabel } from "@/lib/panelRegistry";
import { returnOfferApplies } from "@/lib/followUps";
import { isSamePlace } from "@/lib/placeNames";
import { RETURN_OFFER_EMAIL } from "@/i18n/returnOfferEmail";

/**
 * The day after a paid one-way booking, the customer gets the same route in
 * the other direction, priced for the vehicle they booked, with a button to
 * its route page. One email, once, and only while the trip is still far
 * away (src/lib/followUps.ts). Nothing is sent for a round trip, a multi-leg
 * booking, a full-day service, an airport-to-airport leg or a route the
 * price list does not sell in reverse. Customer copy only, scheduled
 * through Resend (no cron). The price is read from the shared `routes`
 * table when the email is queued, never from the booking.
 */

/** The email lands this long after the booking emails. */
export const RETURN_OFFER_DELAY_MS = 24 * 60 * 60 * 1000;

const SITE_URL = "https://rutapacifico.com";
const ORANGE = "#e36414";
const DARK = "#1a1a1a";
const AIRPORT = /\b(LIR|SJO)\b|airport|aeropuerto/i;

type Copy = (typeof RETURN_OFFER_EMAIL)[Locale];

export interface ReturnOffer {
  /** "return": the way back is missing. "arrival": the booked leg ends at an airport, so the ride on landing day is missing. */
  kind: "return" | "arrival";
  /** The route in the other direction, as the price list sells it. */
  reverse: Route;
  /** Price of the reverse route for the vehicle the customer booked. */
  price: number;
  pax: number;
}

/** The offer that fits a booking, or null when none does. */
export function returnOfferFor(
  trips: TripItem[],
  routes: Route[],
  now: Date = new Date(),
): ReturnOffer | null {
  if (!Array.isArray(trips) || trips.length !== 1) return null;
  const trip = trips[0];
  if (trip.dayService) return null;
  const toAirport = AIRPORT.test(trip.to);
  if (toAirport && AIRPORT.test(trip.from)) return null;
  if (!returnOfferApplies(trip.date, now)) return null;

  const reverse = routes.find(
    (r) => isSamePlace(r.origen, trip.to) && isSamePlace(r.destino, trip.from),
  );
  if (!reverse) return null;

  const pax = (trip.adults || 0) + (trip.children || 0) || 1;
  const tier = isVehicleKey(trip.vehicleKey) ? getTier(trip.vehicleKey) : tierForPax(pax);
  if (!tier) return null;
  const price = reverse[tier.priceField];
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;

  return { kind: toAirport ? "arrival" : "return", reverse, price, pax };
}

/** "Liberia Airport" / "el aeropuerto de Liberia" for an airport, the town without its region for the rest. */
function placeName(place: string, t: Copy): string {
  if (/\bLIR\b/.test(place)) return t.airport.lir;
  if (/\bSJO\b/.test(place)) return t.airport.sjo;
  return zoneLabel(place) || place;
}

function shortDate(iso: string, locale: Locale): string {
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(INTL_LOCALE[locale], { month: "long", day: "numeric" });
}

export function renderReturnOfferEmail(
  b: BookingEmailInput,
  offer: ReturnOffer,
  cardPayments: boolean = CARD_PAYMENTS_ENABLED,
): { subject: string; html: string; text: string; url: string; locale: Locale } {
  const locale = customerLocale(b);
  const t: Copy = RETURN_OFFER_EMAIL[locale];
  const trip = b.trips[0];
  const { kind, reverse, price, pax } = offer;
  const firstName = b.name.trim().split(/\s+/)[0] || b.name;
  const url = routeUrl(reverse, locale);
  const wa = `https://wa.me/${WHATSAPP_RAW}?text=${encodeURIComponent(t.whatsappText(b.confirmationCode))}`;
  const subject = t.subject[kind](placeName(trip.to, t));
  const bookedRoute = `${trip.from} → ${trip.to}`;
  const date = shortDate(trip.date, locale);
  const intro = t.intro[kind](bookedRoute, date);
  const reverseRoute = `${reverse.origen} → ${reverse.destino}`;
  const priceLine = t.price(`US$${price}`, pax);
  const driveLine = reverse.duracion ? t.drive(travelTime(reverse, locale)) : "";

  const html = `<!DOCTYPE html>
<html lang="${HTML_LANG[locale]}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">${EMAIL_FONT_LINK}<title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f3ee;font-family:${EMAIL_FONT_STACK};">
  <div style="display:none;max-height:0;overflow:hidden;color:#f6f3ee;">${escapeHtml(t.preheader[kind])}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f6f3ee;"><tr><td align="center" style="padding:20px 10px;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,.06);">
    <tr><td style="background:linear-gradient(135deg,#c2410c 0%,${ORANGE} 60%,#f59e0b 100%);padding:30px 28px;text-align:center;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.8);">Ruta Pacifico</div>
      <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#fff;">${escapeHtml(t.title[kind])}</h1>
    </td></tr>
    <tr><td style="padding:26px 28px 18px;font-size:15px;color:${DARK};line-height:1.6;">
      <p style="margin:0 0 8px;font-weight:700;">${escapeHtml(t.hello(firstName))}</p>
      <p style="margin:0;color:#444;">${escapeHtml(intro)}</p>
    </td></tr>
    <tr><td style="padding:0 28px 18px;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #ececec;border-radius:14px;overflow:hidden;background:#fff;">
        <tr><td style="padding:18px 20px 20px;border-left:4px solid ${ORANGE};">
          <div style="font-size:12px;color:#8a8a8a;">${escapeHtml(t.booked)}: ${escapeHtml(date)} · ${escapeHtml(bookedRoute)}</div>
          <div style="margin-top:8px;font-size:18px;font-weight:700;color:${DARK};line-height:1.35;">${escapeHtml(reverseRoute)}</div>
          <div style="margin-top:6px;font-size:14px;font-weight:700;color:${ORANGE};">${escapeHtml(priceLine)}</div>
          ${driveLine ? `<div style="margin-top:4px;font-size:13px;color:#666;">${escapeHtml(driveLine)}</div>` : ""}
          <ul style="margin:12px 0 0;padding-left:18px;font-size:14px;color:#444;line-height:1.6;">
            ${t.perks.map((p) => `<li style="margin:0 0 6px;">${escapeHtml(p)}</li>`).join("")}
          </ul>
          <a href="${escapeHtml(url)}" style="display:inline-block;margin-top:10px;background:${ORANGE};color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:999px;">${escapeHtml(t.button[kind])}</a>
          ${cardPayments ? "" : `<div style="margin-top:10px;font-size:13px;color:#444;line-height:1.5;">${escapeHtml(t.payByLink)}</div>`}
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 18px;font-size:13px;color:#777;line-height:1.6;">${escapeHtml(t.terms)}</td></tr>
    <tr><td style="padding:0 28px 28px;font-size:15px;color:#444;line-height:1.6;">
      <p style="margin:0;">${escapeHtml(t.other)} <a href="${wa}" style="color:${ORANGE};font-weight:700;text-decoration:none;white-space:nowrap;">${WHATSAPP_DISPLAY}</a></p>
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
    intro,
    "",
    reverseRoute,
    priceLine,
    ...(driveLine ? [driveLine] : []),
    ...t.perks.map((p) => `- ${p}`),
    `${t.button[kind]}: ${url}`,
    ...(cardPayments ? [] : [t.payByLink]),
    "",
    t.terms,
    "",
    `${t.other} ${WHATSAPP_DISPLAY} (${wa})`,
    "",
    t.signOff,
  ].join("\n");

  return { subject, html, text, url, locale };
}

/**
 * Queue the offer for a day after the paid emails, when the booking is a
 * one-way that the price list sells in reverse. Returns whether an email
 * was scheduled, so the caller can space the day-services offer after it.
 * Never throws.
 */
export async function scheduleReturnOfferEmail(
  b: BookingEmailInput,
  now: Date = new Date(),
): Promise<boolean> {
  try {
    if (!b.paid) return false;
    if (!/\S+@\S+\.\S+/.test(b.email || "")) return false;
    if (!Array.isArray(b.trips) || b.trips.length !== 1) return false;
    const offer = returnOfferFor(b.trips, await getRoutes(), now);
    if (!offer) return false;
    const { subject, html, text } = renderReturnOfferEmail(b, offer);
    const scheduledAt = new Date(now.getTime() + RETURN_OFFER_DELAY_MS).toISOString();
    const r = await sendEmail({ to: b.email, subject, html, text, scheduledAt });
    if (!r.ok) console.error("[Email] Return-offer schedule failed:", r.error);
    return r.ok;
  } catch (err) {
    console.error("[Email] Return-offer schedule threw:", err);
    return false;
  }
}
