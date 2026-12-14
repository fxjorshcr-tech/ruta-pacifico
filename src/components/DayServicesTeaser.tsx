import Link from "@/components/LocaleLink";
import type { Locale } from "@/lib/i18n";
import { DAY_SERVICES, DAY_SERVICE_IDS, type DayServiceId } from "@/lib/dayServices";
import { DAY_SERVICES_TEASER } from "@/i18n/dayServices";

/**
 * "Need the van for the whole day?": the full-day services
 * (src/lib/dayServices.ts) as linked cards. On the home page, the price list
 * and the FAQ page it shows both; a transfer route passes the ones sold at
 * its ends (dayServicesForRoute) and the block renders nothing when there
 * are none. Prices, hours and times come from the config through
 * src/i18n/dayServices.ts.
 */
export default function DayServicesTeaser({
  locale,
  services = DAY_SERVICE_IDS,
  centered = false,
  className = "",
}: {
  locale: Locale;
  services?: readonly DayServiceId[];
  /** Heading and intro centred, like the sections of the home page. */
  centered?: boolean;
  className?: string;
}) {
  if (services.length === 0) return null;
  const t = DAY_SERVICES_TEASER[locale];

  return (
    <section aria-labelledby="day-services-teaser" className={className}>
      <div className={centered ? "text-center" : ""}>
        <h2 id="day-services-teaser" className="text-2xl font-bold text-foreground sm:text-3xl">
          {t.heading}
        </h2>
        <p className={`mt-3 max-w-2xl text-sm leading-relaxed text-foreground/70 ${centered ? "mx-auto" : ""}`}>
          {t.intro}
        </p>
      </div>
      <div className={`mt-6 grid gap-5 ${services.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {services.map((id) => {
          const card = t.cards[id];
          return (
            <Link
              key={id}
              href={DAY_SERVICES[id].path}
              className="group flex flex-col rounded-2xl border border-black/5 bg-white p-6 shadow-sm transition hover:border-sunset-orange/30 hover:shadow-md"
            >
              <h3 className="text-lg font-bold text-foreground">{card.title}</h3>
              <p className="mt-2 text-sm font-semibold text-sunset-orange">{card.price}</p>
              <p className="mt-2 text-sm leading-relaxed text-foreground/70">{card.body}</p>
              <span className="mt-4 text-sm font-bold text-sunset-orange transition group-hover:text-sunset-red">
                {card.cta} →
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
