/**
 * Guanacaste closed days: travel dates on which we have no vehicle in
 * Guanacaste. On these days no transfer that starts or ends at Liberia
 * Airport (LIR) can be booked, and none between two Guanacaste beaches; the
 * Las Catalinas day is closed too. Every other route stays open, including a
 * transfer between a Guanacaste beach and the rest of the country.
 *
 * It is the mirror image of src/lib/closedDay.ts, where Liberia Airport is
 * the exception: here it is what closes. That file reads this one, so the
 * booking form, the checkout page and /api/bookings need no change of their
 * own. A date belongs in one list only: a day that is closed on every route
 * goes in FULL_DATES of closedDay.ts instead.
 *
 * This file imports nothing, so tests/guanacasteDay.test.mjs runs it as is.
 * The same rule lives in cwt-web/reservas-app/src/lib/guanacaste-day.ts: a
 * change goes in both.
 */

export const GUANACASTE_CLOSED = {
  /**
   * Travel dates without vehicles in Guanacaste, in order (owner,
   * 30-12-2026: on January 1 the Guanacaste operator does not work).
   */
  DATES: ["2027-01-01"] as readonly string[],
} as const;

/**
 * Words that single out a Guanacaste beach in a place name of the shared
 * `routes` table, lower case and without accents. "playa hermosa" needs its
 * "(guanacaste)": there is another Playa Hermosa next to Jaco.
 */
const BEACH_WORDS: readonly string[] = [
  "costa elena",
  "papagayo",
  "playa panama",
  "playa hermosa (guanacaste)",
  "playas del coco",
  "ocotal",
  "riu guanacaste",
  "las catalinas",
  "potrero",
  "flamingo",
  "brasilito",
  "conchal",
  "playa grande",
  "tamarindo",
  "avellanas",
  "playa negra",
  "junquillal",
  "pinilla",
  "jw marriott",
  "samara",
  "carrillo",
  "nosara",
  "islita",
];

function norm(place: string): string {
  return place
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function isoDay(date: unknown): string | null {
  if (typeof date !== "string") return null;
  const day = date.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

function isLir(place: unknown): boolean {
  return typeof place === "string" && /\bLIR\b/i.test(place);
}

/** True for a Guanacaste beach, from JW Marriott Costa Elena down to Punta Islita. */
export function isGuanacasteBeach(place: unknown): boolean {
  if (typeof place !== "string") return false;
  const name = norm(place);
  return BEACH_WORDS.some((word) => name.includes(word));
}

/** True when a travel date is one of the days without vehicles in Guanacaste. */
export function isGuanacasteClosedDay(isoDate: unknown): boolean {
  const day = isoDay(isoDate);
  return day !== null && GUANACASTE_CLOSED.DATES.includes(day);
}

/**
 * True when this trip cannot be booked: it travels on one of those days and
 * either end is Liberia Airport, or both ends are Guanacaste beaches.
 */
export function isGuanacasteBlocked(isoDate: unknown, from: unknown, to: unknown): boolean {
  if (!isGuanacasteClosedDay(isoDate)) return false;
  return isLir(from) || isLir(to) || (isGuanacasteBeach(from) && isGuanacasteBeach(to));
}

/** The days that have not passed yet; `today` is a YYYY-MM-DD date in Costa Rica. */
export function upcomingGuanacasteClosedDays(today: string): string[] {
  return GUANACASTE_CLOSED.DATES.filter((d) => d >= today);
}
