import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/leadTime";
import { sendReviewEmail } from "@/lib/reviewEmail";
import { REVIEW_WINDOW_DAYS, dueReviewRequests, type ReviewRow } from "@/lib/reviewRequest";

/**
 * Sends the review requests that are due today, for the daily
 * /api/cron/booking-reminder run. Reads the operations panel
 * (`admin_bookings`, `company = 'ruta'`), so it covers web bookings and the
 * ones the owner entered by hand, and the reviews the owner already
 * recorded as a driver's commission (`driver_extras`). Who is due is
 * decided in src/lib/reviewRequest.ts.
 *
 * The row of the customer's last service is claimed (`review_sent_at`)
 * before the email goes out, so two overlapping runs never write to the
 * same customer twice; a send that fails releases it and tomorrow's run
 * tries again. Sends are capped per run and stop at `deadline`: whoever is
 * left over is still due tomorrow.
 */

/** Requests sent in one run at most. */
export const REVIEW_MAX_PER_RUN = 12;
/** Pause between two sends, to stay inside the email provider's rate limit. */
const PAUSE_MS = 600;
const LOG = "[ReviewRequest]";

const COLUMNS =
  "id, customer_email, customer_name, customer_language, booking_code, service_date, pickup_time, pickup_location, dropoff_location, driver_name, status, source, notes, review_sent_at";

/** Rows read per page, and pages read at most, of the services from today on. */
const PAGE_SIZE = 1000;
const UPCOMING_PAGES = 3;
/** How far back a recorded review still counts as "this customer already left one". */
const REVIEWED_LOOKBACK_DAYS = 90;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Customers whose Google review the owner already recorded: each one is a
 * commission of the driver in `driver_extras` ("Reseña en Google …"), with
 * the reviewer's name and, most times, the booking. Returns their names
 * and emails. A failure here only means somebody may be asked for a review
 * they already wrote, so it never stops the run.
 */
async function reviewersOnRecord(db: SupabaseClient, today: string): Promise<string[]> {
  try {
    const { data: extras, error } = await db
      .from("driver_extras")
      .select("customer_name, booking_id")
      .eq("company", "ruta")
      .eq("kind", "comision")
      .ilike("note", "%rese%a%")
      .gte("extra_date", addDays(today, -REVIEWED_LOOKBACK_DAYS));
    if (error) throw new Error(error.message);
    const found = (extras ?? []) as Array<{ customer_name: string | null; booking_id: string | null }>;
    const who = found.flatMap((x) => (x.customer_name ? [x.customer_name] : []));
    const bookingIds = [...new Set(found.flatMap((x) => (x.booking_id ? [x.booking_id] : [])))];
    if (bookingIds.length > 0) {
      const { data: booked, error: bookedError } = await db
        .from("admin_bookings")
        .select("customer_name, customer_email")
        .in("id", bookingIds);
      if (bookedError) throw new Error(bookedError.message);
      for (const b of (booked ?? []) as Array<{ customer_name: string | null; customer_email: string | null }>) {
        if (b.customer_name) who.push(b.customer_name);
        if (b.customer_email) who.push(b.customer_email);
      }
    }
    return who;
  } catch (err) {
    console.error(LOG, "recorded reviews not read:", err);
    return [];
  }
}

export interface ReviewRunResult {
  sent: number;
  failed: number;
  /** Due today but left for tomorrow's run (cap or deadline). */
  waiting: number;
}

export async function sendDueReviewRequests(
  db: SupabaseClient,
  today: string,
  deadline: number,
): Promise<ReviewRunResult> {
  const result: ReviewRunResult = { sent: 0, failed: 0, waiting: 0 };

  // The services of the last days: these are the customers who may be due.
  const { data: recent, error } = await db
    .from("admin_bookings")
    .select(COLUMNS)
    .eq("company", "ruta")
    .gte("service_date", addDays(today, -REVIEW_WINDOW_DAYS))
    .lt("service_date", today)
    .in("status", ["confirmed", "completed"])
    .not("customer_email", "is", null);
  if (error) {
    console.error(LOG, "query failed:", error.message);
    return result;
  }
  const rows = (recent ?? []) as ReviewRow[];
  if (rows.length === 0) return result;

  // Every service from today on: whoever is in it is still traveling with us.
  // Later legs are often entered by hand without the email, so the rule
  // matches them by booking code and name too.
  for (let page = 0; page < UPCOMING_PAGES; page++) {
    const { data: upcoming, error: upcomingError } = await db
      .from("admin_bookings")
      .select(COLUMNS)
      .eq("company", "ruta")
      .gte("service_date", today)
      .order("id")
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (upcomingError) {
      // Without this answer a customer could be asked mid-trip: send nothing.
      console.error(LOG, "upcoming query failed:", upcomingError.message);
      return result;
    }
    rows.push(...((upcoming ?? []) as ReviewRow[]));
    if ((upcoming ?? []).length < PAGE_SIZE) break;
  }

  // A request already sent to those customers, however old.
  const emails = [
    ...new Set(
      rows.flatMap((r) => {
        const raw = (r.customer_email || "").trim();
        return raw ? [raw, raw.toLowerCase()] : [];
      }),
    ),
  ];
  for (let i = 0; i < emails.length; i += 100) {
    const { data: asked, error: askedError } = await db
      .from("admin_bookings")
      .select(COLUMNS)
      .eq("company", "ruta")
      .in("customer_email", emails.slice(i, i + 100))
      .not("review_sent_at", "is", null);
    if (askedError) {
      // Without this answer a customer could be asked twice: send nothing.
      console.error(LOG, "already-asked query failed:", askedError.message);
      return result;
    }
    rows.push(...((asked ?? []) as ReviewRow[]));
  }

  const due = dueReviewRequests(rows, today, await reviewersOnRecord(db, today));
  for (const [i, request] of due.entries()) {
    if (result.sent + result.failed >= REVIEW_MAX_PER_RUN || Date.now() >= deadline) {
      result.waiting = due.length - i;
      break;
    }
    // Claim first: only a row this run takes is written about.
    const { data: claimed, error: claimError } = await db
      .from("admin_bookings")
      .update({ review_sent_at: new Date().toISOString() })
      .eq("id", request.rowId)
      .is("review_sent_at", null)
      .select("id");
    if (claimError) {
      console.error(LOG, "claim failed:", claimError.message);
      result.failed++;
      continue;
    }
    if ((claimed ?? []).length === 0) continue; // another run took it

    if (await sendReviewEmail(request)) {
      result.sent++;
    } else {
      result.failed++;
      const { error: releaseError } = await db
        .from("admin_bookings")
        .update({ review_sent_at: null })
        .eq("id", request.rowId);
      if (releaseError) console.error(LOG, "release failed:", releaseError.message);
    }
    await pause(PAUSE_MS);
  }

  console.log(`${LOG} ${today}: ${result.sent} sent, ${result.failed} failed, ${result.waiting} left for tomorrow`);
  return result;
}
