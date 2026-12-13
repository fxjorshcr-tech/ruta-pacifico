// What the site shows from the reviews Google returns for our profile
// (src/lib/googleReviews.ts). The rule that matters: every review Google
// sends is shown, in Google's order, as its author wrote it; none is picked
// or dropped by its stars. Run with `npm test`.

import assert from "node:assert/strict";
import { test } from "node:test";

import { toGoogleReviews } from "../src/lib/googleReviews.ts";

const PROFILE = "https://maps.google.com/?cid=9353711263884420189";

/** A review in the shape the Places API (New) documents. */
function review(over = {}) {
  return {
    name: "places/abc/reviews/r1",
    rating: 5,
    text: { text: "Great ride from LIR to Tamarindo.", languageCode: "en" },
    originalText: { text: "Great ride from LIR to Tamarindo.", languageCode: "en" },
    authorAttribution: {
      displayName: "Sam Traveler",
      uri: "https://www.google.com/maps/contrib/123/reviews",
      photoUri: "https://lh3.googleusercontent.com/a/photo=s128",
    },
    publishTime: "2026-12-01T15:04:05Z",
    googleMapsUri: "https://www.google.com/maps/reviews/data=xyz",
    ...over,
  };
}

test("a review keeps its author, their profile, its link and its date", () => {
  const [r] = toGoogleReviews([review()], PROFILE);
  assert.equal(r.author, "Sam Traveler");
  assert.equal(r.authorUrl, "https://www.google.com/maps/contrib/123/reviews");
  assert.equal(r.photoUrl, "https://lh3.googleusercontent.com/a/photo=s128");
  assert.equal(r.url, "https://www.google.com/maps/reviews/data=xyz");
  assert.equal(r.rating, 5);
  assert.equal(r.lang, "en");
  assert.equal(r.publishedAt, "2026-12-01T15:04:05.000Z");
});

test("the text shown is what the author wrote, not Google's translation", () => {
  const [r] = toGoogleReviews(
    [
      review({
        text: { text: "Excellent service, very punctual.", languageCode: "en" },
        originalText: { text: "Excelente servicio, muy puntuales.", languageCode: "es" },
      }),
    ],
    PROFILE,
  );
  assert.equal(r.text, "Excelente servicio, muy puntuales.");
  assert.equal(r.lang, "es");
});

test("without the original text, Google's text is used", () => {
  const [r] = toGoogleReviews([review({ originalText: undefined })], PROFILE);
  assert.equal(r.text, "Great ride from LIR to Tamarindo.");
});

test("reviews are never picked by their stars and keep Google's order", () => {
  const out = toGoogleReviews(
    [
      review({ name: "places/abc/reviews/a", rating: 2 }),
      review({ name: "places/abc/reviews/b", rating: 5 }),
      review({ name: "places/abc/reviews/c", rating: 4 }),
    ],
    PROFILE,
  );
  assert.deepEqual(out.map((r) => r.rating), [2, 5, 4]);
});

test("a rating-only review (no text) or one without an author is left out", () => {
  const out = toGoogleReviews(
    [
      review({ name: "places/abc/reviews/a", text: undefined, originalText: undefined }),
      review({ name: "places/abc/reviews/b", originalText: { text: "   " }, text: { text: "" } }),
      review({ name: "places/abc/reviews/c", authorAttribution: { displayName: " " } }),
      review({ name: "places/abc/reviews/d" }),
    ],
    PROFILE,
  );
  assert.deepEqual(out.map((r) => r.id), ["places/abc/reviews/d"]);
});

test("a review without its own link opens the profile", () => {
  const [r] = toGoogleReviews([review({ googleMapsUri: undefined })], PROFILE);
  assert.equal(r.url, PROFILE);
});

test("only https links and photos are kept", () => {
  const [r] = toGoogleReviews(
    [
      review({
        googleMapsUri: "javascript:alert(1)",
        authorAttribution: { displayName: "Sam Traveler", uri: "http://example.com", photoUri: "data:image/png;base64,AA" },
      }),
    ],
    PROFILE,
  );
  assert.equal(r.url, PROFILE);
  assert.equal(r.authorUrl, null);
  assert.equal(r.photoUrl, null);
});

test("a repeated review is shown once and a broken date is dropped", () => {
  const out = toGoogleReviews([review({ publishTime: "soon" }), review()], PROFILE);
  assert.equal(out.length, 1);
  assert.equal(out[0].publishedAt, null);
});

test("no reviews, no list", () => {
  assert.deepEqual(toGoogleReviews(undefined, PROFILE), []);
  assert.deepEqual(toGoogleReviews([], PROFILE), []);
});
