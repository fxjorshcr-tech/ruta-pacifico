/**
 * A day-service request (src/lib/dayServices.ts) turned into the one
 * `TripItem` its booking carries. Shared by /api/day-service, which saves
 * it, and /api/powertranz/start, which checks the date again at payment.
 * Pure: no database, no email. The price never comes from the client.
 *
 * Child seats (src/lib/childSeats.ts) are the one extra the customer adds
 * here: the request is cleaned against the children of the group, the trip
 * keeps the price of the day in `price` and the seats are added to the
 * total, the same way a transfer carries them.
 */

import { formatDate, generateTripId, type TripItem } from "@/lib/booking";
import type { Locale } from "@/lib/i18n";
import { closedDayLabel } from "@/lib/closedDay";
import { leadTimeMessage } from "@/lib/leadTime";
import { peakCapacityCopy } from "@/lib/peakCapacity";
import { vehicleTierCopy } from "@/lib/vehicles";
import { sanitizeChildSeats } from "@/lib/childSeats";
import { bookingTotal } from "@/lib/lunchStop";
import {
  DAY_SERVICES,
  DAY_SERVICE_VEHICLE,
  LA_FORTUNA_DRIVER,
  dayServiceDateProblem,
  dayServicePrice,
  isDayServiceId,
  pickupZoneOf,
  type DayServiceDateProblem,
} from "@/lib/dayServices";
import { DAY_SERVICE_API, DAY_SERVICE_TRIP } from "@/i18n/dayServices";

export const DAY_SERVICE_LIMITS = { hotel: 160, plan: 1000, name: 200, email: 200, phone: 50 } as const;

export interface DayServiceCustomer {
  name: string;
  email: string;
  phone: string;
}

export type DayServiceResult =
  /** `total` is what the booking is charged: `trip.price` (the day) plus its child seats. */
  | { ok: true; trip: TripItem; total: number; customer: DayServiceCustomer; locale: Locale }
  | { ok: false; error: string };

/** One line, single spaces: what the customer typed, safe to print anywhere. */
function oneLine(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function wholeNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

/** The site's own wording for a day that cannot be booked, in the customer's language. */
export function dayServiceDateMessage(problem: DayServiceDateProblem, isoDate: string, locale: Locale): string {
  if (problem === "closed-day") return DAY_SERVICE_API[locale].closedDay(closedDayLabel(isoDate, locale));
  if (problem === "peak-capacity") return peakCapacityCopy(locale).formError(formatDate(isoDate, locale));
  return leadTimeMessage(locale);
}

/** The language a request body asks for: Spanish when it says so, English otherwise. */
export function requestLocale(body: unknown): Locale {
  const locale = body && typeof body === "object" ? (body as Record<string, unknown>).locale : undefined;
  return locale === "es" ? "es" : "en";
}

/**
 * Validate a request and build the trip. Every refusal carries the message
 * to show the customer, in their language.
 */
export function buildDayServiceBooking(body: unknown, now: Date = new Date()): DayServiceResult {
  const locale = requestLocale(body);
  const err = DAY_SERVICE_API[locale];
  if (!body || typeof body !== "object") return { ok: false, error: err.invalid };
  const b = body as Record<string, unknown>;

  if (!isDayServiceId(b.service)) return { ok: false, error: err.invalid };
  const service = DAY_SERVICES[b.service];

  const adults = wholeNumber(b.adults);
  const children = wholeNumber(b.children ?? 0);
  if (adults === null || children === null || adults < 1) return { ok: false, error: err.invalid };
  const pax = adults + children;
  if (pax > service.maxPax) return { ok: false, error: err.pax };

  if (typeof b.date !== "string") return { ok: false, error: err.invalid };
  const problem = dayServiceDateProblem(b.date, now, pax, service.id);
  if (problem) return { ok: false, error: dayServiceDateMessage(problem, b.date, locale) };

  if (typeof b.time !== "string" || !service.times.includes(b.time)) return { ok: false, error: err.time };

  const hotel = oneLine(b.hotel);
  if (!hotel || hotel.length > DAY_SERVICE_LIMITS.hotel) return { ok: false, error: err.hotel };
  const plan = oneLine(b.plan);
  if (plan.length > DAY_SERVICE_LIMITS.plan) return { ok: false, error: err.invalid };

  const name = oneLine(b.name);
  const email = oneLine(b.email);
  const phone = oneLine(b.phone);
  if (
    !name ||
    name.length > DAY_SERVICE_LIMITS.name ||
    !/.+@.+\..+/.test(email) ||
    email.length > DAY_SERVICE_LIMITS.email ||
    !phone ||
    phone.length > DAY_SERVICE_LIMITS.phone
  ) {
    return { ok: false, error: err.contact };
  }

  const t = DAY_SERVICE_TRIP[locale];
  let from: string;
  let to: string;
  let duracion: string;
  let notes: string;
  /** The day alone: the van, its driver and, in La Fortuna, the driver with naturalist knowledge when asked for. */
  let price: number;

  if (service.id === "la-fortuna-driver") {
    const guide = b.guide === true;
    from = LA_FORTUNA_DRIVER.place;
    to = guide ? t.label.fortunaGuide : t.label.fortuna;
    duracion = t.duration.fortuna;
    notes = t.notes.fortuna({ hotel, guide, plan });
    price = dayServicePrice(service.id, guide);
  } else {
    const zone = pickupZoneOf(b.zone);
    if (!zone) return { ok: false, error: err.zone };
    from = zone.zone;
    to = t.label.catalinas;
    duracion = t.duration.catalinas;
    notes = t.notes.catalinas({ hotel, time: b.time, plan });
    price = dayServicePrice(service.id);
  }

  const trip: TripItem = {
    id: generateTripId(),
    from,
    to,
    duracion,
    date: b.date,
    time: b.time,
    adults,
    children,
    pickup: hotel,
    dropoff: hotel,
    notes,
    vehicleKey: DAY_SERVICE_VEHICLE.key,
    vehicleName: DAY_SERVICE_VEHICLE.name,
    vehiclePax: vehicleTierCopy(DAY_SERVICE_VEHICLE.key, locale).paxLabel,
    // The day alone. The seats are added below, in the total: `tripAmount`
    // and `bookingTotal` add them to this price, so they must not be in it.
    price,
    isAirportPickup: false,
    dayService: service.id,
  };
  // Optional child seats, whatever the form sent: whole numbers and never
  // more seats than children. A full day counts as one transfer.
  const childSeats = sanitizeChildSeats(b.childSeats, children);
  if (childSeats) trip.childSeats = childSeats;
  return { ok: true, trip, total: bookingTotal([trip]), customer: { name, email, phone }, locale };
}

/** A customer who booked just before the noon cutoff gets this long to finish paying. */
const PAYMENT_GRACE_MS = 60 * 60 * 1000;

/**
 * At payment time: the first day-service trip of a saved booking whose date
 * can no longer be booked, with the message for the customer; null when the
 * booking can be paid. A day booked today and paid next week must not land
 * on a day that has closed in between. Within an hour of the booking the
 * rule is read as of the moment it was made, so a form sent at 11:55 can
 * still be paid at 12:05. Trips without the marker (transfers, and bookings
 * the owner creates in the panel) are never refused here.
 */
export function unpayableDayService(
  trips: unknown,
  locale: Locale,
  now: Date = new Date(),
  createdAt?: string | null,
): { trip: TripItem; message: string } | null {
  if (!Array.isArray(trips)) return null;
  const created = createdAt ? new Date(createdAt) : null;
  const sinceBooking = created && !isNaN(created.getTime()) ? now.getTime() - created.getTime() : null;
  const asOf = created && sinceBooking !== null && sinceBooking >= 0 && sinceBooking <= PAYMENT_GRACE_MS ? created : now;
  for (const trip of trips as TripItem[]) {
    if (!trip || !isDayServiceId(trip.dayService)) continue;
    const pax = (Number(trip.adults) || 0) + (Number(trip.children) || 0);
    const date = typeof trip.date === "string" ? trip.date : "";
    const problem = dayServiceDateProblem(date, asOf, pax || 1, trip.dayService);
    if (problem) {
      return {
        trip,
        message: DAY_SERVICE_API[locale].payDateClosed(
          formatDate(date, locale) || date,
          dayServiceDateMessage(problem, date, locale),
        ),
      };
    }
  }
  return null;
}
