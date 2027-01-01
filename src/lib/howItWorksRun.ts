import type { SupabaseClient } from "@supabase/supabase-js";
import type { TripItem } from "@/lib/booking";
import type { BookingEmailInput } from "@/lib/bookingEmails";
import { sanitizeChildSeats } from "@/lib/childSeats";
import { scheduleHowItWorksEmail } from "@/lib/howItWorksEmail";
import {
  HOW_IT_WORKS_MAX_PER_RUN,
  WEB_ORDER_REF,
  dueHowItWorks,
  type HowItWorksBooking,
  type HowItWorksRow,
} from "@/lib/howItWorksDue";
import { costaRicaNow } from "@/lib/leadTime";
import { panelStopNotes } from "@/lib/lunchStop";
import { isDayServiceLeg } from "@/lib/reminderEmail";
import { rpBookingToEmailInput, type RpBookingRow } from "@/lib/rpBookings";
import { VEHICLE_TIERS, tierForPax } from "@/lib/vehicles";

/**
 * Sends "Your trip, step by step" to the web bookings that are paid and have
 * not had it yet, for /api/cron/how-it-works (every 20 minutes). Reads the
 * operations panel (`admin_bookings`, `company = 'ruta'`), where a payment
 * shows up whichever way it came: the card gateway, or a Compra Click
 * payment registered by hand. Who is due is decided in
 * src/lib/howItWorksDue.ts.
 *
 * What the email says comes from the booking as the website stored it
 * (`rp_bookings`) when there is one and it still has the legs, dates and
 * times the panel holds. Otherwise it is written from the panel rows: a
 * booking made while the site does not charge cards (the payment-link flow
 * of /api/bookings) is stored nowhere else, and a date or time corrected in
 * the panel is what the customer has to read.
 *
 * Every row of the booking is claimed (`how_it_works_sent_at`) right before
 * its email goes out, so two overlapping runs never write to the same
 * customer twice; a send that fails releases them and the next run tries
 * again. A booking that cannot be read, or cannot be written (a panel row
 * without a clock time or a place), is skipped, left unmarked and named in
 * the result. Sends are capped per run and stop at `deadline`: whoever is
 * left over is still due on the next run.
 */

/** Pause between two sends, to stay inside the email provider's rate limit. */
const PAUSE_MS = 600;
/** Paid rows without the mark read per run, the nearest services first. */
const CANDIDATE_ROWS = 200;
const LOG = "[HowItWorks]";

const COLUMNS =
  "id, booking_code, company, source, external_ref, status, customer_email, customer_name, customer_language, service_date, pickup_time, pickup_location, dropoff_location, adults, children, flight_info, notes, child_seats, paid_at, how_it_works_sent_at";

/** A panel row, with what the rule reads and what the email needs. */
export interface HowItWorksPanelRow extends HowItWorksRow {
  customer_name: string | null;
  customer_language: string | null;
  pickup_time: string | null;
  pickup_location: string | null;
  dropoff_location: string | null;
  adults: number | null;
  children: number | null;
  flight_info: string | null;
  notes: string | null;
  child_seats: unknown;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const CLOCK = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(?:([ap])\.?\s*m\.?)?$/i;

/**
 * The panel keeps the pickup time as text. "9:05:00" → "09:05",
 * "2:30 PM" → "14:30"; null when the text is not a clock time
 * ("por confirmar").
 */
function clock(time: string | null): string | null {
  const m = CLOCK.exec((time || "").trim());
  if (!m) return null;
  let hour = Number(m[1]);
  const half = m[3]?.toLowerCase();
  if (half) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (half === "p" ? 12 : 0);
  }
  if (hour > 23 || Number(m[2]) > 59) return null;
  return `${String(hour).padStart(2, "0")}:${m[2]}`;
}

/** The note the panel carries on a leg that has a lunch stop (src/lib/lunchStop.ts). */
const LUNCH_STOP_NOTE = panelStopNotes({ from: "", to: "", lunchStop: true }, [])[0];

function hasLunchStopNote(notes: string | null): boolean {
  return (notes || "")
    .split("·")
    .some((part) => part.trim() === LUNCH_STOP_NOTE);
}

/**
 * The zone of a panel place: "Tamarindo" of "Tamarindo, Hotel Diria". The
 * panel writes every place as "Zone, detail" (src/lib/panelRegistry.ts), and
 * the detail is whatever the customer typed: only the zone says whether the
 * leg starts or ends at an airport.
 */
function zoneOf(place: string): string {
  return place.split(",")[0].trim() || place;
}

/**
 * The legs of a booking as the panel holds them, in the shape the email
 * reads: the zone of each place is the route, the whole label the address,
 * and there is no drive time. Nothing from the notes reaches the customer.
 * Null when a leg has no clock time or no place: that email cannot be
 * written.
 */
export function panelTrips(legs: readonly HowItWorksPanelRow[]): TripItem[] | null {
  const trips: TripItem[] = [];
  for (const [i, leg] of legs.entries()) {
    const time = clock(leg.pickup_time);
    const pickup = (leg.pickup_location || "").trim();
    const dropoff = (leg.dropoff_location || "").trim();
    const date = (leg.service_date || "").slice(0, 10);
    if (!time || !pickup || !dropoff || !date) return null;
    const adults = Number(leg.adults) || 0;
    const children = Number(leg.children) || 0;
    const tier = tierForPax(adults + children) ?? VEHICLE_TIERS[VEHICLE_TIERS.length - 1];
    // A full-day service is stored with its name where a transfer has its drop-off.
    const isDay = isDayServiceLeg({ dropoffLocation: dropoff });
    const from = zoneOf(pickup);
    const to = isDay ? dropoff : zoneOf(dropoff);
    const seats = sanitizeChildSeats(leg.child_seats, children);
    trips.push({
      id: `panel-${leg.booking_code}-${i + 1}`,
      from,
      to,
      duracion: null,
      date,
      time,
      adults,
      children,
      flight: leg.flight_info?.trim() || undefined,
      pickup,
      dropoff: isDay ? pickup : dropoff,
      vehicleKey: tier.key,
      vehicleName: tier.name,
      vehiclePax: tier.paxLabel,
      // Not shown in this email.
      price: 0,
      isAirportPickup: /^(LIR|SJO)\b/i.test(from),
      ...(isDay ? { dayService: /catalinas/i.test(to) ? ("las-catalinas-day" as const) : ("la-fortuna-driver" as const) } : {}),
      ...(!isDay && hasLunchStopNote(leg.notes) ? { lunchStop: true } : {}),
      ...(seats ? { childSeats: seats } : {}),
    });
  }
  return trips.length > 0 ? trips : null;
}

const byService = (a: HowItWorksPanelRow, b: HowItWorksPanelRow): number =>
  (a.service_date || "").localeCompare(b.service_date || "") ||
  (clock(a.pickup_time) || "99").localeCompare(clock(b.pickup_time) || "99");

/** The date and time of every leg, sorted: two lists that match describe the same services. */
function schedule(legs: ReadonlyArray<{ date: string; time: string | null }>): string {
  return legs
    .map((leg) => `${leg.date} ${leg.time ?? ""}`)
    .sort()
    .join("|");
}

/** The booking as the website stored it, when it still is what the panel holds. */
async function storedBooking(
  db: SupabaseClient,
  code: string,
  legs: readonly HowItWorksPanelRow[],
): Promise<BookingEmailInput | null> {
  const { data, error } = await db
    .from("rp_bookings")
    .select("*")
    .eq("confirmation_code", code)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // Not read is not the same as not there: the run skips it and tries again.
  if (error) throw new Error(`stored booking not read: ${error.message}`);
  const row = data as RpBookingRow | null;
  if (!row || !Array.isArray(row.trips) || row.trips.length === 0) return null;
  const stored = schedule(row.trips.map((trip) => ({ date: trip.date, time: clock(trip.time) })));
  const panel = schedule(legs.map((leg) => ({ date: (leg.service_date || "").slice(0, 10), time: clock(leg.pickup_time) })));
  return stored === panel ? rpBookingToEmailInput(row) : null;
}

/**
 * The email of one booking and where its text came from. The customer's
 * address is the panel's, where the owner corrects it. A string is the
 * reason the booking cannot be written to.
 */
async function howItWorksInput(
  db: SupabaseClient,
  booking: HowItWorksBooking<HowItWorksPanelRow>,
): Promise<{ input: BookingEmailInput; fromPanel: boolean } | string> {
  const legs = [...booking.legs].sort(byService);
  const stored = await storedBooking(db, booking.bookingCode, legs);
  if (stored) return { input: { ...stored, email: booking.email }, fromPanel: false };
  const trips = panelTrips(legs);
  if (!trips) return "a panel row has no clock time or no place";
  const first = legs[0];
  return {
    input: {
      trips,
      name: first.customer_name?.trim() || "traveler",
      email: booking.email,
      phone: "",
      total: 0,
      confirmationCode: booking.bookingCode,
      createdAt: new Date().toISOString(),
      locale: first.customer_language === "es" ? "es" : "en",
    },
    fromPanel: true,
  };
}

export interface HowItWorksRunOptions {
  /** Report what a run would send: nothing is sent and nothing is marked. */
  dry?: boolean;
  /** The instant of the run; now when omitted. */
  now?: Date;
  /** The instant (ms) after which nothing more is sent. */
  deadline?: number;
  /** Pause between two sends, in ms; the tests pass 0. */
  pauseMs?: number;
}

/** Counts and booking codes only: no other customer data leaves the run. */
export interface HowItWorksRunResult {
  ok: boolean;
  dry: boolean;
  sent: number;
  skipped: number;
  errors: number;
  /** Due, left for the next run (cap or deadline). */
  waiting: number;
  codes: {
    sent: string[];
    /** Dry run only: the bookings a real run would write to. */
    would_send: string[];
    /** Of those two lists, the ones written from the panel rows. */
    from_panel: string[];
    skipped: Array<{ code: string; reason: string }>;
    errors: Array<{ code: string; reason: string }>;
    waiting: string[];
  };
  /** Why the run could not read the panel (`ok` is false). */
  error?: string;
}

export async function sendDueHowItWorks(
  db: SupabaseClient,
  opts: HowItWorksRunOptions = {},
): Promise<HowItWorksRunResult> {
  const dry = opts.dry === true;
  const deadline = opts.deadline ?? Number.POSITIVE_INFINITY;
  const pauseMs = opts.pauseMs ?? PAUSE_MS;
  const today = costaRicaNow(opts.now ?? new Date()).date;
  const codes: HowItWorksRunResult["codes"] = {
    sent: [],
    would_send: [],
    from_panel: [],
    skipped: [],
    errors: [],
    waiting: [],
  };
  const result = (error?: string): HowItWorksRunResult => ({
    ok: !error,
    dry,
    sent: codes.sent.length,
    skipped: codes.skipped.length,
    errors: codes.errors.length,
    waiting: codes.waiting.length,
    codes,
    ...(error ? { error } : {}),
  });

  // Paid rows without the mark, with a service still ahead: their bookings
  // may be due. Two reads, one per way a row belongs to the website: booked
  // there, or typed in the panel and tied to a stored booking by a pay link.
  const paidUnmarked = (tiedByPayLink: boolean) => {
    const rows = db
      .from("admin_bookings")
      .select("booking_code")
      .eq("company", "ruta")
      .not("paid_at", "is", null)
      .is("how_it_works_sent_at", null)
      .not("status", "in", '("cancelled","quote")')
      .gte("service_date", today);
    return (tiedByPayLink ? rows.like("external_ref", `${WEB_ORDER_REF}%`) : rows.eq("source", "web"))
      .order("service_date", { ascending: true })
      .limit(CANDIDATE_ROWS);
  };
  const [booked, tied] = await Promise.all([paidUnmarked(false), paidUnmarked(true)]);
  const candidatesError = booked.error || tied.error;
  if (candidatesError) {
    console.error(LOG, "query failed:", candidatesError.message);
    return result(`query failed: ${candidatesError.message}`);
  }
  const candidates = [...(booked.data ?? []), ...(tied.data ?? [])] as Array<{ booking_code: string | null }>;
  const bookingCodes = [...new Set(candidates.flatMap((r) => (r.booking_code ? [r.booking_code] : [])))];
  if (bookingCodes.length === 0) return result();

  // Every row of those bookings: a leg still owed, or a mark on another leg, holds the email back.
  const { data: all, error: allError } = await db
    .from("admin_bookings")
    .select(COLUMNS)
    .eq("company", "ruta")
    .in("booking_code", bookingCodes);
  if (allError) {
    // Without this answer a customer could be written to twice: send nothing.
    console.error(LOG, "booking rows query failed:", allError.message);
    return result(`query failed: ${allError.message}`);
  }

  let taken = 0;
  for (const booking of dueHowItWorks((all ?? []) as unknown as HowItWorksPanelRow[], today)) {
    const code = booking.bookingCode;
    if (taken >= HOW_IT_WORKS_MAX_PER_RUN || Date.now() >= deadline) {
      codes.waiting.push(code);
      continue;
    }

    let built: Awaited<ReturnType<typeof howItWorksInput>>;
    try {
      built = await howItWorksInput(db, booking);
    } catch (err) {
      console.error(LOG, `${code}: booking not read:`, err);
      built = "the booking could not be read";
    }
    if (typeof built === "string") {
      codes.skipped.push({ code, reason: built });
      continue;
    }

    taken++;
    if (dry) {
      codes.would_send.push(code);
      if (built.fromPanel) codes.from_panel.push(code);
      continue;
    }

    // Claim first: only a booking this run takes whole is written to.
    const { data: claimed, error: claimError } = await db
      .from("admin_bookings")
      .update({ how_it_works_sent_at: new Date().toISOString() })
      .in("id", booking.rowIds)
      .is("how_it_works_sent_at", null)
      .select("id");
    if (claimError) {
      console.error(LOG, `${code}: claim failed:`, claimError.message);
      codes.errors.push({ code, reason: "claim failed" });
      continue;
    }
    const ids = ((claimed ?? []) as Array<{ id: string }>).map((r) => r.id);
    const release = async (): Promise<boolean> => {
      if (ids.length === 0) return true;
      const { error: releaseError } = await db
        .from("admin_bookings")
        .update({ how_it_works_sent_at: null })
        .in("id", ids);
      if (releaseError) console.error(LOG, `${code}: release failed:`, releaseError.message);
      return !releaseError;
    };
    if (ids.length !== booking.rowIds.length) {
      // Another run marked some of its rows first: that one writes to the customer.
      await release();
      codes.skipped.push({ code, reason: "taken by another run" });
      continue;
    }

    if (await scheduleHowItWorksEmail(built.input, null)) {
      codes.sent.push(code);
      if (built.fromPanel) codes.from_panel.push(code);
    } else {
      const released = await release();
      codes.errors.push({
        code,
        reason: released ? "send failed" : "send failed and the mark could not be released",
      });
    }
    if (pauseMs > 0) await pause(pauseMs);
  }

  const summary = result();
  if (summary.sent + summary.skipped + summary.errors + summary.waiting + codes.would_send.length > 0) {
    console.log(
      `${LOG} ${today}${dry ? " (dry run)" : ""}: ${summary.sent} sent, ${codes.would_send.length} would be sent, ${summary.skipped} skipped, ${summary.errors} failed, ${summary.waiting} left for the next run`,
    );
  }
  return summary;
}
