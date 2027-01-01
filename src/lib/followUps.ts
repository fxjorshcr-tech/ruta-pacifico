import { costaRicaNow } from "@/lib/leadTime";

/**
 * Which automatic emails a booking gets, by how far away the trip is. Same
 * table as Can't Wait Travel (cwt-web/reservas-app/src/lib/email-followups.ts),
 * so a customer of either brand is written to on the same rhythm:
 *
 *   days until the trip   "step by step", once paid   +1 day "your way back?"   day-before reminder (cron)
 *   8 or more             yes                         yes                       yes
 *   3 to 7                yes                         no                        yes
 *   0 to 2                yes                         no                        no: the booking emails
 *                                                                               are still fresh
 *
 * "Step by step" follows the payment, not the booking: it goes out within 20
 * minutes of the booking showing as paid in the panel, and never to a booking
 * that is still unpaid (src/lib/howItWorksDue.ts; owner's rule, 01-01-2027).
 *
 * Everything is counted in Costa Rica calendar days, so a booking made late
 * at night counts the way the customer sees it.
 *
 * After the last service comes the review request, on its own rule
 * (src/lib/reviewRequest.ts).
 */

/** A trip booked this many days ahead or less gets no day-before reminder. */
export const SOON_DAYS = 2;
/** The return offer only makes sense while the trip is still far away. */
export const RETURN_OFFER_MIN_DAYS = 8;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function isoDay(value: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY;
}

/** Whole Costa Rica calendar days from `now` to `date` (YYYY-MM-DD). Negative when past, null when unreadable. */
export function daysUntilCR(date: string, now: Date = new Date()): number | null {
  const target = isoDay(date);
  const today = isoDay(costaRicaNow(now).date);
  if (target === null || today === null) return null;
  return target - today;
}

/** "Your way back?" is queued only for a trip still `RETURN_OFFER_MIN_DAYS` or more away. */
export function returnOfferApplies(tripDate: string, now: Date = new Date()): boolean {
  const days = daysUntilCR(tripDate, now);
  return days !== null && days >= RETURN_OFFER_MIN_DAYS;
}

/**
 * Day-before reminder rule for the cron: a service booked `SOON_DAYS` or
 * fewer days ahead is skipped. `bookedOn` is the Costa Rica day the booking
 * was made (YYYY-MM-DD, the panel's `booked_at`) or, failing that, the
 * instant the panel row was created. Unknown → the reminder goes out.
 */
export function eveReminderApplies(
  serviceDate: string,
  bookedOn: string | null | undefined,
): boolean {
  if (!bookedOn) return true;
  const service = isoDay(serviceDate);
  if (service === null) return true;
  let booked: number | null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(bookedOn)) {
    booked = isoDay(bookedOn);
  } else {
    const instant = new Date(bookedOn);
    booked = isNaN(instant.getTime()) ? null : isoDay(costaRicaNow(instant).date);
  }
  if (booked === null) return true;
  return service - booked > SOON_DAYS;
}
