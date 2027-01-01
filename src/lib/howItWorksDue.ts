/**
 * Which web bookings get "Your trip, step by step" now. The email goes only
 * to a booking that is paid (owner's rule, 01-01-2027: sent along with the
 * "payment pending" email, customers read it as a confirmation), so it
 * follows the payment as the operations panel (`admin_bookings`) records it:
 * the card gateway marks the panel rows paid, and so does a Compra Click
 * payment registered by hand, where no site code runs. /api/cron/how-it-works
 * asks this file every 20 minutes.
 *
 * A booking (one `booking_code`) is due when, among the rows it has from the
 * website (`source = 'web'`, or a row typed in the panel that a pay link
 * tied to a stored booking: `external_ref` starts with `ruta:`):
 *
 *   - at least one is live, that is, neither cancelled nor a quote;
 *   - every live one is paid (`paid_at`);
 *   - the last service is today or later (Costa Rica date);
 *   - one of them carries a customer email;
 *
 * and no row of the booking is marked `how_it_works_sent_at`: one email per
 * booking, whatever is added to it later. Only Ruta Pacifico's rows are read
 * (`company = 'ruta'`): Can't Wait Travel sends its own from its own domain.
 *
 * Same rule as Can't Wait Travel
 * (cwt-web/reservas-app/src/lib/how-it-works-due.ts): a change goes in both.
 * No runtime imports, so the cron and tests/howItWorksDue.test.mjs both load
 * this file.
 */

/** Emails sent in one run at most, so a mistake can never write to everyone. */
export const HOW_IT_WORKS_MAX_PER_RUN = 10;

/** A panel row (`admin_bookings`), with the columns the rule reads. */
export interface HowItWorksRow {
  id: string;
  booking_code: string | null;
  company: string | null;
  source: string | null;
  status: string | null;
  customer_email: string | null;
  service_date: string | null;
  paid_at: string | null;
  how_it_works_sent_at: string | null;
  /** `ruta:<code>:<leg>` on a row that has a booking of the website behind it. */
  external_ref?: string | null;
}

/** How `external_ref` starts on a panel row tied to a booking of the website (src/lib/panelRegistry.ts, the panel's pay link). */
export const WEB_ORDER_REF = "ruta:";

/**
 * A row the website knows: booked there, or typed in the panel and given a
 * pay link, which is paid on the website like any other booking.
 */
function fromWebsite(row: Pick<HowItWorksRow, "source" | "external_ref">): boolean {
  return row.source === "web" || (row.external_ref || "").startsWith(WEB_ORDER_REF);
}

/** One email to send: the booking and where it goes. */
export interface HowItWorksBooking<Row extends HowItWorksRow = HowItWorksRow> {
  bookingCode: string;
  email: string;
  /** Its live rows from the website, in service order. */
  legs: Row[];
  /** Every row of the booking: all of them are marked once the email is out. */
  rowIds: string[];
  /** Its first service from today on, and its last one (YYYY-MM-DD). */
  nextService: string;
  lastService: string;
}

const EMAIL = /^\S+@\S+\.\S+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
/** Statuses of a row that is not a service we will run. */
const NOT_LIVE = new Set(["cancelled", "quote"]);

const day = (row: Pick<HowItWorksRow, "service_date">): string => (row.service_date || "").slice(0, 10);

/**
 * The bookings that get the email now, the one with the nearest service
 * first. `rows` are panel rows of any booking; for the answer to be right
 * they must hold every row of each booking they mention. `today` is the
 * Costa Rica date (YYYY-MM-DD).
 */
export function dueHowItWorks<Row extends HowItWorksRow>(
  rows: readonly Row[],
  today: string,
): HowItWorksBooking<Row>[] {
  const byCode = new Map<string, Row[]>();
  for (const row of rows) {
    const code = (row.booking_code || "").trim();
    if (!code || row.company !== "ruta") continue;
    byCode.set(code, [...(byCode.get(code) ?? []), row]);
  }

  const due: HowItWorksBooking<Row>[] = [];
  for (const [bookingCode, all] of byCode) {
    // Already sent, whichever row carries the mark.
    if (all.some((row) => row.how_it_works_sent_at)) continue;
    const legs = all
      .filter((row) => fromWebsite(row) && !NOT_LIVE.has(row.status || ""))
      .sort((a, b) => day(a).localeCompare(day(b)));
    if (legs.length === 0) continue;
    // Paid means the whole booking: one leg still owed and it waits.
    if (!legs.every((row) => row.paid_at)) continue;
    const dates = legs.map(day).filter((d) => ISO_DATE.test(d));
    const lastService = dates[dates.length - 1];
    if (!lastService || lastService < today) continue;
    const email = legs.map((row) => (row.customer_email || "").trim()).find((e) => EMAIL.test(e));
    if (!email) continue;
    due.push({
      bookingCode,
      email,
      legs,
      rowIds: all.map((row) => row.id),
      nextService: dates.find((d) => d >= today) ?? lastService,
      lastService,
    });
  }
  return due.sort(
    (a, b) => a.nextService.localeCompare(b.nextService) || a.bookingCode.localeCompare(b.bookingCode),
  );
}
