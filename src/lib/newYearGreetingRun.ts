// src/lib/newYearGreetingRun.ts
// The database and the email provider behind the New Year greeting
// (src/lib/newYearGreeting.ts): this company's rows of `greeting_sends`,
// read with the service-role key, and Resend's REST API. The API is called
// directly, and not through a client library, because the run needs the
// response headers: they say how much of the plan's quota is used.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  NEW_YEAR_CAMPAIGN,
  type GreetingMailer,
  type GreetingRow,
  type GreetingStore,
  type MailAnswer,
} from "@/lib/newYearGreeting";

const TABLE = "greeting_sends";
const COLUMNS = "id, email, first_name, lang, attempts, resend_id, status";
const RESEND_EMAILS = "https://api.resend.com/emails";

export function greetingStore(db: SupabaseClient, company: "cwt" | "ruta"): GreetingStore {
  const fail = (what: string, message: string): never => {
    throw new Error(`greeting_sends ${what}: ${message}`);
  };
  return {
    async list(statuses, limit) {
      const { data, error } = await db
        .from(TABLE)
        .select(COLUMNS)
        .eq("campaign", NEW_YEAR_CAMPAIGN)
        .eq("company", company)
        .in("status", statuses)
        .order("updated_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(limit);
      if (error) fail("list", error.message);
      return (data ?? []) as GreetingRow[];
    },
    async claim(id) {
      const { data, error } = await db
        .from(TABLE)
        .update({ status: "sending", updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("campaign", NEW_YEAR_CAMPAIGN)
        .eq("company", company)
        .eq("status", "pending")
        .select("id");
      if (error) fail("claim", error.message);
      return (data ?? []).length === 1;
    },
    async update(id, patch) {
      const { error } = await db
        .from(TABLE)
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("campaign", NEW_YEAR_CAMPAIGN)
        .eq("company", company);
      if (error) fail("update", error.message);
    },
    async counts() {
      const { data, error } = await db
        .from(TABLE)
        .select("status")
        .eq("campaign", NEW_YEAR_CAMPAIGN)
        .eq("company", company)
        .limit(5000);
      if (error) fail("counts", error.message);
      const counts: Record<string, number> = {};
      for (const row of (data ?? []) as Array<{ status: string }>) counts[row.status] = (counts[row.status] ?? 0) + 1;
      return counts;
    },
  };
}

const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

async function resend(method: "GET" | "POST", path: string, payload?: unknown): Promise<MailAnswer> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, status: 0, error: "RESEND_API_KEY is not set", errorName: "not_configured", quota: { daily: null, monthly: null } };
  }
  try {
    const res = await fetch(`${RESEND_EMAILS}${path}`, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
    const quota = { daily: res.headers.get("x-resend-daily-quota"), monthly: res.headers.get("x-resend-monthly-quota") };
    const raw = await res.text();
    let body: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object") body = parsed as Record<string, unknown>;
    } catch {
      // Not JSON: the status and the raw text are all there is.
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Resend ${res.status}: ${raw.slice(0, 300)}`, errorName: text(body.name), quota };
    }
    return {
      ok: true,
      status: res.status,
      id: text(body.id),
      lastEvent: text(body.last_event) ?? null,
      scheduledAt: text(body.scheduled_at) ?? null,
      quota,
    };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err), quota: { daily: null, monthly: null } };
  }
}

/** Resend, sending as `from` with the customers' replies going to `replyTo`. */
export function resendMailer(from: string, replyTo: string): GreetingMailer {
  return {
    send: (mail) =>
      resend("POST", "", {
        from,
        to: [mail.to],
        reply_to: replyTo,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        ...(mail.scheduledAt ? { scheduled_at: mail.scheduledAt } : {}),
      }),
    retrieve: (id) => resend("GET", `/${encodeURIComponent(id)}`),
    cancel: (id) => resend("POST", `/${encodeURIComponent(id)}/cancel`),
  };
}
