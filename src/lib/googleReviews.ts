/**
 * Turns the reviews the Places API (New) returns for our Business Profile
 * into what the site shows (src/components/GoogleReviews.tsx). Pure: no
 * network and no imports, so the rule is tested in
 * tests/googleReviews.test.mjs.
 *
 * Nothing is chosen by its stars: every review Google returns is shown, in
 * Google's own order, with the words its author wrote. Google's terms ask
 * for the author to be credited and for each review to open on Google Maps,
 * so a review without an author or without text is left out, and one
 * without its own link opens the profile instead.
 */

/** A review as the Places API (New) sends it (only the fields we read). */
export type PlaceReview = {
  /** Resource name: places/{place}/reviews/{review}. */
  name?: string;
  rating?: number;
  /** The review in the language of the request (translated when needed). */
  text?: { text?: string; languageCode?: string };
  /** The review as its author wrote it. */
  originalText?: { text?: string; languageCode?: string };
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  /** RFC 3339 timestamp. */
  publishTime?: string;
  /** Link that opens this review on Google Maps. */
  googleMapsUri?: string;
};

export type GoogleReview = {
  id: string;
  author: string;
  /** The author's Google Maps profile, when Google gives one. */
  authorUrl: string | null;
  photoUrl: string | null;
  /** 1 to 5. */
  rating: number;
  /** As written by the author. */
  text: string;
  /** Language of `text` (BCP 47), when Google gives one. */
  lang: string | null;
  /** Opens the review (or, failing that, the profile) on Google Maps. */
  url: string;
  /** ISO timestamp, or null when Google gives none. */
  publishedAt: string | null;
};

function httpsUrl(value: unknown): string | null {
  return typeof value === "string" && value.startsWith("https://") ? value : null;
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function toGoogleReviews(
  reviews: readonly PlaceReview[] | null | undefined,
  profileUrl: string,
): GoogleReview[] {
  const out: GoogleReview[] = [];
  const seen = new Set<string>();
  for (const [index, review] of (reviews ?? []).entries()) {
    const written = clean(review.originalText?.text) ? review.originalText : review.text;
    const text = clean(written?.text);
    const author = clean(review.authorAttribution?.displayName);
    const rating = review.rating;
    if (!text || !author) continue;
    if (typeof rating !== "number" || rating < 1 || rating > 5) continue;
    const id = clean(review.name) || `review-${index}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const published = Date.parse(review.publishTime ?? "");
    out.push({
      id,
      author,
      authorUrl: httpsUrl(review.authorAttribution?.uri),
      photoUrl: httpsUrl(review.authorAttribution?.photoUri),
      rating: Math.round(rating),
      text,
      lang: clean(written?.languageCode) || null,
      url: httpsUrl(review.googleMapsUri) ?? profileUrl,
      publishedAt: Number.isNaN(published) ? null : new Date(published).toISOString(),
    });
  }
  return out;
}
