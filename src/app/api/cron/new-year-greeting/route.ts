import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabaseAdmin";
import { RESERVATIONS_EMAIL } from "@/lib/contact";
import { cancelGreetings, checkGreetings, renderNewYearEmail, scheduleGreetings } from "@/lib/newYearGreeting";
import { greetingStore, resendMailer } from "@/lib/newYearGreetingRun";

/**
 * The Happy New Year 2027 greeting for Ruta Pacifico's customers
 * (src/lib/newYearGreeting.ts). Not in vercel.json: it is called by hand on
 * the evening of December 31, 2026, through the database (pg_net).
 *
 *   ?mode=summary   how many rows of the list are in each state (default)
 *   ?mode=test      one greeting, right now, to our own inbox
 *   ?mode=send      hands the pending greetings to the email provider,
 *                   scheduled for midnight in Costa Rica; call it again
 *                   while `waiting` is above zero
 *   ?mode=check     asks the provider what became of each email
 *   ?mode=cancel    takes back everything that has not gone out yet
 *
 * Who may call it: `Authorization: Bearer` with CRON_SECRET, with
 * REVALIDATE_TOKEN or with the key stored in the shared `admin_settings`
 * table ('revalidate_token', readable only with the service-role key), the
 * one the database task already uses for /api/revalidate. Fail-closed:
 * without a matching key nothing runs.
 *
 * No answer carries a customer's address. After January 1, 2027 `send`
 * writes to nobody; the route and its files can then be removed.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A run stops taking rows after this long (maxDuration is 60 s; the database waits 55 s). */
const BUDGET_MS = 38_000;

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

  const from = process.env.EMAIL_FROM?.trim();
  if (!from) return NextResponse.json({ ok: false, error: "EMAIL_FROM is not set" }, { status: 503 });
  const replyTo = process.env.EMAIL_REPLY_TO?.trim() || RESERVATIONS_EMAIL;

  const params = req.nextUrl.searchParams;
  const mode = params.get("mode") || "summary";
  const store = greetingStore(getSupabaseAdmin(), "ruta");
  const mailer = resendMailer(from, replyTo);
  const opts = { now: Date.now(), deadline: Date.now() + BUDGET_MS };

  try {
    if (mode === "summary") return NextResponse.json({ ok: true, mode, counts: await store.counts() });
    if (mode === "test") {
      // To our own inbox, the one the panel reads.
      const mail = renderNewYearEmail({ firstName: "Jorge", lang: params.get("lang") });
      const answer = await mailer.send({ to: RESERVATIONS_EMAIL, subject: mail.subject, html: mail.html, text: mail.text });
      return NextResponse.json({ ok: answer.ok, mode, lang: mail.lang, id: answer.id ?? null, error: answer.error ?? null, quota: answer.quota });
    }
    if (mode === "send") {
      const result = await scheduleGreetings(store, mailer, { ...opts, allowFreePlan: params.get("free_plan") === "ok" });
      return NextResponse.json({ ok: true, mode, ...result });
    }
    if (mode === "check") {
      return NextResponse.json({ ok: true, mode, ...(await checkGreetings(store, mailer, opts)), counts: await store.counts() });
    }
    if (mode === "cancel") return NextResponse.json({ ok: true, mode, ...(await cancelGreetings(store, mailer, opts)) });
    return NextResponse.json({ ok: false, error: `Unknown mode: ${mode}` }, { status: 400 });
  } catch (err) {
    console.error("[NewYearGreeting]", err);
    return NextResponse.json({ ok: false, mode, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
