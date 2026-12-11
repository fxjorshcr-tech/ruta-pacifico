import type { MetadataRoute } from "next";
import { getSupabase } from "@/lib/supabase";
import { routeSlug } from "@/lib/slug";
import { LOCALES, localeUrl } from "@/lib/i18n";
import { getRoutes } from "@/lib/routes";
import {
  getDestinations,
  routeSitemapPriority,
  selectIndexableRoutes,
} from "@/lib/destinations";
import { buildDestinationHubs } from "@/lib/destinationHubs";
import { DAY_SERVICE_IDS, DAY_SERVICES } from "@/lib/dayServices";

/** Re-generate daily; /api/revalidate publishes a change sooner. */
export const revalidate = 86400;

/**
 * Last real content change on the static pages. Google and Bing ignore
 * <lastmod> entirely when it is stamped with "now" on every crawl, so this
 * is a fixed date — bump it when the copy on those pages actually changes.
 * Route pages and blog posts use the real `updated_at` from the database
 * (the routes table stamps it on every price or duration edit).
 */
const STATIC_LAST_MODIFIED = new Date("2026-09-17");
const LEGAL_LAST_MODIFIED = new Date("2026-09-22");
const LIR_HUB_LAST_MODIFIED = new Date("2026-10-30");
/** The destination index (/destinations) went live on this date. */
const DESTINATIONS_LAST_MODIFIED = new Date("2026-11-05");
/** The full-day service pages (src/lib/dayServices.ts) went live on this date. */
const DAY_SERVICES_LAST_MODIFIED = new Date("2026-12-11");

type Entry = Omit<MetadataRoute.Sitemap[number], "url" | "alternates">;

/**
 * One path → one entry per language, each listing both as hreflang
 * alternates (Google's preferred way to learn that /es/prices is the
 * Spanish twin of /prices rather than a duplicate).
 */
function localized(path: string, entry: Entry): MetadataRoute.Sitemap {
  const languages = {
    "en-US": localeUrl("en", path),
    es: localeUrl("es", path),
  };
  return LOCALES.map((locale) => ({
    ...entry,
    url: localeUrl(locale, path),
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    ...localized("/", { lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 1 }),
    ...localized("/prices", { lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 }),
    ...localized("/private-shuttle", { lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 }),
    ...localized("/liberia-airport-shuttle", { lastModified: LIR_HUB_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 }),
    ...localized("/destinations", { lastModified: DESTINATIONS_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.85 }),
    ...DAY_SERVICE_IDS.flatMap((id) =>
      localized(DAY_SERVICES[id].path, { lastModified: DAY_SERVICES_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.8 }),
    ),
    ...localized("/faq", { lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 }),
    ...localized("/blog", { lastModified: STATIC_LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 }),
    ...localized("/about-contact", { lastModified: STATIC_LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 }),
    ...localized("/terms-and-conditions", { lastModified: LEGAL_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 }),
    ...localized("/privacy-policy", { lastModified: LEGAL_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 }),
    ...localized("/refund-policy", { lastModified: LEGAL_LAST_MODIFIED, changeFrequency: "yearly", priority: 0.3 }),
  ];

  // Route pages — only the SEO-worthy subset (see src/lib/destinations.ts),
  // most important first. getRoutes() paginates past the 1,000-row cap that
  // used to silently truncate this list.
  const routePages: MetadataRoute.Sitemap = [];
  try {
    const [routes, destinations] = await Promise.all([
      getRoutes(),
      getDestinations(),
    ]);
    // Destination hubs (/tamarindo-shuttle…): one per main destination,
    // right behind the LIR hub in priority. lastmod is the latest route
    // edit the hub shows, the same stamp the route pages use.
    for (const hub of buildDestinationHubs(routes, destinations)) {
      routePages.push(
        ...localized(hub.path, {
          lastModified: hub.updatedAt ? new Date(hub.updatedAt) : LIR_HUB_LAST_MODIFIED,
          changeFrequency: "weekly",
          priority: 0.85,
        }),
      );
    }
    for (const route of selectIndexableRoutes(routes, destinations)) {
      routePages.push(
        ...localized(`/private-shuttle/${routeSlug(route.origen, route.destino)}`, {
          ...(route.updated_at ? { lastModified: new Date(route.updated_at) } : {}),
          changeFrequency: "monthly",
          priority: routeSitemapPriority(route, destinations),
        }),
      );
    }
  } catch {
    // If DB is unreachable, return static pages only
  }

  // Blog posts from Supabase
  const blogPages: MetadataRoute.Sitemap = [];
  try {
    const { data } = await getSupabase()
      .from("blog_posts_ruta_pacifico")
      .select("slug, updated_at")
      .eq("published", true);

    if (data) {
      for (const post of data) {
        blogPages.push(
          ...localized(`/blog/${post.slug}`, {
            lastModified: new Date(post.updated_at),
            changeFrequency: "monthly",
            priority: 0.7,
          }),
        );
      }
    }
  } catch {
    // If DB is unreachable, return static pages only
  }

  return [...staticPages, ...routePages, ...blogPages];
}
