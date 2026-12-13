/**
 * Who gets the "how was your ride?" email (the Google review request) and
 * when. One request per customer, after their last service with us:
 *
 *   their last service ends at an airport   the day after: the trip is over
 *   it ends anywhere else                   REVIEW_AFTER_OTHER_DAYS days
 *                                           later, if nothing else is booked
 *
 * A customer with a service today or later is not asked yet: the request
 * waits for the last one. Later legs are often entered by hand without the
 * email, so "the same customer" is the same email, the same booking code or
 * the same name. Agency bookings are never asked (the traveler is the
 * agency's customer), nobody is asked twice, nobody whose review the owner
 * already recorded is asked, and a booking whose panel notes say
 * "sin reseña" is left alone, so the owner can hold one back. Everyone else
 * gets the same email with the same link: we never pick who to ask by how
 * the ride went.
 *
 * Same rule as Can't Wait Travel
 * (cwt-web/reservas-app/src/lib/review-request.ts). No runtime imports: the
 * daily cron and tests/reviewRequest.test.mjs both load this file.
 */

/** Days after an airport drop-off before the request goes out. */
export const REVIEW_AFTER_AIRPORT_DAYS = 1;
/** Days after a last service that did not end at an airport. */
export const REVIEW_AFTER_OTHER_DAYS = 4;
/** A last service older than this is no longer asked about. */
export const REVIEW_WINDOW_DAYS = 7;

/** A panel row (`admin_bookings`), with the columns the rule reads. */
export interface ReviewRow {
  id: string;
  customer_email: string | null;
  customer_name: string | null;
  customer_language: string | null;
  booking_code: string | null;
  service_date: string;
  pickup_time: string | null;
  pickup_location: string | null;
  dropoff_location: string | null;
  driver_name: string | null;
  status: string | null;
  source: string | null;
  notes: string | null;
  review_sent_at: string | null;
}

/** One request to send: the customer and the service it is about. */
export interface ReviewRequest {
  /** The panel row of the last service: it is the one marked as asked. */
  rowId: string;
  email: string;
  customerName: string;
  customerLanguage: string | null;
  bookingCode: string;
  serviceDate: string;
  pickupLocation: string;
  dropoffLocation: string;
  /** The driver's first name, when the panel has one that reads as a name. */
  driverFirstName: string | null;
  /** The last service ended at an airport. */
  afterAirport: boolean;
  /** Services we drove for this customer inside the window. */
  rides: number;
}

const AIRPORT = /\b(LIR|SJO)\b|airport|aeropuerto|juan santamar|daniel oduber/i;
const EMAIL = /^\S+@\S+\.\S+$/;
const SERVED = new Set(["confirmed", "completed"]);
const NOT_A_BOOKING = new Set(["cancelled", "quote"]);
/** What the owner writes in a booking's notes to hold the request back. */
const OPT_OUT = /\b(sin|no)\s+(pedir\s+)?rese[ñn]a|\bno\s+review\b/i;
const NOT_A_NAME = new Set([
  "por", "sin", "pendiente", "tbd", "n/a", "na", "chofer", "driver", "conductor", "propio", "confirmar",
]);

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function dayNumber(iso: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY;
}

/** Does this drop-off read as an airport? */
export function endsAtAirport(dropoff: string | null | undefined): boolean {
  return AIRPORT.test(dropoff || "");
}

/**
 * "Julio Cespedes" → "Julio". Null when the panel field is empty, names
 * two drivers or holds a note ("por confirmar") instead of a name.
 */
export function driverFirstName(driver: string | null | undefined): string | null {
  const value = (driver || "").trim();
  if (!value || /[\/,&+0-9]|\s(y|and)\s/i.test(value)) return null;
  const first = value.split(/\s+/)[0];
  if (first.length < 3 || !/^\p{L}+$/u.test(first) || NOT_A_NAME.has(first.toLowerCase())) return null;
  return first;
}

function byServiceTime(a: ReviewRow, b: ReviewRow): number {
  return (
    a.service_date.localeCompare(b.service_date) ||
    (a.pickup_time || "").localeCompare(b.pickup_time || "")
  );
}

/**
 * A customer's name as a key: no capitals, accents or double spaces. Names
 * too short to tell two people apart ("J", "Amy") give no key.
 */
export function nameKey(name: string | null | undefined): string | null {
  const key = (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return key.length >= 6 && key.includes(" ") ? key : null;
}

/** Everything that identifies the customer of a row: email, booking code, name. */
function keysOf(row: ReviewRow): string[] {
  const email = (row.customer_email || "").trim().toLowerCase();
  const code = (row.booking_code || "").trim().toUpperCase();
  const name = nameKey(row.customer_name);
  return [
    ...(EMAIL.test(email) ? [`email:${email}`] : []),
    ...(code ? [`code:${code}`] : []),
    ...(name ? [`name:${name}`] : []),
  ];
}

/**
 * The requests due on `today` (Costa Rica date, YYYY-MM-DD), freshest last
 * service first. `rows` are one brand's panel rows: the services of the
 * last days, every service from today on and, for those customers, any row
 * already asked. `reviewed` holds the names and emails of customers whose
 * review the owner already recorded.
 */
export function dueReviewRequests(
  rows: ReviewRow[],
  today: string,
  reviewed: Iterable<string> = [],
): ReviewRequest[] {
  const now = dayNumber(today);
  if (now === null) return [];

  const hasReviewed = new Set<string>();
  for (const who of reviewed) {
    const value = (who || "").trim().toLowerCase();
    if (EMAIL.test(value)) hasReviewed.add(`email:${value}`);
    const name = nameKey(who);
    if (name) hasReviewed.add(`name:${name}`);
  }

  // Whoever has a service today or later, with or without an email on that row.
  const stillTraveling = new Set<string>();
  const byCustomer = new Map<string, ReviewRow[]>();
  for (const row of rows) {
    const upcoming = !NOT_A_BOOKING.has(row.status || "") && (dayNumber(row.service_date) ?? -Infinity) >= now;
    if (upcoming) for (const key of keysOf(row)) stillTraveling.add(key);
    if (row.source === "agency") continue;
    const email = (row.customer_email || "").trim().toLowerCase();
    if (!EMAIL.test(email)) continue;
    byCustomer.set(email, [...(byCustomer.get(email) ?? []), row]);
  }

  const due: ReviewRequest[] = [];
  for (const theirs of byCustomer.values()) {
    if (theirs.some((r) => r.review_sent_at)) continue;
    if (theirs.some((r) => OPT_OUT.test(r.notes || ""))) continue;
    const keys = theirs.flatMap(keysOf);
    // Still traveling with us, or coming back: wait for the last service.
    if (keys.some((k) => stillTraveling.has(k))) continue;
    if (keys.some((k) => hasReviewed.has(k))) continue;

    const served = theirs
      .filter((r) => SERVED.has(r.status || "") && dayNumber(r.service_date) !== null)
      .sort(byServiceTime);
    const last = served[served.length - 1];
    if (!last) continue;

    const daysSince = now - (dayNumber(last.service_date) as number);
    if (daysSince > REVIEW_WINDOW_DAYS) continue;
    const afterAirport = endsAtAirport(last.dropoff_location);
    if (daysSince < (afterAirport ? REVIEW_AFTER_AIRPORT_DAYS : REVIEW_AFTER_OTHER_DAYS)) continue;

    due.push({
      rowId: last.id,
      email: (last.customer_email || "").trim(),
      customerName: (last.customer_name || "").trim(),
      customerLanguage: last.customer_language,
      bookingCode: last.booking_code || "",
      serviceDate: last.service_date,
      pickupLocation: (last.pickup_location || "").trim(),
      dropoffLocation: (last.dropoff_location || "").trim(),
      driverFirstName: driverFirstName(last.driver_name),
      afterAirport,
      rides: served.filter((r) => now - (dayNumber(r.service_date) as number) <= REVIEW_WINDOW_DAYS).length,
    });
  }

  return due.sort((a, b) => b.serviceDate.localeCompare(a.serviceDate) || a.email.localeCompare(b.email));
}
