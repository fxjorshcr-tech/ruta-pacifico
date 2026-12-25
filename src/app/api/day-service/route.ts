import { type NextRequest } from "next/server";
import { generateConfirmationCode } from "@/lib/booking";
import { buildDayServiceBooking, requestLocale } from "@/lib/dayServiceBooking";
import { registerBookingInPanel } from "@/lib/panelRegistry";
import { checkRateLimit, getClientIP } from "@/lib/rateLimit";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabaseAdmin";
import { DAY_SERVICE_API } from "@/i18n/dayServices";

/**
 * Book a full-day service (src/lib/dayServices.ts) from its page: the van
 * and driver for a day in La Fortuna, or the day at Las Catalinas.
 *
 * The request is validated and priced on the server from the config alone
 * (the day, the guide and the optional child seats of
 * src/lib/childSeats.ts, cleaned in buildDayServiceBooking),
 * saved in `rp_bookings` as one unpaid trip, exactly like the card branch of
 * /api/bookings, and registered in the operations panel as pending. The
 * page then sends the customer to /private-shuttle/checkout?pay=<id>, the
 * same pay-by-link screen the owner's links use. No email goes out here:
 * the paid confirmation is sent by the Powertranz callback.
 */
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: DAY_SERVICE_API.en.invalid }, { status: 400 });
  }
  const copy = DAY_SERVICE_API[requestLocale(body)];

  const ip = getClientIP(request);
  if (!checkRateLimit(`day_service:${ip}`, 8, 60).success) {
    return Response.json({ ok: false, error: copy.rateLimited }, { status: 429 });
  }

  const built = buildDayServiceBooking(body);
  if (!built.ok) {
    return Response.json({ ok: false, error: built.error }, { status: 422 });
  }
  if (!isSupabaseAdminConfigured()) {
    console.error("[day-service] SUPABASE_SERVICE_ROLE_KEY is missing; the booking cannot be saved");
    return Response.json({ ok: false, error: copy.unavailable }, { status: 503 });
  }

  // `total` is the day plus its child seats; `trip.price` stays the day alone.
  const { trip, total, customer, locale } = built;
  const confirmationCode = generateConfirmationCode();
  const db = getSupabaseAdmin();
  const { data: row, error } = await db
    .from("rp_bookings")
    .insert({
      confirmation_code: confirmationCode,
      locale,
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone,
      trips: [trip],
      total_amount: total,
      client_total: total,
      currency: "USD",
      status: "pending_payment",
      payment_status: "pending",
      ip_address: ip,
      user_agent: request.headers.get("user-agent") || "",
    })
    .select("id")
    .single();
  if (error || !row) {
    console.error("[day-service] rp_bookings insert failed:", error);
    return Response.json({ ok: false, error: copy.saveFailed }, { status: 500 });
  }

  // Operations panel: the day shows as pending until the card goes through.
  void registerBookingInPanel(
    {
      trips: [trip],
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      total,
      confirmationCode,
      createdAt: new Date().toISOString(),
      locale,
    },
    { status: "pending" },
    db,
  );

  return Response.json({ ok: true, bookingId: row.id as string, confirmationCode, total });
}
