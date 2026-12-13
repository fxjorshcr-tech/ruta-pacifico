import GoogleG from "@/components/GoogleG";
import { GOOGLE_REVIEW_URL } from "@/lib/contact";
import { getGoogleReviews } from "@/lib/googleRating";
import { INTL_LOCALE, type Locale } from "@/lib/i18n";
import { GOOGLE_REVIEWS } from "@/i18n/googleReviews";

type Props = {
  locale: Locale;
  /** "band": a full-width section of the home page. "block": inside a page column. */
  variant?: "band" | "block";
};

const WRAPPERS = {
  band: {
    section: "border-t border-black/5 bg-light-surface py-16 sm:py-24",
    inner: "mx-auto max-w-6xl px-6",
    bleed: "-mx-6 px-6",
  },
  block: {
    section: "mx-auto max-w-5xl px-4 pb-8 sm:px-6 sm:pb-12",
    inner: "",
    bleed: "-mx-4 px-4",
  },
};

const STAR_PATH =
  "M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z";

function Stars({ rating, label, size = "h-4 w-4" }: { rating: number; label: string; size?: string }) {
  return (
    <span className="flex" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          className={`${size} ${n <= rating ? "text-yellow-400" : "text-black/10"}`}
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path d={STAR_PATH} />
        </svg>
      ))}
    </span>
  );
}

/**
 * "What travelers say": the reviews of our Google Business Profile, live.
 *
 * Shows what Google returns and nothing else: the reviews Google lists
 * first, in its order, as their authors wrote them, each one credited and
 * linked to Google Maps (Google's terms for showing its reviews). The site
 * never picks reviews by their stars. Renders nothing when Google gave no
 * live answer, so a page never shows an empty block or old figures.
 */
export default async function GoogleReviews({ locale, variant = "band" }: Props) {
  const data = await getGoogleReviews();
  if (!data) return null;
  const { rating, reviews } = data;
  const c = GOOGLE_REVIEWS[locale];
  const w = WRAPPERS[variant];
  const monthYear = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;

  return (
    <section className={w.section} aria-labelledby="google-reviews-title">
      <div className={w.inner}>
        <div className="text-center">
          <h2 id="google-reviews-title" className="text-3xl font-bold text-foreground sm:text-4xl">
            {c.title}
          </h2>
          <a
            href={rating.url}
            {...external}
            className="mt-5 inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm shadow-sm transition hover:border-sunset-orange/60 hover:shadow-md"
          >
            <GoogleG className="h-5 w-5 shrink-0" />
            <Stars rating={Math.round(Number(rating.value))} label={c.stars(Math.round(Number(rating.value)))} />
            <span className="font-semibold text-foreground">{c.rating(rating.value, rating.reviewCount)}</span>
          </a>
        </div>

        {/* A swipeable row on phones, a grid from tablets up. */}
        <ul
          className={`${w.bleed} mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3`}
        >
          {reviews.map((review) => {
            const author = (
              <>
                {review.photoUrl ? (
                  // Google's avatar host is not one of next.config's image
                  // hosts, and a 40 px avatar gains nothing from the optimizer.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={review.photoUrl}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-full bg-black/5 object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sunset-orange/10 text-sm font-semibold text-sunset-orange"
                  >
                    {review.author.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 truncate font-semibold text-foreground">{review.author}</span>
              </>
            );
            return (
              <li
                key={review.id}
                className="flex w-[85%] shrink-0 snap-center flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm sm:w-auto"
              >
                <div className="flex items-center gap-3">
                  {review.authorUrl ? (
                    <a
                      href={review.authorUrl}
                      {...external}
                      aria-label={c.authorLabel(review.author)}
                      className="flex min-w-0 flex-1 items-center gap-3 hover:underline"
                    >
                      {author}
                    </a>
                  ) : (
                    <span className="flex min-w-0 flex-1 items-center gap-3">{author}</span>
                  )}
                  <GoogleG className="h-5 w-5 shrink-0" />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Stars rating={review.rating} label={c.stars(review.rating)} />
                  {review.publishedAt && (
                    <time dateTime={review.publishedAt} className="text-xs text-foreground/50">
                      {monthYear.format(new Date(review.publishedAt))}
                    </time>
                  )}
                </div>
                <blockquote
                  lang={review.lang ?? undefined}
                  className="mt-3 line-clamp-6 whitespace-pre-line text-sm leading-relaxed text-foreground/75"
                >
                  {review.text}
                </blockquote>
                <a
                  href={review.url}
                  {...external}
                  aria-label={c.readReview(review.author)}
                  className="mt-auto pt-4 text-sm font-semibold text-sunset-orange hover:text-sunset-red"
                >
                  {c.readOnGoogle} →
                </a>
              </li>
            );
          })}
          <li className="flex w-[85%] shrink-0 snap-center flex-col items-start justify-center rounded-2xl border border-dashed border-sunset-orange/40 bg-sunset-orange/5 p-6 sm:w-auto">
            <h3 className="text-lg font-bold text-foreground">{c.cta.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-foreground/70">{c.cta.body}</p>
            <a
              href={GOOGLE_REVIEW_URL}
              {...external}
              className="mt-5 inline-flex h-11 items-center rounded-full bg-sunset-orange px-5 text-sm font-bold text-white transition hover:bg-sunset-red"
            >
              {c.cta.button}
            </a>
          </li>
        </ul>

        <div className="mt-8 text-center sm:mt-10">
          <a
            href={rating.url}
            {...external}
            className="inline-flex h-11 items-center rounded-full border border-black/15 bg-white px-6 text-sm font-semibold text-foreground transition hover:border-sunset-orange/60"
          >
            {c.readAll(rating.reviewCount)}
          </a>
          <p className="mt-4 text-xs text-foreground/50">
            <span translate="no">Google Maps</span> · {c.source}
          </p>
        </div>
      </div>
    </section>
  );
}
