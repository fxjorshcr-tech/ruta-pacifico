/**
 * Guanacaste closed days: travel dates on which we have no vehicle in
 * Guanacaste. On these days no transfer that starts and ends in Guanacaste
 * can be booked: between Liberia Airport (LIR) and a Guanacaste beach or
 * another local place, and from one beach to another. The Las Catalinas day
 * is closed too. Every other route stays open, including Liberia Airport to
 * La Fortuna, Monteverde or San José, and a Guanacaste beach to the rest of
 * the country.
 *
 * src/lib/closedDay.ts reads this file, so the booking form, the checkout
 * page and /api/bookings need no change of their own. A date belongs in one
 * list only: a day that is closed on every route goes in FULL_DATES of
 * closedDay.ts instead.
 *
 * This file imports nothing, so tests/guanacasteDay.test.mjs runs it as is.
 * The same rule lives in cwt-web/reservas-app/src/lib/guanacaste-day.ts: a
 * change goes in both.
 */

export const GUANACASTE_CLOSED = {
  /**
   * Travel dates without vehicles in Guanacaste, in order (owner,
   * 30-12-2026: on January 1 the Guanacaste operator does not work; Liberia
   * Airport to La Fortuna, Monteverde and the rest of the country is covered
   * with vans from there, so it stays open).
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

/**
 * The Guanacaste places of the same table that are not a beach. "penas
 * blancas" needs its "(nicaragua": Los Chiles is a Nicaragua border too, and
 * it is not in Guanacaste.
 */
const INLAND_WORDS: readonly string[] = ["rincon de la vieja", "rio perdido", "penas blancas (nicaragua"];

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

/**
 * True for any place in Guanacaste: Liberia Airport, a beach, Rincón de la
 * Vieja, Río Perdido or the Peñas Blancas border.
 */
export function isGuanacastePlace(place: unknown): boolean {
  if (typeof place !== "string") return false;
  if (isLir(place) || isGuanacasteBeach(place)) return true;
  const name = norm(place);
  return INLAND_WORDS.some((word) => name.includes(word));
}

/** True when a travel date is one of the days without vehicles in Guanacaste. */
export function isGuanacasteClosedDay(date: unknown): boolean {
  const day = isoDay(date);
  return day !== null && GUANACASTE_CLOSED.DATES.includes(day);
}

/**
 * True when this transfer cannot be booked: it travels on one of those days
 * and both ends are in Guanacaste.
 */
export function isGuanacasteBlocked(date: unknown, from: unknown, to: unknown): boolean {
  if (!isGuanacasteClosedDay(date)) return false;
  return isGuanacastePlace(from) && isGuanacastePlace(to);
}

/** The days that have not passed yet; `today` is a YYYY-MM-DD date in Costa Rica. */
export function upcomingGuanacasteClosedDays(today: string): string[] {
  return GUANACASTE_CLOSED.DATES.filter((d) => d >= today);
}
