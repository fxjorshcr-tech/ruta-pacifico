import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabaseAdmin";
import { sendDueHowItWorks } from "@/lib/howItWorksRun";

/**
 * "Your trip, step by step" for the web bookings that are paid and have not
 * had it yet (src/lib/howItWorksRun.ts). The email follows the payment,
 * never the "payment pending" email (owner's rule, 01-01-2027), and a Compra
 * Click payment is registered by hand in the panel, with no site code
 * running: so this route looks for paid bookings every 20 minutes. Not in
 * vercel.json: it is called by a scheduled task of the database (pg_cron +
 * pg_net).
 *
 *   ?dry=1   says which bookings would be written to; sends nothing and
 *            marks nothing
 *
 * Who may call it: `Authorization: Bearer` with CRON_SECRET, with
 * REVALIDATE_TOKEN or with the key stored in the shared `admin_settings`
 * table ('revalidate_token', readable only with the service-role key), the
 * one the database task already uses for /api/revalidate: the same keys
 * /api/cron/new-year-greeting takes. Fail-closed: without a matching key
 * nothing runs.
 *
 * The answer carries counts and booking codes, no other customer data.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A run stops taking bookings after this long (maxDuration is 60 s). */
const BUDGET_MS = 40_000;

function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The key the database task uses, kept in admin_settings (server-only). */
async function storedToken(): Promise<string> {
  try {
    const { data } = await getSupabaseAdmin()
      .from("admin_settings")
      .select("value")
      .eq("key", "revalidate_token")
      .maybeSingle();
    return typeof data?.value === "string" ? data.value : "";
  } catch {
    return "";
  }
}

async function authorized(req: NextRequest): Promise<boolean> {
  const header = req.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (bearer.length < 32) return false;
  for (const expected of [process.env.CRON_SECRET?.trim() ?? "", process.env.REVALIDATE_TOKEN?.trim() ?? ""]) {
    if (expected && tokensMatch(bearer, expected)) return true;
  }
  const stored = await storedToken();
  return stored.length >= 32 && tokensMatch(bearer, stored);
}

export async function GET(req: NextRequest) {
  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json({ ok: false, error: "Supabase service role is not configured" }, { status: 503 });
  }
  if (!(await authorized(req))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const dry = req.nextUrl.searchParams.get("dry") === "1";
  try {
    const result = await sendDueHowItWorks(getSupabaseAdmin(), { dry, deadline: Date.now() + BUDGET_MS });
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error("[HowItWorks] run failed:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "run failed" },
      { status: 500 },
    );
  }
}
