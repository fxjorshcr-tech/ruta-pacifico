import type { Metadata } from "next";
import DayServicePage, { dayServiceMetadata } from "@/components/DayServicePage";
import { localeFromParams } from "@/lib/i18n";

/**
 * Full-day service: the van and its driver for a day in La Fortuna.
 * Facts in src/lib/dayServices.ts, copy in src/i18n/dayServices.ts, layout
 * and JSON-LD in the shared DayServicePage.
 */
const SERVICE = "la-fortuna-driver";

type Params = Promise<{ lang: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return dayServiceMetadata(SERVICE, await localeFromParams(params));
}

export default async function LaFortunaDriverPage({ params }: { params: Params }) {
  return <DayServicePage service={SERVICE} locale={await localeFromParams(params)} />;
}
