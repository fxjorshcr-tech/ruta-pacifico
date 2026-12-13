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
 *  - Supermarket stop: for whoever needs more time than the quick stop, up
 *    to 1 hour for a full grocery run, US$20,
 *    only on arrivals from Liberia Airport to a beach (LIR_SHORT_BEACHES and
 *    LIR_FAR_BEACHES). Never free: the 3-transfer rule is about lunch only.
 *
 * The quick stop of about 15 minutes (supermarket, ATM or restroom) is part
 * of every transfer and stays free.
 *
 * Owner's rule, 12-12-2026. Cant Wait Travel applies the same one in
 * cwt-web/reservas-app/src/lib/lunch-stop-perk.ts: a change goes in both.
 *
 * No customer copy lives here (see src/i18n/stops.ts), and nothing is
 * imported at runtime, so the arithmetic can be exercised on its own.
 */

import type { TripItem } from "@/lib/booking";

export const LUNCH_STOP = {
  /** USD per transfer. */
  price: 45,
  /** Private transfers in the same booking from which every lunch stop is free. */
  freeFrom: 3,
  /** Minutes at the restaurant, more or less. */
  minutes: 90,
} as const;

export const SUPERMARKET_STOP = {
  /** USD per transfer, always: no rule makes it free. */
  price: 20,
  minMinutes: 45,
  maxMinutes: 60,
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
 * On the way from LIR to any of them, the supermarket stop IS offered.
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
  "JW Marriott (Guanacaste)",
];

/**
 * Beaches farther from Liberia Airport (Sámara, Nosara and the Nicoya
 * Peninsula), by their exact `routes` name. The lunch stop stays on these
 * drives, and the supermarket stop is offered on the way from LIR as well.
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
const SUPERMARKET_BEACHES = new Set([...LIR_SHORT_BEACHES, ...LIR_FAR_BEACHES].map(norm));

function isLir(place: string): boolean {
  return LIR.test(place || "");
}

/** Is the lunch stop sold on the route `from` → `to` (both `routes` names)? */
export function isLunchStopOffered(from: string, to: string): boolean {
  if (isLir(from)) return !SHORT_BEACHES.has(norm(to));
  if (isLir(to)) return !SHORT_BEACHES.has(norm(from));
  return true;
}

/** Is the supermarket stop sold on the route `from` → `to`? Only LIR → a beach. */
export function isSupermarketStopOffered(from: string, to: string): boolean {
  return isLir(from) && SUPERMARKET_BEACHES.has(norm(to));
}

/** The part of a cart item the stops depend on. */
export type StopTrip = Pick<TripItem, "from" | "to"> &
  Partial<Pick<TripItem, "dayService" | "lunchStop" | "supermarketStop">>;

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

/** Same for the supermarket stop. */
export function hasSupermarketStop(trip: StopTrip): boolean {
  return (
    trip.supermarketStop === true && isTransfer(trip) && isSupermarketStopOffered(trip.from, trip.to)
  );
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

/** USD this trip's supermarket stop adds to the booking. */
export function supermarketStopChargeFor(trip: StopTrip): number {
  return hasSupermarketStop(trip) ? SUPERMARKET_STOP.price : 0;
}

/** USD both stops of this trip add to the booking. */
export function tripStopsCharge(trip: StopTrip, trips: readonly StopTrip[]): number {
  return lunchStopChargeFor(trip, trips) + supermarketStopChargeFor(trip);
}

/** USD every stop in the booking adds to it. */
export function stopsCharge(trips: readonly StopTrip[]): number {
  return trips.reduce((sum, trip) => sum + tripStopsCharge(trip, trips), 0);
}

function money(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/**
 * What one trip adds to the booking total: its route price plus its stops.
 * The per-trip amounts of a booking always add up to `bookingTotal`.
 */
export function tripAmount(
  trip: StopTrip & Pick<TripItem, "price">,
  trips: readonly StopTrip[],
): number {
  return money((Number(trip.price) || 0) + tripStopsCharge(trip, trips));
}

/** The booking total: every route price plus the stops. */
export function bookingTotal(trips: readonly (StopTrip & Pick<TripItem, "price">)[]): number {
  return money(trips.reduce((sum, trip) => sum + (Number(trip.price) || 0), 0) + stopsCharge(trips));
}

/** Supermarket stops selected in the booking, on the arrivals that offer them. */
export function countSupermarketStops(trips: readonly StopTrip[]): number {
  return trips.filter(hasSupermarketStop).length;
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
 * its list price, then one line for what the 3-transfer rule takes off.
 * `routes + lunchList + supermarketList - lunchDiscount` is always `total`,
 * and `total` is always `bookingTotal(trips)`.
 */
export interface StopsBreakdown {
  /** Route prices of every item, before any stop. */
  routes: number;
  /** Lunch stops in the booking, and what they cost at list price. */
  lunchStops: number;
  lunchList: number;
  /** Supermarket stops in the booking, and what they cost. */
  supermarketStops: number;
  supermarketList: number;
  /** What the 3-transfer rule takes off: `lunchList` or 0. */
  lunchDiscount: number;
  /** What is charged. */
  total: number;
}

export function stopsBreakdown(
  trips: readonly (StopTrip & Pick<TripItem, "price">)[],
): StopsBreakdown {
  const routes = money(trips.reduce((sum, trip) => sum + (Number(trip.price) || 0), 0));
  const lunchStops = countLunchStops(trips);
  const supermarketStops = countSupermarketStops(trips);
  const lunchList = lunchStops * LUNCH_STOP.price;
  const supermarketList = supermarketStops * SUPERMARKET_STOP.price;
  const lunchDiscount = lunchStopSavings(trips);
  return {
    routes,
    lunchStops,
    lunchList,
    supermarketStops,
    supermarketList,
    lunchDiscount,
    total: money(routes + lunchList + supermarketList - lunchDiscount),
  };
}

/**
 * The trip with only the stops we sell on it: a flag for a stop the route
 * does not offer is dropped. The server runs every booking through this
 * before pricing or saving it, whatever the browser sent.
 */
export function withOfferedStops<T extends StopTrip>(trip: T): T {
  const clean: StopTrip = { ...trip };
  delete clean.lunchStop;
  delete clean.supermarketStop;
  if (hasLunchStop(trip)) clean.lunchStop = true;
  if (hasSupermarketStop(trip)) clean.supermarketStop = true;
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
  if (hasSupermarketStop(trip)) {
    notes.push("Parada larga en supermercado, hasta 1 h");
    notes.push(`Interno: parada en supermercado cobrada, US$${SUPERMARKET_STOP.price}`);
  }
  return notes;
}
