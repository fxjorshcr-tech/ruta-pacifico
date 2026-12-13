import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabaseAdmin";
import { addDays, costaRicaNow } from "@/lib/leadTime";
import { eveReminderApplies } from "@/lib/followUps";
import { sendReminderEmail, type ReminderLeg } from "@/lib/reminderEmail";
import { sendDueReviewRequests, type ReviewRunResult } from "@/lib/reviewRequestRun";

/**
 * Daily Vercel cron (vercel.json, 16:00 UTC = 10:00 a.m. in Costa Rica):
 * the day-before reminder for every confirmed Ruta Pacifico service of
 * tomorrow that has a customer email, one email per booking. Reads the
 * operations panel (`admin_bookings`, `company = 'ruta'`), so it covers web
 * bookings and the ones the owner entered by hand, and writes what the
 * panel says today. A service booked two days ahead or less is skipped
 * (src/lib/followUps.ts). Can't Wait Travel's cron does the same for its
 * own rows and leaves Ruta's alone.
 *
 * Each row is claimed (`reminder_sent_at`) before its email goes out, so
 * two overlapping runs never write to the same customer twice. A send that
 * fails is tried once more; if it fails again the rows are released, and a
 * later call on the same day can still send it.
 *
 * The same run then sends the review requests that are due (the day after
 * an airport drop-off, or a few days after a last service with nothing else
 * booked: src/lib/reviewRequest.ts). They go after the reminders and inside
 * what is left of the run's time, so they can never hold a reminder back.
 *
 * When CRON_SECRET is configured, only Vercel's cron (Authorization:
 * Bearer) is accepted. Without it the route still runs, as this project's
 * other cron does: a call can only send, once, the reminders and review
 * requests the scheduled run would send anyway, and only inside the sending
 * hours below; it then answers without figures.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Costa Rica hours between which a reminder may go out. */
const SEND_FROM_HOUR = 8;
const SEND_UNTIL_HOUR = 20;
/** Pause between two sends, to stay inside the email provider's rate limit. */
const PAUSE_MS = 600;
/** Wait before the second and last attempt of a send that failed. */
const RETRY_PAUSE_MS = 1500;
/** The review requests stop this long after the run started (maxDuration is 60 s). */
const REVIEW_BUDGET_MS = 45_000;

const LOG = "[BookingReminder]";

interface PanelRow {
  id: string;
  booking_code: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_language: string | null;
  service_date: string;
  pickup_time: string | null;
  pickup_location: string | null;
  dropoff_location: string | null;
  adults: number | null;
  children: number | null;
  flight_info: string | null;
  booked_at: string | null;
  created_at: string | null;
}

const COLUMNS =
  "id, booking_code, customer_name, customer_email, customer_language, service_date, pickup_time, pickup_location, dropoff_location, adults, children, flight_info, booked_at, created_at";

function legOf(row: PanelRow): ReminderLeg {
  return {
    pickupTime: row.pickup_time,
    pickupLocation: row.pickup_location,
    dropoffLocation: row.dropoff_location,
    passengers: (row.adults || 0) + (row.children || 0),
    flightInfo: row.flight_info,
  };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET(req: NextRequest) {
  const startedAt = Date.now();
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { date: today, hour } = costaRicaNow();
  if (hour < SEND_FROM_HOUR || hour >= SEND_UNTIL_HOUR) {
    return NextResponse.json({ ok: true, ran: false });
  }
  if (!isSupabaseAdminConfigured()) {
    console.error(LOG, "database not configured, nothing sent");
    return NextResponse.json({ ok: false, error: "Not configured" }, { status: 503 });
  }

  const db = getSupabaseAdmin();
  const tomorrow = addDays(today, 1);
  const { data, error } = await db
    .from("admin_bookings")
    .select(COLUMNS)
    .eq("company", "ruta")
    .eq("service_date", tomorrow)
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .not("customer_email", "is", null);
  if (error) {
    console.error(LOG, "query failed:", error.message);
    return NextResponse.json({ ok: false, error: "Query failed" }, { status: 500 });
  }

  // One email per booking: its legs of tomorrow together.
  let skipped = 0;
  const bookings = new Map<string, PanelRow[]>();
  for (const row of (data ?? []) as PanelRow[]) {
    const email = (row.customer_email || "").trim().toLowerCase();
    if (!/\S+@\S+\.\S+/.test(email)) continue;
    if (!eveReminderApplies(row.service_date, row.booked_at || row.created_at)) {
      skipped++;
      continue;
    }
    const key = `${row.booking_code || row.id}|${email}`;
    bookings.set(key, [...(bookings.get(key) ?? []), row]);
  }

  let sent = 0;
  let failed = 0;
  for (const rows of bookings.values()) {
    // Claim first: only the rows this run takes are written about.
    const { data: claimed, error: claimError } = await db
      .from("admin_bookings")
      .update({ reminder_sent_at: new Date().toISOString() })
      .in("id", rows.map((r) => r.id))
      .is("reminder_sent_at", null)
      .select("id");
    if (claimError) {
      console.error(LOG, "claim failed:", claimError.message);
      failed++;
      continue;
    }
    const ids = new Set((claimed ?? []).map((r) => r.id as string));
    const mine = rows.filter((r) => ids.has(r.id));
    if (mine.length === 0) continue; // another run took them

    const first = mine[0];
    const reminder = {
      customerEmail: (first.customer_email || "").trim(),
      customerName: first.customer_name || "traveler",
      customerLanguage: first.customer_language,
      bookingCode: first.booking_code || "",
      serviceDate: tomorrow,
      legs: mine.map(legOf),
    };
    let ok = await sendReminderEmail(reminder);
    if (!ok) {
      await pause(RETRY_PAUSE_MS);
      ok = await sendReminderEmail(reminder);
    }
    if (ok) {
      sent++;
    } else {
      failed++;
      const { error: releaseError } = await db
        .from("admin_bookings")
        .update({ reminder_sent_at: null })
        .in("id", [...ids]);
      if (releaseError) console.error(LOG, "release failed:", releaseError.message);
    }
    await pause(PAUSE_MS);
  }

  console.log(`${LOG} ${tomorrow}: ${sent} sent, ${failed} failed, ${skipped} skipped (booked two days ahead or less)`);

  // Review requests ride on the same daily run; a problem there never fails the reminders.
  let reviews: ReviewRunResult = { sent: 0, failed: 0, waiting: 0 };
  try {
    reviews = await sendDueReviewRequests(db, today, startedAt + REVIEW_BUDGET_MS);
  } catch (err) {
    console.error(LOG, "review requests threw:", err);
  }

  return NextResponse.json(
    secret ? { ok: true, ran: true, date: tomorrow, sent, failed, skipped, reviews } : { ok: true, ran: true },
  );
}
