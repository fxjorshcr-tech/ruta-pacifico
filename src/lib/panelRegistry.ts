import type { SupabaseClient } from "@supabase/supabase-js";
import { customerLocale, type BookingEmailInput } from "@/lib/bookingEmails";
import { panelChildSeatColumns, panelChildSeatNotes } from "@/lib/childSeats";
import { panelStopNotes, tripAmount } from "@/lib/lunchStop";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabaseAdmin";

/**
 * Operations panel (`admin_bookings`, shared with Cant Wait Travel): every
 * Ruta Pacifico web booking is registered there, one row per shuttle leg,
 * tagged `company = 'ruta'`. Idempotent through `external_ref`
 * (`ruta:<confirmation code>:<leg>`), so a retry or a second call for the
 * same booking never duplicates it. Never throws: the panel must not break
 * the customer's booking.
 */

const LOG = "[panel]";

function externalRef(code: string, leg: number): string {
  return `ruta:${code}:${leg}`;
}

/**
 * How a place reads in the panel: always "Zone, detail". The customer picks
 * the route zone ("La Fortuna (Arenal)", "SJO - Juan Santamaria Int.
 * Airport") and separately types a hotel or address, sometimes something
 * that says nothing on its own ("Terminal", "Hotel", a map link, "We land at
 * 1:50 PM"). Operations need to see where the shuttle goes from and to, so
 * the zone always leads. Same rule as Cant Wait Travel's panel registration.
 */
export function zoneLabel(zone: string | null | undefined): string {
  const z = (zone || "").trim();
  if (!z) return "";
  if (/^SJO\b/i.test(z)) return "SJO Airport";
  if (/^LIR\b/i.test(z)) return "LIR Airport";
  if (/^Alajuela City$/i.test(z)) return "Alajuela";
  return z.replace(/\s*\([^)]*\)\s*$/, "").replace(/,\s*Guanacaste$/i, "").trim();
}

// "Liberia Airport", "SJO", "SJO - Juan Santamaria International Airport":
// the customer only repeated the airport, which adds nothing to the zone.
const ONLY_THE_AIRPORT =
  /^\s*(the\s+)?(liberia|lir|sjo|san jos[eé]|juan santamar[ií]a|daniel oduber)?[\s,–-]*(juan santamar[ií]a|daniel oduber)?\s*(int(ernational|\.)?|internacional)?\s*(airport|aeropuerto)?\s*$/i;

export function placeLabel(
  zone: string | null | undefined,
  address: string | null | undefined,
): string {
  const z = zoneLabel(zone);
  const a = (address || "").trim().replace(/\s+/g, " ");
  if (!a) return z;
  if (!z) return a;
  const airport = / Airport$/.test(z);
  if (airport && ONLY_THE_AIRPORT.test(a)) return z;
  if (a.toLowerCase().startsWith(z.toLowerCase())) return a;
  if (airport && new RegExp(`^${z.slice(0, 3)}\\b`, "i").test(a)) return a;
  return `${z}, ${a}`;
}

/**
 * Calendar day in Costa Rica (UTC-6, no daylight saving) of an instant. The
 * panel's dates are local: a payment at 9 pm must not land on the next day,
 * which is what the UTC day gave.
 */
export function costaRicaDate(iso: string | undefined): string | null {
  const d = iso ? new Date(iso) : new Date();
  if (isNaN(d.getTime())) return null;
  return new Date(d.getTime() - 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function bookedDate(createdAt: string | undefined): string | null {
  return costaRicaDate(createdAt);
}

export async function registerBookingInPanel(
  b: BookingEmailInput,
  opts: { status: "pending" | "confirmed"; paidAt?: string; cardAuth?: string },
  db: SupabaseClient | null = null,
): Promise<void> {
  try {
    if (!db && !isSupabaseAdminConfigured()) return;
    const client = db ?? getSupabaseAdmin();
    const code = b.confirmationCode;
    const rows = b.trips.map((trip, i) => ({
      external_ref: externalRef(code, i + 1),
      company: "ruta",
      booking_code: code,
      voucher_code: `${code}-S${i + 1}`,
      source: "web",
      service_type: "transfer",
      customer_name: b.name.trim(),
      customer_email: b.email.trim() || null,
      customer_phone: b.phone?.trim() || null,
      customer_language: customerLocale(b),
      service_date: trip.date,
      pickup_time: trip.time || null,
      pickup_location: placeLabel(trip.from, trip.pickup) || null,
      // A full-day service has no drop-off place: `to` is the service
      // itself ("Full day at Las Catalinas (return at 6:30 PM)"), kept whole.
      dropoff_location: (trip.dayService ? trip.to.trim() : placeLabel(trip.to, trip.dropoff)) || null,
      adults: trip.adults || 0,
      children: trip.children || 0,
      flight_info: trip.flight?.trim() || null,
      // What the customer wrote, then the paid stops of this leg
      // (src/lib/lunchStop.ts) and its child seats (src/lib/childSeats.ts):
      // the instruction for the driver, and an "Interno:" line with what was
      // charged, which the provider's service sheet leaves out. A leg with
      // children and no seat requested says so.
      notes:
        [trip.notes?.trim(), ...panelStopNotes(trip, b.trips), ...panelChildSeatNotes(trip)]
          .filter(Boolean)
          .join(" · ") || null,
      // The route price plus this leg's stops and child seats, so the legs
      // of a booking add up to the amount charged.
      price_usd: tripAmount(trip, b.trips),
      // The child seats on their own: `child_seats` is the request
      // ({ infant, seat, booster }, null when none), `child_seats_usd` what
      // the customer was charged for it on this leg (already inside
      // `price_usd`) and `child_seats_cost_usd` what the provider is paid for
      // it (US$5 per seat), on top of the net rate. Both 0 when none.
      ...panelChildSeatColumns(trip),
      payment_method: "link",
      apply_bank_fee: true,
      bank_fee_pct: 2.5,
      operated_by: "propio",
      status: opts.status,
      paid_at: opts.paidAt ? costaRicaDate(opts.paidAt) : null,
      card_auth: opts.cardAuth || null,
      booked_at: bookedDate(b.createdAt),
    }));
    const { error } = await client
      .from("admin_bookings")
      .upsert(rows, { onConflict: "external_ref", ignoreDuplicates: true });
    if (!error) return;
    // The three seat columns are newer than the rest of the table. If this
    // code ever runs against a table that does not have them yet, the
    // booking still has to reach the panel: it is registered without them
    // (the notes and `price_usd` carry the seats all the same) and the log
    // says so.
    if (!/child_seats/.test(error.message)) {
      console.error(LOG, "register failed:", error.message);
      return;
    }
    console.error(LOG, "child seat columns missing, registering without them:", error.message);
    const plain = rows.map((row) => {
      const rest: Partial<typeof row> = { ...row };
      delete rest.child_seats;
      delete rest.child_seats_usd;
      delete rest.child_seats_cost_usd;
      return rest;
    });
    const retry = await client
      .from("admin_bookings")
      .upsert(plain, { onConflict: "external_ref", ignoreDuplicates: true });
    if (retry.error) console.error(LOG, "register failed:", retry.error.message);
  } catch (err) {
    console.error(LOG, "register threw:", err);
  }
}

/** The card payment went through: the panel rows of that booking become confirmed and paid. */
export async function markPanelBookingPaid(
  code: string,
  payment: { paidAt: string; authCode?: string },
  db: SupabaseClient | null = null,
): Promise<void> {
  try {
    if (!db && !isSupabaseAdminConfigured()) return;
    const client = db ?? getSupabaseAdmin();
    const { error } = await client
      .from("admin_bookings")
      .update({
        status: "confirmed",
        paid_at: costaRicaDate(payment.paidAt),
        card_auth: payment.authCode || null,
        payment_method: "link",
        updated_at: new Date().toISOString(),
      })
      .like("external_ref", `ruta:${code}:%`)
      .neq("status", "cancelled");
    if (error) console.error(LOG, "mark paid failed:", error.message);
  } catch (err) {
    console.error(LOG, "mark paid threw:", err);
  }
}
