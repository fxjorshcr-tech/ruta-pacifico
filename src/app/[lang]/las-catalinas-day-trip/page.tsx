import type { Metadata } from "next";
import DayServicePage, { dayServiceMetadata } from "@/components/DayServicePage";
import { localeFromParams } from "@/lib/i18n";

/**
 * Full-day service: the full day at Las Catalinas from the Guanacaste beaches.
 * Facts in src/lib/dayServices.ts, copy in src/i18n/dayServices.ts, layout
 * and JSON-LD in the shared DayServicePage.
 */
const SERVICE = "las-catalinas-day";

type Params = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return dayServiceMetadata(SERVICE, await localeFromParams(params));
}

export default async function LasCatalinasDayPage({ params }: { params: Params }) {
  return <DayServicePage service={SERVICE} locale={await localeFromParams(params)} />;
}
