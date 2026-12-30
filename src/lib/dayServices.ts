/**
 * Full-day services: the van and its driver for a day, sold online next to
 * the transfers. This file is the one place that states their facts (price,
 * hours, times, pickup areas); the two pages, /api/day-service, the next-day
 * offer email and llms.txt all read it, so a figure is never typed twice.
 *
 *  - "la-fortuna-driver": the van with its driver for a day in La Fortuna,
 *    the customer chooses the stops; a driver with naturalist knowledge is
 *    an add-on (never sold as a "naturalist guide": not a certified guide).
 *  - "las-catalinas-day": a day at Las Catalinas from the Guanacaste beaches
 *    near it, hotel pickup in the morning and return after the sunset.
 *
 * Both are priced per vehicle for the smallest tier only (1 to 5 passengers);
 * larger groups are quoted on WhatsApp. No copy lives here: customer text is
 * in src/i18n/dayServices.ts and src/i18n/dayOfferEmail.ts.
 */

import type { TripItem } from "@/lib/booking";
import type { Locale } from "@/lib/i18n";
import { isClosedDay } from "@/lib/closedDay";
import { isGuanacasteClosedDay } from "@/lib/guanacasteDay";
import { addDays, costaRicaNow, isPickupDateAllowed } from "@/lib/leadTime";
import { isPeakCapacityBlocked } from "@/lib/peakCapacity";
import { currentPlaceName } from "@/lib/placeNames";
import { getTier } from "@/lib/vehicles";

export type DayServiceId = NonNullable<TripItem["dayService"]>;

/** A place the Las Catalinas van picks up from, by its name in the `routes` table. */
export interface PickupZone {
  /** Exact `routes` name: what a transfer to or from that place carries in `from` / `to`. */
  zone: string;
  /** How the place reads in a sentence and in the form's list. */
  short: string;
  /** The zone is one hotel, not a beach area ("at the JW Marriott", not "at your hotel in…"). */
  isHotel?: boolean;
}

/** The `routes` name of La Fortuna. */
export const LA_FORTUNA_ZONE = "La Fortuna (Arenal)";

/** The `routes` name of Las Catalinas: the destination of the day, never a pickup area. */
export const LAS_CATALINAS_PLACE = "Las Catalinas, Guanacaste";

/** Every half hour from `from` to `to`, both included ("05:30" … "11:00"). */
function halfHours(from: string, to: string): string[] {
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  const out: string[] = [];
  for (let m = minutes(from); m <= minutes(to); m += 30) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}

/** The only vehicle these services are sold in online. */
const VEHICLE = getTier("staria");

export const LA_FORTUNA_DRIVER = {
  id: "la-fortuna-driver",
  path: "/private-driver-la-fortuna",
  /** USD for the van and its driver for the day. */
  price: 250,
  /** USD added when the driver is one with naturalist knowledge, for the whole day. */
  guideAddOn: 50,
  maxPax: VEHICLE.maxPax,
  /** The day lasts between these many hours. */
  hours: { min: 8, max: 10 },
  place: LA_FORTUNA_ZONE,
  /** Hotel pickup times the customer can choose. */
  times: halfHours("05:30", "11:00"),
  defaultTime: "08:00",
} as const;

export const LAS_CATALINAS_DAY = {
  id: "las-catalinas-day",
  path: "/las-catalinas-day-trip",
  /** USD for the van and its driver for the day. */
  price: 275,
  maxPax: VEHICLE.maxPax,
  place: LAS_CATALINAS_PLACE,
  /** Hotel pickup times the customer can choose. */
  times: ["10:00", "10:30", "11:00"] as readonly string[],
  defaultTime: "10:00",
  /** The van leaves Las Catalinas at this time, after the sunset. */
  returnTime: "18:30",
  pickupZones: [
    { zone: "JW Marriott Guanacaste (Hacienda Pinilla)", short: "JW Marriott Guanacaste", isHotel: true },
    { zone: "Hacienda Pinilla (Guanacaste)", short: "Hacienda Pinilla" },
    { zone: "Tamarindo (Guanacaste)", short: "Tamarindo" },
    { zone: "Playa Grande (Guanacaste)", short: "Playa Grande" },
    { zone: "Conchal (Guanacaste)", short: "Conchal" },
    { zone: "Brasilito (Guanacaste)", short: "Brasilito" },
    { zone: "Flamingo (Guanacaste)", short: "Flamingo" },
    { zone: "Playa Potrero (Guanacaste)", short: "Playa Potrero" },
    { zone: "Playas del Coco (Guanacaste)", short: "Playas del Coco" },
    { zone: "Ocotal (Guanacaste)", short: "Ocotal" },
    { zone: "Playa Hermosa (Guanacaste)", short: "Playa Hermosa" },
    { zone: "Playa Panama (Guanacaste)", short: "Playa Panama" },
    { zone: "Papagayo Peninsula, Guanacaste", short: "Papagayo" },
    { zone: "RIU Guanacaste Hotel / RIU Palace Hotel (Guanacaste)", short: "RIU Guanacaste / RIU Palace", isHotel: true },
  ] as readonly PickupZone[],
} as const;

export const DAY_SERVICES = {
  "la-fortuna-driver": LA_FORTUNA_DRIVER,
  "las-catalinas-day": LAS_CATALINAS_DAY,
} as const;

export const DAY_SERVICE_IDS = Object.keys(DAY_SERVICES) as DayServiceId[];

/** The vehicle both services run in (key, name and passenger range). */
export const DAY_SERVICE_VEHICLE = VEHICLE;

const STORAGE = "https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public";

/**
 * The photo each service shows on its page and in the offer email. The
 * Guanacaste one is a sunset on a beach of the area, not Las Catalinas
 * itself, so its alt text never names the town.
 */
export const DAY_SERVICE_PHOTOS: Record<DayServiceId, string> = {
  "la-fortuna-driver": `${STORAGE}/Fotos/arenal-view.webp`,
  "las-catalinas-day": `${STORAGE}/Fotos/guanacaste-beach-sunset-costa-rica.webp`,
};

export function isDayServiceId(value: unknown): value is DayServiceId {
  return typeof value === "string" && (DAY_SERVICE_IDS as string[]).includes(value);
}

/** USD charged for one day: the base price, plus the guide in La Fortuna when asked for. */
export function dayServicePrice(id: DayServiceId, withGuide = false): number {
  if (id === "la-fortuna-driver") {
    return LA_FORTUNA_DRIVER.price + (withGuide ? LA_FORTUNA_DRIVER.guideAddOn : 0);
  }
  return LAS_CATALINAS_DAY.price;
}

/** Place names compare loosely: a saved booking can hold anything in `from` / `to`. */
function samePlace(a: unknown, b: string): boolean {
  return typeof a === "string" && a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** The Las Catalinas pickup zone a `routes` name stands for, or null. */
export function pickupZoneOf(place: unknown): PickupZone | null {
  if (typeof place !== "string") return null;
  // A renamed route point still stands for its zone (src/lib/placeNames.ts).
  const name = currentPlaceName(place);
  return LAS_CATALINAS_DAY.pickupZones.find((z) => samePlace(z.zone, name)) ?? null;
}

/**
 * The day services worth showing next to a transfer route, read from its two
 * ends (`routes` names): the La Fortuna driver when the route starts or ends
 * in La Fortuna, the Las Catalinas day when it starts or ends in one of the
 * pickup zones. A route to Las Catalinas itself shows nothing for it: that
 * customer is already going there.
 */
export function dayServicesForRoute(origen: unknown, destino: unknown): DayServiceId[] {
  const out: DayServiceId[] = [];
  if (samePlace(origen, LA_FORTUNA_ZONE) || samePlace(destino, LA_FORTUNA_ZONE)) out.push("la-fortuna-driver");
  const toCatalinas = samePlace(origen, LAS_CATALINAS_PLACE) || samePlace(destino, LAS_CATALINAS_PLACE);
  if (!toCatalinas && (pickupZoneOf(origen) || pickupZoneOf(destino))) out.push("las-catalinas-day");
  return out;
}

/** "5:30 AM" / "5:30 a. m.", written out by hand so server and browser agree. */
export function formatClock(hhmm: string, locale: Locale = "en"): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const hour = h % 12 === 0 ? 12 : h % 12;
  const suffix = locale === "es" ? (h < 12 ? "a. m." : "p. m.") : h < 12 ? "AM" : "PM";
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

// ── Which day can be booked ────────────────────────────────────────────────

export type DayServiceDateProblem = "too-soon" | "closed-day" | "peak-capacity";

/** True for a YYYY-MM-DD string that is a day of the calendar ("2027-02-31" is not). */
export function isRealIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * Why a day cannot be booked, or null when it can. The same lead time as a
 * transfer (by noon Costa Rica time for tomorrow, src/lib/leadTime.ts), no
 * closed day at all (the Liberia Airport exception of src/lib/closedDay.ts
 * is for airport transfers, which this is not) and room for the group in
 * the holiday window (src/lib/peakCapacity.ts). The Las Catalinas day runs
 * from the Guanacaste beaches, so it is refused on a Guanacaste closed day
 * too (src/lib/guanacasteDay.ts); pass `service` for that check.
 */
export function dayServiceDateProblem(
  isoDate: string,
  now: Date = new Date(),
  pax: number = 1,
  service?: DayServiceId,
): DayServiceDateProblem | null {
  if (!isRealIsoDate(isoDate) || !isPickupDateAllowed(isoDate, now)) return "too-soon";
  if (isClosedDay(isoDate)) return "closed-day";
  if (service === "las-catalinas-day" && isGuanacasteClosedDay(isoDate)) return "closed-day";
  if (isPeakCapacityBlocked(isoDate, pax, VEHICLE.maxPax)) return "peak-capacity";
  return null;
}

export function isDayServiceDateAllowed(isoDate: string, now: Date = new Date(), pax: number = 1): boolean {
  return dayServiceDateProblem(isoDate, now, pax) === null;
}

// ── Who gets the next-day offer email ──────────────────────────────────────

/** One card of the offer email: the service, and for Las Catalinas the customer's pickup zone. */
export interface DayOffer {
  service: DayServiceId;
  zone: PickupZone | null;
}

type OfferTrip = Pick<TripItem, "from" | "to" | "date" | "dayService">;

interface ZoneStay {
  /** First leg that ends in the zone. */
  arrival: { date: string; place: string } | null;
  /** Legs that leave the zone for somewhere else, earliest first. */
  departures: { date: string; place: string }[];
}

/**
 * The legs that say when the customer is in a zone. A leg that ends in it is
 * an arrival; a leg that starts in it and ends elsewhere is a departure. A
 * leg between two places of the same zone is an arrival only: they are still
 * there afterwards.
 */
function zoneStay(trips: OfferTrip[], inZone: (place: unknown) => boolean): ZoneStay {
  const stay: ZoneStay = { arrival: null, departures: [] };
  for (const trip of trips) {
    if (!isRealIsoDate(trip.date)) continue;
    if (inZone(trip.to)) {
      if (!stay.arrival || trip.date < stay.arrival.date) stay.arrival = { date: trip.date, place: trip.to };
    } else if (inZone(trip.from)) {
      stay.departures.push({ date: trip.date, place: trip.from });
    }
  }
  stay.departures.sort((a, b) => a.date.localeCompare(b.date));
  return stay;
}

/** Days between the booking and a departure for a bookable day to be left when the email lands. */
const MIN_DAYS_TO_DEPARTURE = 4;
/** Nights in the zone for a full day to fit between arriving and leaving. */
const MIN_DAYS_IN_ZONE = 2;

/** True when a day from `from` to `to` (both included) is not a closed day. */
function hasOpenDay(from: string, to: string): boolean {
  let day = from;
  for (let i = 0; i < 60 && day <= to; i++, day = addDays(day, 1)) {
    if (!isClosedDay(day)) return true;
  }
  return false;
}

/**
 * Whether a day in the zone can still be booked when the email arrives, a
 * day after `today`: the customer needs one full day there that the noon
 * cutoff has not closed yet.
 *  - arrival only: yes, the stay is open-ended;
 *  - departure only: the (first) departure is 4 or more days away;
 *  - both: the last departure after the arrival is 2 or more days after it,
 *    and 4 or more days away.
 * When the stay has an end, one of its free days must also be open: a stay
 * that falls whole inside the closed days (src/lib/closedDay.ts) gets no
 * offer, since the page would refuse every date.
 */
function hasBookableDay(stay: ZoneStay, today: string): boolean {
  const { arrival, departures } = stay;
  // The email lands tomorrow; the day after is the first one it can sell.
  const firstSellable = addDays(today, 2);
  if (!arrival) {
    if (departures.length === 0) return false;
    const leaves = departures[0].date;
    return leaves >= addDays(today, MIN_DAYS_TO_DEPARTURE) && hasOpenDay(firstSellable, addDays(leaves, -1));
  }
  const after = departures.filter((d) => d.date >= arrival.date);
  if (after.length === 0) return true;
  const last = after[after.length - 1].date;
  if (last < addDays(arrival.date, MIN_DAYS_IN_ZONE) || last < addDays(today, MIN_DAYS_TO_DEPARTURE)) return false;
  const firstFree = addDays(arrival.date, 1);
  return hasOpenDay(firstFree > firstSellable ? firstFree : firstSellable, addDays(last, -1));
}

/**
 * The day services worth offering to a booking, read from its legs on Costa
 * Rica calendar days: the La Fortuna driver when the trip passes through La
 * Fortuna, the Las Catalinas day when it passes through one of the pickup
 * zones. Empty for a booking that is itself a day service, and for a stay
 * too short to fit a day that can still be booked.
 */
export function dayOffersFor(trips: OfferTrip[], now: Date = new Date()): DayOffer[] {
  if (!Array.isArray(trips) || trips.length === 0) return [];
  if (trips.some((t) => t.dayService)) return [];
  const today = costaRicaNow(now).date;
  const offers: DayOffer[] = [];

  const fortuna = zoneStay(trips, (place) => samePlace(place, LA_FORTUNA_ZONE));
  if ((fortuna.arrival || fortuna.departures.length) && hasBookableDay(fortuna, today)) {
    offers.push({ service: "la-fortuna-driver", zone: null });
  }

  // A leg to or from Las Catalinas itself says nothing: that customer is
  // already going there.
  const beachLegs = trips.filter(
    (t) => !samePlace(t.from, LAS_CATALINAS_PLACE) && !samePlace(t.to, LAS_CATALINAS_PLACE),
  );
  const beaches = zoneStay(beachLegs, (place) => pickupZoneOf(place) !== null);
  if ((beaches.arrival || beaches.departures.length) && hasBookableDay(beaches, today)) {
    const place = beaches.arrival?.place ?? beaches.departures[0].place;
    offers.push({ service: "las-catalinas-day", zone: pickupZoneOf(place) });
  }

  return offers;
}
