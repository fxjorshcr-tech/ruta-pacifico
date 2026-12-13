import { cache } from "react";
import { GOOGLE_BUSINESS_PROFILE_URL, GOOGLE_RATING_FALLBACK } from "@/lib/contact";
import { toGoogleReviews, type GoogleReview, type PlaceReview } from "@/lib/googleReviews";

/**
 * Live star rating, review count and reviews of the Google Business Profile.
 *
 * Read from the Places API (New) so the review badges, the reviews section,
 * the Organization JSON-LD and llms.txt always show what Google itself
 * shows; nobody edits a number by hand when a review comes in. One request
 * every `REVALIDATE` seconds is served from Next's data cache (well inside
 * the free monthly Places quota) and brings the rating and the reviews
 * together. Without `GOOGLE_PLACES_API_KEY`, or when Google is unreachable,
 * the last known figures in `GOOGLE_RATING_FALLBACK` are used so the site
 * never renders an empty badge, and the reviews section is not rendered.
 *
 * The profile is matched by its Google CID (the number in the profile's
 * maps.google.com/?cid=… link, also encoded in the g.page short link), so a
 * text search can never pick up a different business by the same name.
 * Set `GOOGLE_PLACE_ID` to skip the search and fetch place details directly.
 */
export type GoogleRating = {
  /** "5.0", "4.8"… one decimal, as Google displays it. */
  value: string;
  reviewCount: number;
  /** Google Maps link of the profile. */
  url: string;
  /** False when the fallback figures are in use. */
  live: boolean;
};

/** Decimal form of the profile's CID (0x81cf0ed61f66a45d in Maps URLs). */
const GOOGLE_CID = "9353711263884420189";
const PLACES_API = "https://places.googleapis.com/v1";
/** 6 hours: a new review shows on the site the same day. */
const REVALIDATE = 6 * 60 * 60;
const TIMEOUT_MS = 4000;
/** Asked of Google in one call; `reviews` brings up to five. */
const FIELDS = ["id", "rating", "userRatingCount", "googleMapsUri", "reviews"];
/**
 * Tried in order until one returns our profile. We pick travelers up at
 * their door and have no storefront, so the search has to ask for
 * service-area businesses too (`includePureServiceAreaBusinesses`), which
 * Google leaves out by default.
 */
const SEARCH_QUERIES = ["Ruta Pacifico shuttle Liberia Guanacaste", "Ruta Pacifico Costa Rica"];

type PlaceFields = {
  id?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: PlaceReview[];
};

/** What the reviews section shows; only ever built from a live answer. */
export type GoogleProfileReviews = {
  rating: GoogleRating;
  reviews: GoogleReview[];
};

const FALLBACK: GoogleRating = {
  value: GOOGLE_RATING_FALLBACK.value,
  reviewCount: GOOGLE_RATING_FALLBACK.reviewCount,
  url: GOOGLE_BUSINESS_PROFILE_URL,
  live: false,
};

/** Place ID resolved by the CID search, kept for the life of the server. */
let resolvedPlaceId: string | undefined;

/** Google answers https://maps.google.com/?cid=…&g_mp=…; the cid must be ours exactly. */
function matchesProfile(place: PlaceFields): boolean {
  try {
    return new URL(place.googleMapsUri ?? "").searchParams.get("cid") === GOOGLE_CID;
  } catch {
    return false;
  }
}

async function fetchDetails(key: string, placeId: string): Promise<PlaceFields | null> {
  const res = await fetch(`${PLACES_API}/places/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": FIELDS.join(","),
    },
    next: { revalidate: REVALIDATE },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    console.error(`Google Places details failed: ${res.status} ${await res.text()}`);
    return null;
  }
  return (await res.json()) as PlaceFields;
}

async function searchByCid(key: string): Promise<PlaceFields | null> {
  for (const textQuery of SEARCH_QUERIES) {
    const res = await fetch(`${PLACES_API}/places:searchText`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": FIELDS.map((f) => `places.${f}`).join(","),
      },
      body: JSON.stringify({
        textQuery,
        regionCode: "CR",
        includePureServiceAreaBusinesses: true,
        locationBias: {
          circle: { center: { latitude: 10.5933, longitude: -85.5444 }, radius: 50000 },
        },
      }),
      next: { revalidate: REVALIDATE },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      // A refused key or a disabled API fails the same way for every query.
      console.error(`Google Places search failed: ${res.status} ${await res.text()}`);
      return null;
    }
    const data = (await res.json()) as { places?: PlaceFields[] };
    const place = data.places?.find(matchesProfile);
    if (place) return place;
  }
  console.error(`Google Places search did not return the Ruta Pacifico profile (cid=${GOOGLE_CID})`);
  return null;
}

function toRating(place: PlaceFields): GoogleRating | null {
  if (typeof place.rating !== "number" || typeof place.userRatingCount !== "number") return null;
  if (place.userRatingCount < 1) return null;
  return {
    value: place.rating.toFixed(1),
    reviewCount: place.userRatingCount,
    url: place.googleMapsUri ?? GOOGLE_BUSINESS_PROFILE_URL,
    live: true,
  };
}

/** The profile as Google returns it, or null when it cannot be read. */
const getPlace = cache(async (): Promise<PlaceFields | null> => {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return null;
  try {
    const placeId = process.env.GOOGLE_PLACE_ID || resolvedPlaceId;
    let place: PlaceFields | null = null;
    if (placeId) {
      place = await fetchDetails(key, placeId);
      // A wrong GOOGLE_PLACE_ID would otherwise publish another business's stars.
      if (place && !matchesProfile(place)) {
        console.error(`Google place ${placeId} is not the Ruta Pacifico profile (cid=${GOOGLE_CID})`);
        place = null;
      }
    }
    if (!place) {
      place = await searchByCid(key);
      if (place?.id) resolvedPlaceId = place.id;
    }
    return place;
  } catch (err) {
    console.error("Failed to fetch Google rating:", err);
    return null;
  }
});

export const getGoogleRating = cache(async (): Promise<GoogleRating> => {
  const place = await getPlace();
  return (place && toRating(place)) ?? FALLBACK;
});

/**
 * The reviews Google returns for the profile, with its live rating. Null
 * when Google gave no live answer or no review we can show: the section
 * then renders nothing rather than an empty block or old figures.
 */
export const getGoogleReviews = cache(async (): Promise<GoogleProfileReviews | null> => {
  const place = await getPlace();
  const rating = place && toRating(place);
  if (!place || !rating) return null;
  const reviews = toGoogleReviews(place.reviews, rating.url);
  return reviews.length > 0 ? { rating, reviews } : null;
});
