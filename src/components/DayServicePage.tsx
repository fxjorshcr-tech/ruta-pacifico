import Image from "next/image";
import type { Metadata } from "next";
import Link from "@/components/LocaleLink";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import DayServiceForm from "@/components/DayServiceForm";
import { BASE_URL, IN_LANGUAGE, OG_LOCALE, localeAlternates, localeUrl, type Locale } from "@/lib/i18n";
import {
  DAY_SERVICES,
  DAY_SERVICE_PHOTOS,
  LA_FORTUNA_DRIVER,
  dayServicePrice,
  type DayServiceId,
} from "@/lib/dayServices";
import {
  LA_FORTUNA_PAGE,
  LAS_CATALINAS_PAGE,
  dayServiceWhatsAppText,
  type DayServicePageCopy,
} from "@/i18n/dayServices";
import { LEGAL_PATHS } from "@/i18n/legal";
import { whatsappUrl } from "@/lib/contact";

/**
 * The page of a full-day service (src/lib/dayServices.ts), shared by
 * /private-driver-la-fortuna and /las-catalinas-day-trip. Written for answer
 * engines: the question and its answer first (price, who it is for, hours,
 * what is and is not included), then how the day goes, a sample day (La
 * Fortuna), a facts table, the booking form and the FAQs, all
 * server-rendered and mirrored in JSON-LD.
 * Every figure comes from the config through src/i18n/dayServices.ts.
 */

function pageCopy(service: DayServiceId, locale: Locale): DayServicePageCopy {
  return (service === "la-fortuna-driver" ? LA_FORTUNA_PAGE : LAS_CATALINAS_PAGE)[locale];
}

/** The other day service, linked from the bottom of the page. */
function otherService(service: DayServiceId): DayServiceId {
  return service === "la-fortuna-driver" ? "las-catalinas-day" : "la-fortuna-driver";
}

export function dayServiceMetadata(service: DayServiceId, locale: Locale): Metadata {
  const t = pageCopy(service, locale);
  const path = DAY_SERVICES[service].path;
  const pageUrl = localeUrl(locale, path);
  const photo = DAY_SERVICE_PHOTOS[service];
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: localeAlternates(path, locale),
    keywords: t.keywords,
    openGraph: {
      type: "website",
      locale: OG_LOCALE[locale],
      url: pageUrl,
      title: `${t.metaTitle} | Ruta Pacifico`,
      description: t.metaDescription,
      siteName: "Ruta Pacifico",
      images: [{ url: photo, alt: t.hero.imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${t.metaTitle} | Ruta Pacifico`,
      description: t.metaDescription,
      images: [photo],
    },
  };
}

function DayServiceJsonLd({ service, locale }: { service: DayServiceId; locale: Locale }) {
  const t = pageCopy(service, locale);
  const pageUrl = localeUrl(locale, DAY_SERVICES[service].path);
  const offer = (name: string, price: number) => ({
    "@type": "Offer",
    name,
    price,
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    url: `${pageUrl}#book`,
  });
  const offers = [offer(t.jsonLd.offer, dayServicePrice(service))];
  if (service === LA_FORTUNA_DRIVER.id && t.jsonLd.offerGuide) {
    offers.push(offer(t.jsonLd.offerGuide, dayServicePrice(service, true)));
  }

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: t.metaTitle,
        description: t.metaDescription,
        isPartOf: { "@id": `${BASE_URL}/#website` },
        about: { "@id": `${pageUrl}#service` },
        inLanguage: IN_LANGUAGE[locale],
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
        primaryImageOfPage: DAY_SERVICE_PHOTOS[service],
      },
      {
        "@type": "Service",
        "@id": `${pageUrl}#service`,
        name: t.jsonLd.serviceName,
        serviceType: t.jsonLd.serviceType,
        description: t.answer.body,
        url: pageUrl,
        image: DAY_SERVICE_PHOTOS[service],
        provider: { "@id": `${BASE_URL}/#organization` },
        areaServed: { "@type": "Place", name: t.jsonLd.area },
        offers,
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        mainEntity: t.faq.items.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t.jsonLd.breadcrumbHome, item: localeUrl(locale, "/") },
          { "@type": "ListItem", position: 2, name: t.jsonLd.breadcrumb, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      // "<" escaped so no string in the copy can close the script element.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }}
    />
  );
}

function Check() {
  return (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-sunset-orange" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
    </svg>
  );
}

function Cross() {
  return (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-foreground/40" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
    </svg>
  );
}

export default function DayServicePage({ service, locale }: { service: DayServiceId; locale: Locale }) {
  const t = pageCopy(service, locale);
  const other = DAY_SERVICES[otherService(service)];

  return (
    <main className="bg-light-surface min-h-screen">
      <DayServiceJsonLd service={service} locale={locale} />
      <SiteNav transparent />

      {/* ─── HERO ─── */}
      <section className="relative flex min-h-[46vh] items-center overflow-hidden">
        <Image src={DAY_SERVICE_PHOTOS[service]} alt={t.hero.imageAlt} fill className="object-cover" sizes="100vw" preload />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/50 to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-light-surface via-transparent to-transparent" />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-6 pt-24 pb-16 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
            {t.hero.eyebrow}
          </div>
          <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            {t.hero.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base font-semibold text-white/90 sm:text-lg">{t.hero.subtitle}</p>
        </div>
      </section>

      {/* ─── The answer, first: price, who it is for, hours, what is and is not included ─── */}
      <section className="relative z-20 mx-auto -mt-10 max-w-5xl px-6">
        <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-xl sm:p-8">
          <h2 className="text-xl font-bold text-foreground sm:text-2xl">{t.answer.heading}</h2>
          <p className="mt-4 text-base leading-relaxed text-foreground/80">{t.answer.body}</p>
          <div className="mt-8 grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50">{t.included.heading}</h3>
              <ul className="mt-4 space-y-3 text-sm text-foreground/70">
                {t.included.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-foreground/50">{t.notIncluded.heading}</h3>
              <ul className="mt-4 space-y-3 text-sm text-foreground/70">
                {t.notIncluded.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Cross />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <a
            href="#book"
            className="mt-8 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-sunset-red via-sunset-orange to-sunset-gold px-8 py-4 text-sm font-bold text-white shadow-lg shadow-sunset-orange/25 transition hover:shadow-xl hover:shadow-sunset-orange/40"
          >
            {t.bookCta}
          </a>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-12 px-6 py-16">
        {/* ─── How the day goes ─── */}
        <section aria-labelledby="day-how">
          <h2 id="day-how" className="text-2xl font-bold text-foreground sm:text-3xl">
            {t.how.heading}
          </h2>
          <ol className="mt-6 space-y-4">
            {t.how.steps.map((step, idx) => (
              <li key={step} className="flex gap-4 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunset-orange/10 text-sm font-bold text-sunset-orange">
                  {idx + 1}
                </span>
                <span className="text-sm leading-relaxed text-foreground/80">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* ─── A sample day (La Fortuna): an example, never a fixed programme ─── */}
        {t.sample && (
          <section aria-labelledby="day-sample">
            <h2 id="day-sample" className="text-2xl font-bold text-foreground sm:text-3xl">
              {t.sample.heading}
            </h2>
            <ol className="mt-6 divide-y divide-black/5 rounded-3xl border border-black/5 bg-white shadow-sm">
              {t.sample.steps.map((step) => (
                <li key={step.when} className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:gap-6 sm:px-8">
                  <span className="shrink-0 text-sm font-bold text-sunset-orange sm:w-36">{step.when}</span>
                  <span className="text-sm leading-relaxed text-foreground/80">{step.what}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm leading-relaxed text-foreground/70">{t.sample.note}</p>
          </section>
        )}

        {/* ─── Facts table ─── */}
        <section aria-labelledby="day-facts">
          <h2 id="day-facts" className="text-2xl font-bold text-foreground sm:text-3xl">
            {t.facts.heading}
          </h2>
          <div className="mt-6 overflow-x-auto rounded-3xl border border-black/5 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">{t.facts.caption}</caption>
              <thead className="bg-light-surface text-xs uppercase tracking-wider text-foreground/50">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    {t.facts.detail}
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    {t.facts.value}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {t.facts.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-3 align-top font-medium text-foreground">
                      {row.label}
                    </th>
                    <td className="px-5 py-3 text-foreground/70">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ─── Booking form ─── */}
        <section id="book" aria-labelledby="day-book" className="scroll-mt-24">
          <h2 id="day-book" className="text-2xl font-bold text-foreground sm:text-3xl">
            {t.book.heading}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/70">{t.book.intro}</p>
          <div className="mt-6">
            <DayServiceForm service={service} />
          </div>
          {/* What is quoted by conversation; the message names this page. */}
          <p className="mt-4 text-sm text-foreground/70">
            {t.whatsapp.line}{" "}
            <a
              href={whatsappUrl(dayServiceWhatsAppText(service, locale))}
              className="font-semibold text-sunset-orange hover:text-sunset-red"
            >
              {t.whatsapp.cta}
            </a>
          </p>
        </section>

        {/* ─── FAQ (plain HTML, mirrors the FAQPage JSON-LD) ─── */}
        <section aria-labelledby="day-faq">
          <h2 id="day-faq" className="text-2xl font-bold text-foreground sm:text-3xl">
            {t.faq.heading}
          </h2>
          <dl className="mt-6 divide-y divide-black/5 rounded-3xl border border-black/5 bg-white shadow-sm">
            {t.faq.items.map((f) => (
              <div key={f.q} className="px-6 py-5 sm:px-8">
                <dt className="font-bold text-foreground">{f.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-foreground/70">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ─── The other day service and the transfers ─── */}
        <section aria-labelledby="day-more" className="rounded-3xl bg-foreground p-8 text-white sm:p-10">
          <h2 id="day-more" className="text-2xl font-bold">
            {t.more.heading}
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-sm leading-relaxed text-white/70">{t.more.other}</p>
              <Link href={other.path} className="mt-3 inline-block text-sm font-bold text-sunset-gold hover:text-white">
                {t.more.otherCta} →
              </Link>
            </div>
            <div>
              <p className="text-sm leading-relaxed text-white/70">{t.more.shuttles}</p>
              <Link href="/private-shuttle" className="mt-3 inline-block text-sm font-bold text-sunset-gold hover:text-white">
                {t.more.shuttlesCta} →
              </Link>
            </div>
          </div>
          <Link href={LEGAL_PATHS.refund} className="mt-8 inline-block text-xs text-white/50 underline hover:text-white">
            {t.more.refund}
          </Link>
        </section>
      </div>

      {/* ─── FOOTER ─── */}
      <SiteFooter locale={locale} />
    </main>
  );
}
