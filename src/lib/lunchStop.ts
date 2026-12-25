/**
 * Paid stops on a private transfer. This file is the one place that states
 * their facts (price, length, where each is offered, when the lunch stop is
 * free); the booking form, the cart, the checkout, /api/bookings, the emails,
 * the panel registration, the FAQ and llms.txt all read it, so a figure is
 * never typed twice and the amount charged never comes from the browser.
 *
 *  - Lunch stop: about 1.5 hours at a local restaurant on the way, US$45 per
 *    transfer. With 3 or more private transfers in the same booking it is
 *    free on every transfer that has it. The meal is paid at the restaurant.
 *    Not offered on the short drives between Liberia Airport and the nearby
 *    Guanacaste beaches (LIR_SHORT_BEACHES), in either direction.
 *
 * The quick stop of about 15 minutes (supermarket, ATM or restroom) is part
 * of every transfer and stays free. The longer paid supermarket stop (US$20,
 * up to 1 hour, LIR to a beach) was taken off the site on 20-12-2026
 * (owner's rule): a flag left in an old cart is dropped by withOfferedStops.
 *
 * Owner's rule, 12-12-2026. Cant Wait Travel applies the same one in
 * cwt-web/reservas-app/src/lib/lunch-stop-perk.ts: a change goes in both.
 *
 * The amounts of a booking (tripAmount, bookingTotal, stopsBreakdown) also
 * count the other paid extra, the child seats of src/lib/childSeats.ts, so
 * every total on the site is added up in one place.
 *
 * No customer copy lives here (see src/i18n/stops.ts), and the only thing
 * imported at runtime is src/lib/childSeats.ts, which imports nothing, so
 * the arithmetic can be exercised on its own. That import spells out its
 * `.ts` so that Node can run this file as it is (`npm test`).
 */

import type { TripItem } from "@/lib/booking";
import { bookingChildSeats, bookingChildSeatsCharge, childSeatsCharge } from "./childSeats.ts";

export const LUNCH_STOP = {
  /** USD per transfer. */
  price: 45,
  /** Private transfers in the same booking from which every lunch stop is free. */
  freeFrom: 3,
  /** Minutes at the restaurant, more or less. */
  minutes: 90,
} as const;

/** Minutes of the quick stop that is part of every transfer, at no charge. */
export const COURTESY_STOP_MINUTES = 15;

/**
 * Guanacaste beaches a short drive from Liberia Airport (1.5 to 2 hours),
 * from Costa Elena down to Hacienda Pinilla, by their exact name in the
 * shared `routes` table.
 *
 * Between LIR and any of them, in either direction, the lunch stop is NOT
 * offered: the drive is too short for a 1.5-hour meal to make sense.
 */
export const LIR_SHORT_BEACHES: readonly string[] = [
  "JW Marriott Costa Elena (La Cruz)",
  "Papagayo Peninsula, Guanacaste",
  "Playa Panama (Guanacaste)",
  "Playa Hermosa (Guanacaste)",
  "Playas del Coco (Guanacaste)",
  "Ocotal (Guanacaste)",
  "RIU Guanacaste Hotel / RIU Palace Hotel (Guanacaste)",
  "Las Catalinas, Guanacaste",
  "Playa Potrero (Guanacaste)",
  "Flamingo (Guanacaste)",
  "Brasilito (Guanacaste)",
  "Conchal (Guanacaste)",
  "Playa Grande (Guanacaste)",
  "Tamarindo (Guanacaste)",
  "Playa Avellanas (Guanacaste)",
  "Playa Negra (Guanacaste)",
  "Playa Junquillal (Guanacaste)",
  "Hacienda Pinilla (Guanacaste)",
  "JW Marriott Guanacaste (Hacienda Pinilla)",
  // Its name until 20-12-2026: carts and bookings saved before still carry it.
  "JW Marriott (Guanacaste)",
];

/**
 * Beaches farther from Liberia Airport (Sámara, Nosara and the Nicoya
 * Peninsula), by their exact `routes` name. The lunch stop stays on these
 * drives.
 */
export const LIR_FAR_BEACHES: readonly string[] = [
  "Samara / Playa Carrillo (Guanacaste)",
  "Nosara (Playa Guiones Area)",
  "Punta Islita (Hotel & Beach)",
  "Santa Teresa (Nicoya Peninsula)",
  "Malpaís (Nicoya Peninsula)",
  "Montezuma (Nicoya Peninsula)",
];

const LIR = /\bLIR\b/;

function norm(place: string): string {
  return (place || "").trim().toLowerCase();
}

const SHORT_BEACHES = new Set(LIR_SHORT_BEACHES.map(norm));

function isLir(place: string): boolean {
  return LIR.test(place || "");
}

/** Is the lunch stop sold on the route `from` → `to` (both `routes` names)? */
export function isLunchStopOffered(from: string, to: string): boolean {
  if (isLir(from)) return !SHORT_BEACHES.has(norm(to));
  if (isLir(to)) return !SHORT_BEACHES.has(norm(from));
  return true;
}

/** The part of a cart item the stops, and the amounts of a booking, depend on. */
export type StopTrip = Pick<TripItem, "from" | "to"> &
  Partial<Pick<TripItem, "dayService" | "lunchStop" | "children" | "childSeats">>;

/** A private transfer, as opposed to a full-day service. */
export function isTransfer(trip: Partial<Pick<TripItem, "dayService">>): boolean {
  return !trip.dayService;
}

/** Private transfers in the booking: what the 3-transfer rule counts. */
export function countTransfers(trips: readonly Partial<Pick<TripItem, "dayService">>[]): number {
  return trips.filter(isTransfer).length;
}

/**
 * The trip carries a lunch stop that we actually sell: it was selected, the
 * item is a transfer and the route offers it. A flag on any other item (a day
 * service, a short airport ↔ beach drive, a hand-made request) counts as not
 * there, so it is neither shown nor charged.
 */
export function hasLunchStop(trip: StopTrip): boolean {
  return trip.lunchStop === true && isTransfer(trip) && isLunchStopOffered(trip.from, trip.to);
}

/**
 * 3 or more private transfers in the booking: every lunch stop is free.
 * A transfer whose route does not offer the stop still counts toward the 3;
 * a full-day service does not.
 */
export function isLunchStopFree(trips: readonly StopTrip[]): boolean {
  return countTransfers(trips) >= LUNCH_STOP.freeFrom;
}

/** Transfers still to add before the lunch stops are free (0 once they are). */
export function transfersUntilLunchStopFree(trips: readonly StopTrip[]): number {
  return Math.max(0, LUNCH_STOP.freeFrom - countTransfers(trips));
}

/** Lunch stops selected in the booking, on transfers that offer them. */
export function countLunchStops(trips: readonly StopTrip[]): number {
  return trips.filter(hasLunchStop).length;
}

/** USD this trip's lunch stop adds to the booking. */
export function lunchStopChargeFor(trip: StopTrip, trips: readonly StopTrip[]): number {
  return hasLunchStop(trip) && !isLunchStopFree(trips) ? LUNCH_STOP.price : 0;
}

/** USD the stops of this trip add to the booking. */
export function tripStopsCharge(trip: StopTrip, trips: readonly StopTrip[]): number {
  return lunchStopChargeFor(trip, trips);
}

/** USD every stop in the booking adds to it. */
export function stopsCharge(trips: readonly StopTrip[]): number {
  return trips.reduce((sum, trip) => sum + tripStopsCharge(trip, trips), 0);
}

function money(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * What one trip adds to the booking total: its route price (or the price of
 * its day), plus its stops, plus its child seats (src/lib/childSeats.ts).
 * The per-trip amounts of a booking always add up to `bookingTotal`.
 */
export function tripAmount(
  trip: StopTrip & Pick<TripItem, "price">,
  trips: readonly StopTrip[],
): number {
  return money((Number(trip.price) || 0) + tripStopsCharge(trip, trips) + childSeatsCharge(trip));
}

/** The booking total: every route price plus the stops and the child seats. */
export function bookingTotal(trips: readonly (StopTrip & Pick<TripItem, "price">)[]): number {
  return money(
    trips.reduce((sum, trip) => sum + (Number(trip.price) || 0), 0) +
      stopsCharge(trips) +
      bookingChildSeatsCharge(trips),
  );
}

/** Lunch stops the booking gets at no charge: all of them from 3 transfers, none before. */
export function freeLunchStops(trips: readonly StopTrip[]): number {
  return isLunchStopFree(trips) ? countLunchStops(trips) : 0;
}

/** USD the 3-transfer rule takes off the booking: its lunch stops at list price. */
export function lunchStopSavings(trips: readonly StopTrip[]): number {
  return freeLunchStops(trips) * LUNCH_STOP.price;
}

/**
 * The booking total, line by line, as the receipt prints it: every stop at
 * its list price, one line for what the 3-transfer rule takes off, and the
 * child seats. `routes + lunchList - lunchDiscount + childSeatsCharge` is
 * always `total`, and `total` is always `bookingTotal(trips)`.
 */
export interface StopsBreakdown {
  /** Base prices of every item, transfers and full days, before any extra. */
  routes: number;
  /** The part of `routes` that is full-day services (0 in a booking of transfers). */
  dayServices: number;
  /** Lunch stops in the booking, and what they cost at list price. */
  lunchStops: number;
  lunchList: number;
  /** What the 3-transfer rule takes off: `lunchList` or 0. */
  lunchDiscount: number;
  /** Child seats in the booking (src/lib/childSeats.ts), and what they cost. */
  childSeats: number;
  childSeatsCharge: number;
  /** What is charged. */
  total: number;
}

export function stopsBreakdown(
  trips: readonly (StopTrip & Pick<TripItem, "price">)[],
): StopsBreakdown {
  const base = (items: typeof trips) => money(items.reduce((sum, trip) => sum + (Number(trip.price) || 0), 0));
  const routes = base(trips);
  const lunchStops = countLunchStops(trips);
  const lunchList = lunchStops * LUNCH_STOP.price;
  const lunchDiscount = lunchStopSavings(trips);
  const seatsCharge = bookingChildSeatsCharge(trips);
  return {
    routes,
    dayServices: base(trips.filter((trip) => !isTransfer(trip))),
    lunchStops,
    lunchList,
    lunchDiscount,
    childSeats: bookingChildSeats(trips),
    childSeatsCharge: seatsCharge,
    total: money(routes + lunchList - lunchDiscount + seatsCharge),
  };
}

/**
 * The trip with only the stops we sell on it: a flag for a stop the route
 * does not offer is dropped, and so is the retired supermarket stop that an
 * old cart may still carry. The server runs every booking through this
 * before pricing or saving it, whatever the browser sent, together with
 * withCleanChildSeats (src/lib/childSeats.ts) for the seats.
 */
export function withOfferedStops<T extends StopTrip>(trip: T): T {
  const clean: StopTrip & { supermarketStop?: unknown } = { ...trip };
  delete clean.lunchStop;
  delete clean.supermarketStop;
  if (hasLunchStop(trip)) clean.lunchStop = true;
  return clean as T;
}

/**
 * The stops of a trip as the operations panel reads them (always Spanish,
 * like the rest of the panel). Two kinds of segment, joined with " · " by
 * the caller:
 *  - what the driver has to do, with no money in it, so it reaches the
 *    provider's service sheet;
 *  - an "Interno:" line saying what was charged, which the sheet leaves out.
 */
export function panelStopNotes(trip: StopTrip, trips: readonly StopTrip[]): string[] {
  const notes: string[] = [];
  if (hasLunchStop(trip)) {
    notes.push("Parada para almorzar (aprox. 1.5 h)");
    notes.push(
      isLunchStopFree(trips)
        ? `Interno: parada para almorzar de cortesía por ${LUNCH_STOP.freeFrom} traslados o más en la reserva`
        : `Interno: parada para almorzar cobrada, US$${LUNCH_STOP.price}`,
    );
  }
  return notes;
}
