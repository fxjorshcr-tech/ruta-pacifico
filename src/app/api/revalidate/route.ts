import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "crypto";
import { LOCALES, localePath, type Locale } from "@/lib/i18n";
import { pingIndexNow } from "@/lib/indexnow";
import { hubAppPath } from "@/lib/destinationHubs";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabaseAdmin";

/**
 * On-demand cache refresh. The marketing pages are regenerated once a day
 * (route pages once a month) to keep Vercel's ISR usage low; after editing
 * prices, FAQs or a blog post, hit this endpoint and the next visit renders
 * from the current database state.
 *
 *   GET /api/revalidate?token=<REVALIDATE_TOKEN>&path=/prices
 *   GET /api/revalidate?token=<REVALIDATE_TOKEN>&path=/private-shuttle/<slug>
 *   GET /api/revalidate?token=<REVALIDATE_TOKEN>&scope=content
 *   GET /api/revalidate?token=<REVALIDATE_TOKEN>&scope=prices
 *
 * `path` is a language-less site path (both languages are purged);
 * `scope=content` purges every page that lists prices or FAQs plus the
 * sitemap, llms.txt, routes.json and fares.json. `scope=prices` is
 * `content` plus every route page: a route page also prints the fares of
 * its related routes, so after a price change any of them can be stale.
 * Purging ~1,400 route pages in both languages re-renders each one on its
 * next visit, and each render is an ISR write, so `prices` is only for a
 * change in the routes table. The database calls it by itself a few minutes
 * after a price changes (cant-wait-travel's migration
 * 20261207_publish_route_changes.sql), so nobody has to remember.
 *
 * Who may call it: the REVALIDATE_TOKEN env var, as `?token=` or as
 * `Authorization: Bearer`, or the key stored in the shared `admin_settings`
 * table ('revalidate_token', readable only with the service-role key) as
 * `Authorization: Bearer`. The second one lets the database task call the
 * endpoint without knowing any Vercel secret.
 *
 * Every public URL that was purged is also submitted to IndexNow in the
 * same call (src/lib/indexnow.ts), so Bing — and through it ChatGPT search
 * and Copilot — re-crawls the changed price the same day. The response
 * reports how many URLs were submitted (`indexNowSubmitted`).
 *
 * Fail-closed: with neither key configured the endpoint refuses to run.
 */
export const dynamic = "force-dynamic";

/** Pages whose content comes from the database. */
const CONTENT_PATHS = ["/", "/prices", "/private-shuttle", "/liberia-airport-shuttle", "/destinations", "/faq", "/blog"];
/** Language-less files that read the routes table. */
const SHARED_FILES = ["/sitemap.xml", "/llms.txt", "/llms-full.txt", "/routes.json", "/fares.json"];
/** Data files for the site's own widgets: nothing for a search engine to re-crawl. */
const DATA_FILES = ["/routes.json", "/fares.json"];

function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The app paths behind a site path: /en/prices and /es/prices for /prices. */
function localized(path: string): string[] {
  const suffix = path === "/" ? "" : path;
  return LOCALES.map((lang) => `/${lang}${suffix}`);
}

/** The public URLs of a site path, for IndexNow: /prices and /es/prices. */
function publicUrls(path: string): string[] {
  return LOCALES.map((lang: Locale) => localePath(lang, path));
}

/** The key the database task uses, kept in admin_settings (server-only). */
async function storedToken(): Promise<string> {
  if (!isSupabaseAdminConfigured()) return "";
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

async function authorize(req: NextRequest): Promise<"ok" | "denied" | "unconfigured"> {
  const expected = process.env.REVALIDATE_TOKEN?.trim() ?? "";
  const queryToken = req.nextUrl.searchParams.get("token") ?? "";
  if (expected && queryToken && tokensMatch(queryToken, expected)) return "ok";

  const header = req.headers.get("authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (bearer.length >= 32) {
    if (expected && tokensMatch(bearer, expected)) return "ok";
    const stored = await storedToken();
    if (stored.length >= 32 && tokensMatch(bearer, stored)) return "ok";
    return "denied";
  }
  return expected ? "denied" : "unconfigured";
}

export async function GET(req: NextRequest) {
  const auth = await authorize(req);
  if (auth === "unconfigured") {
    return NextResponse.json(
      { ok: false, error: "REVALIDATE_TOKEN is not configured" },
      { status: 503 }
    );
  }
  if (auth === "denied") {
    return NextResponse.json({ ok: false, error: "invalid token" }, { status: 401 });
  }

  const scope = req.nextUrl.searchParams.get("scope");
  const path = req.nextUrl.searchParams.get("path");
  const refreshed: string[] = [];
  // Real public URLs (no /en prefix) handed to IndexNow.
  const changed: string[] = [];

  if (scope === "content" || scope === "prices") {
    for (const p of CONTENT_PATHS) {
      refreshed.push(...localized(p));
      changed.push(...publicUrls(p));
    }
    // Every destination hub (app/[lang]/shuttle/[destination]) in one go.
    revalidatePath("/[lang]/shuttle/[destination]", "page");
    refreshed.push("/[lang]/shuttle/[destination]");
    if (scope === "prices") {
      // Every route page in both languages: the dynamic segment purge covers
      // prebuilt and on-demand-cached pages alike.
      revalidatePath("/[lang]/private-shuttle/[slug]", "page");
      refreshed.push("/[lang]/private-shuttle/[slug]");
    }
    refreshed.push(...SHARED_FILES);
    changed.push("/llms.txt", "/llms-full.txt");
  } else if (path && path.startsWith("/")) {
    const sitePath = path.replace(/^\/(en|es)(?=\/|$)/, "") || "/";
    const hubMatch = sitePath.match(/^\/([a-z0-9-]+)-shuttle$/);
    if (hubMatch && sitePath !== "/liberia-airport-shuttle") {
      // A destination hub: its public path is a rewrite, so the app path is
      // what the cache knows it by.
      for (const lang of LOCALES) refreshed.push(hubAppPath(lang, hubMatch[1]));
      changed.push(...publicUrls(sitePath));
    } else if (SHARED_FILES.includes(path)) {
      refreshed.push(path);
      if (!DATA_FILES.includes(path)) changed.push(path);
    } else {
      refreshed.push(...localized(sitePath));
      changed.push(...publicUrls(sitePath));
    }
  } else {
    return NextResponse.json(
      { ok: false, error: "pass ?path=/site-path, ?scope=content or ?scope=prices" },
      { status: 400 }
    );
  }

  for (const p of refreshed) revalidatePath(p);
  const indexNowSubmitted = await pingIndexNow(changed);
  return NextResponse.json({ ok: true, refreshed, indexNowSubmitted });
}
