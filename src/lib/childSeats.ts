/**
 * Child seats: an optional paid extra the customer chooses when children
 * travel. This file is the one place that states their facts (the price of
 * each kind of seat, the age guidance, how a request is cleaned and what it
 * adds to a booking); the booking form, the cart, the checkout, the day
 * services, /api/bookings, the emails, the panel registration, the FAQ and
 * llms.txt all read it, so a figure is never typed twice and the amount
 * charged never comes from the browser.
 *
 *  - Infant seat ("nido"): US$10. Car seat: US$10. Booster: US$7.
 *  - Each price is per seat and per transfer. A full-day service counts as
 *    one transfer. There is no discount and no "free from 3 transfers" rule:
 *    that one belongs to the lunch stop only (src/lib/lunchStop.ts).
 *  - The customer decides: our seats, or their own. Nothing is preselected,
 *    and a trip that carries no seat data is charged nothing for seats.
 *  - A booking never carries more seats than it has children.
 *  - The seats belong to the provider that operates the leg, who is paid
 *    US$5 per seat and per transfer for them, whatever the kind of seat
 *    (CHILD_SEAT_PROVIDER_COST): less than what the customer is charged.
 *    The panel row says so (notes and the `child_seats`, `child_seats_usd`
 *    and `child_seats_cost_usd` columns) and so does every notice the owner
 *    gets about the booking. No customer text mentions that amount.
 *
 * Owner's rule, 25-12-2026: until that day the seats were included, and a
 * booking made before it keeps its seats at no charge.
 *
 * No customer copy lives here (see src/i18n/childSeats.ts), and nothing is
 * imported at runtime, so the arithmetic can be exercised on its own.
 */

import type { TripItem } from "@/lib/booking";

/** USD per seat and per transfer, by kind of seat. */
export const CHILD_SEAT_PRICES = {
  /** Infant seat ("nido"). */
  infant: 10,
  /** Car seat. */
  seat: 10,
  /** Booster. */
  booster: 7,
} as const;

export type ChildSeatKind = keyof typeof CHILD_SEAT_PRICES;

/**
 * USD the provider that operates the leg is paid per seat and per transfer,
 * the same for the three kinds. Internal: it is never shown to a customer.
 */
export const CHILD_SEAT_PROVIDER_COST = 5;

/** The kinds of seat, in the order they are shown and listed everywhere. */
export const CHILD_SEAT_KINDS: readonly ChildSeatKind[] = ["infant", "seat", "booster"];

/** How many seats of each kind a trip carries. */
export type ChildSeats = { infant: number; seat: number; booster: number };

/**
 * The age each seat is usually for. Guidance only: the customer picks the
 * seat, and nothing is refused or changed because of an age.
 */
export const CHILD_SEAT_AGES = {
  /** Babies up to about this many months. */
  infant: { toMonths: 12 },
  /** From about 1 to 4 years. */
  seat: { fromYears: 1, toYears: 4 },
  /** From about 4 to 11 years. */
  booster: { fromYears: 4, toYears: 11 },
} as const;

/** The part of a cart item the seats depend on. */
export type SeatTrip = Partial<Pick<TripItem, "children" | "childSeats">>;

/** A whole number of 0 or more; anything that is not a number counts as 0. */
function whole(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

/** Seats in a request, of every kind. */
export function countChildSeats(seats: ChildSeats | null | undefined): number {
  if (!seats) return 0;
  return CHILD_SEAT_KINDS.reduce((sum, kind) => sum + whole(seats[kind]), 0);
}

/**
 * A seat request as we accept it, whatever was sent: whole numbers of 0 or
 * more for the three kinds and never more seats than children. A request
 * over the number of children is cut in the order the seats are listed
 * (infant, car seat, booster). Returns undefined when no seat is left, when
 * the trip has no children or when the input is not a seat request at all.
 */
export function sanitizeChildSeats(input: unknown, children: unknown): ChildSeats | undefined {
  let left = whole(children);
  if (left === 0 || !input || typeof input !== "object" || Array.isArray(input)) return undefined;
  const raw = input as Record<string, unknown>;
  const clean: ChildSeats = { infant: 0, seat: 0, booster: 0 };
  for (const kind of CHILD_SEAT_KINDS) {
    const n = Math.min(whole(raw[kind]), left);
    clean[kind] = n;
    left -= n;
  }
  return countChildSeats(clean) > 0 ? clean : undefined;
}

/** USD a set of seats costs on one transfer. */
export function childSeatsPrice(seats: ChildSeats | null | undefined): number {
  if (!seats) return 0;
  return CHILD_SEAT_KINDS.reduce((sum, kind) => sum + whole(seats[kind]) * CHILD_SEAT_PRICES[kind], 0);
}

/** USD the provider is paid for a set of seats on one transfer: US$5 per seat, whatever the kind. */
export function childSeatsProviderCost(seats: ChildSeats | null | undefined): number {
  return countChildSeats(seats) * CHILD_SEAT_PROVIDER_COST;
}

/** Children travelling on the trip. */
export function childrenOn(trip: SeatTrip): number {
  return whole(trip.children);
}

/**
 * The seats a trip carries, cleaned on the way out: every reader goes
 * through here, so a request that was stored as the browser sent it is
 * still never shown or charged beyond the trip's children.
 */
export function tripChildSeats(trip: SeatTrip): ChildSeats | undefined {
  return sanitizeChildSeats(trip.childSeats, trip.children);
}

/** USD this trip's seats add to the booking. A trip with no seat data adds nothing. */
export function childSeatsCharge(trip: SeatTrip): number {
  return childSeatsPrice(tripChildSeats(trip));
}

/** Seats in the whole booking. */
export function bookingChildSeats(trips: readonly SeatTrip[]): number {
  return trips.reduce((sum, trip) => sum + countChildSeats(tripChildSeats(trip)), 0);
}

/** USD every seat in the booking adds to it. */
export function bookingChildSeatsCharge(trips: readonly SeatTrip[]): number {
  return trips.reduce((sum, trip) => sum + childSeatsCharge(trip), 0);
}

/** Children travel on this trip and no seat was requested for them. */
export function hasChildrenWithoutSeats(trip: SeatTrip): boolean {
  return childrenOn(trip) > 0 && !tripChildSeats(trip);
}

/**
 * The trip with its seat request cleaned, or without one when nothing valid
 * is left. The server runs every booking through this before pricing or
 * saving it, whatever the browser sent.
 */
export function withCleanChildSeats<T extends SeatTrip>(trip: T): T {
  const clean: SeatTrip = { ...trip };
  delete clean.childSeats;
  const seats = tripChildSeats(trip);
  if (seats) clean.childSeats = seats;
  return clean as T;
}

/** The names the operations panel uses for each kind of seat. */
const PANEL_NAMES: Record<ChildSeatKind, readonly [one: string, many: string]> = {
  infant: ["nido", "nidos"],
  seat: ["silla", "sillas"],
  booster: ["booster", "boosters"],
};

/** "1 nido, 1 silla, 2 boosters": the seats of a trip as the panel lists them. */
export function panelChildSeatList(seats: ChildSeats): string {
  return CHILD_SEAT_KINDS.filter((kind) => seats[kind] > 0)
    .map((kind) => `${seats[kind]} ${PANEL_NAMES[kind][seats[kind] === 1 ? 0 : 1]}`)
    .join(", ");
}

/** What a trip with children and no seat requested reads as, in the panel and to the owner. */
const NO_SEATS_REQUESTED = "Niños sin sillas pedidas: traen las suyas";

/**
 * The seats of a trip as the operations panel reads them (always Spanish,
 * like the rest of the panel), joined with " · " by the caller next to the
 * stops of src/lib/lunchStop.ts:
 *  - what the driver has to bring, with no money in it, so it reaches the
 *    provider's service sheet;
 *  - an "Interno:" line saying what was charged and what the provider is
 *    paid for them (US$5 per seat), which the sheet leaves out.
 * A trip with children and no seat says so, so nobody wonders on the day:
 * the family brings its own.
 */
export function panelChildSeatNotes(trip: SeatTrip): string[] {
  const seats = tripChildSeats(trip);
  if (seats) {
    return [
      `Sillas: ${panelChildSeatList(seats)}`,
      `Interno: sillas cobradas, US$${childSeatsPrice(seats)} · al proveedor US$${childSeatsProviderCost(seats)}`,
    ];
  }
  return childrenOn(trip) > 0 ? [NO_SEATS_REQUESTED] : [];
}

/** The three `admin_bookings` columns that carry the seats of a leg. */
export interface PanelChildSeatColumns {
  /** The seats requested on the leg, or null when none were. */
  child_seats: ChildSeats | null;
  /** USD the customer was charged for them on that leg; 0 when none. */
  child_seats_usd: number;
  /** USD the provider that operates the leg is paid for them; 0 when none. */
  child_seats_cost_usd: number;
}

/**
 * The seats of a leg as columns of the panel row, next to the notes: the
 * request itself, what was charged for it and what the provider is paid for
 * it, so the panel can add up what is owed to each provider without reading
 * the notes. `price_usd` of the row already includes `child_seats_usd`;
 * `child_seats_cost_usd` is owed on top of the provider's net rate.
 */
export function panelChildSeatColumns(trip: SeatTrip): PanelChildSeatColumns {
  const seats = tripChildSeats(trip);
  return {
    child_seats: seats ?? null,
    child_seats_usd: childSeatsPrice(seats),
    child_seats_cost_usd: childSeatsProviderCost(seats),
  };
}

/** One line about the child seats of a leg, for the owner. */
export interface OwnerChildSeatLine {
  /** Position of the leg in the booking, from 1. */
  leg: number;
  /** The leg carries paid seats (false: children travel and none were requested). */
  charged: boolean;
  /** USD charged for the seats of this leg. */
  amount: number;
  /** The line itself, in Spanish; in a booking with several legs it names the leg. */
  text: string;
}

/**
 * What the owner reads about child seats on every notice of a booking (the
 * internal copy of the booking emails, the payment-failed notice): one line
 * per leg that has children, in Spanish like the panel. A leg with seats
 * says which ones, what was charged and what the provider is paid for them
 * (US$5 per seat); a leg with children and no seat says the family brings
 * its own.
 * Legs without children are left out, so a booking without children gives
 * no line at all.
 *
 * `unpaid` is for a booking that has not been charged yet (the pending copy,
 * while the owner still has to send the payment link, and the notice about a
 * payment that did not go through): the seats read as requested, inside the
 * total, not as charged.
 */
export function ownerChildSeatLines(
  trips: readonly SeatTrip[],
  opts: { unpaid?: boolean } = {},
): OwnerChildSeatLine[] {
  const several = trips.length > 1;
  const lines: OwnerChildSeatLine[] = [];
  trips.forEach((trip, i) => {
    const seats = tripChildSeats(trip);
    if (!seats && childrenOn(trip) === 0) return;
    const amount = childSeatsPrice(seats);
    const owed = `US$${childSeatsProviderCost(seats)} (US$${CHILD_SEAT_PROVIDER_COST} por silla)`;
    const body = !seats
      ? `${NO_SEATS_REQUESTED}.`
      : opts.unpaid
        ? `🪑 Sillas pedidas: ${panelChildSeatList(seats)} · US$${amount}, dentro del total. Al cobrar, al proveedor se le pagan ${owed}.`
        : `🪑 Sillas cobradas: ${panelChildSeatList(seats)} · US$${amount}. Al proveedor se le pagan ${owed}.`;
    lines.push({
      leg: i + 1,
      charged: Boolean(seats),
      amount,
      text: several ? `Tramo ${i + 1}: ${body}` : body,
    });
  });
  return lines;
}
