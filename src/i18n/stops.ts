/**
 * Copy for the paid stop on a private transfer (the lunch stop) and the
 * quick stop that comes with every transfer. Every figure comes from
 * src/lib/lunchStop.ts; this file only words
 * it, in both languages, for the booking form, the cart, the checkout, the
 * emails, the FAQ and llms.txt.
 *
 * The receipt of a booking is built here too (receiptLines), and it carries
 * the other paid extra as well: the child seats, whose own copy lives in
 * src/i18n/childSeats.ts.
 */

import { defineCopy, type Locale } from "@/lib/i18n";
import type { TripItem, TripStop } from "@/lib/booking";
import {
  COURTESY_STOP_MINUTES,
  LIR_FAR_BEACHES,
  LIR_SHORT_BEACHES,
  LUNCH_STOP,
  countTransfers,
  hasLunchStop,
  isLunchStopFree,
  isLunchStopOffered,
  stopsBreakdown,
} from "@/lib/lunchStop";

const LUNCH = `US$${LUNCH_STOP.price}`;
const FREE_FROM = LUNCH_STOP.freeFrom;
/** What three lunch stops are worth: the example the FAQ gives. */
const SAVING = `US$${LUNCH_STOP.price * LUNCH_STOP.freeFrom}`;
const QUICK = COURTESY_STOP_MINUTES;

export const STOPS = defineCopy({
  en: {
    /** Heading of the block in the booking form. */
    title: "Stops on the way",
    optional: "(optional)",
    free: "Free",
    quickStop: `A quick ${QUICK}-minute stop (supermarket, ATM or restroom) is always part of the trip at no charge.`,
    lunch: {
      name: "Lunch stop",
      length: "about 1.5 hours",
      detail: "About 1.5 hours at a local restaurant on the way. Your meal is paid at the restaurant.",
      /** Under the option while the booking has fewer than 3 transfers. */
      rule: `Book ${FREE_FROM} or more transfers together and this stop is free on each one.`,
      freeNote: `Free with ${FREE_FROM} or more transfers in your booking.`,
      freeReason: `free with ${FREE_FROM} or more transfers`,
      /** Under a lunch stop that rode free: emails, confirmation, receipt. */
      freeLine: `Free of charge: your booking has ${FREE_FROM} or more transfers.`,
    },
    /** The booking has 1 or 2 transfers and some of them can carry a lunch stop. */
    nudge: `Book ${FREE_FROM} or more transfers together and the lunch stop ($${LUNCH_STOP.price} per transfer) is free on each one.`,
    /** Added to the nudge with 2 transfers in the booking. */
    oneAway: "You are one transfer away.",
    /** Same, in the booking form, where the transfer is not in the booking yet. */
    oneAwayWithThis: "With this one, you are one transfer away.",
    /** The booking already has enough transfers. */
    unlocked: `Your booking has ${FREE_FROM} or more transfers, so the lunch stop is free on each of them. Add it wherever you want it.`,
    /** The rule in one sentence, as published on the prices page and at checkout. */
    ruleSentence: `Book ${FREE_FROM} or more private transfers in one booking and the lunch stop (${LUNCH} per transfer) is free on each of them.`,
    /** Short line for the checkout's "good to know" list. */
    checkoutLine: `Lunch stop free with ${FREE_FROM}+ transfers`,
    /** Label of the row in the booking emails. */
    emailLabel: "Stops",
    /** The lines of the receipt when a booking carries stops or child seats. */
    totals: {
      routes: (n: number) => (n === 1 ? "Transfer" : `Transfers (${n})`),
      days: (n: number) => (n === 1 ? "Full day" : `Full days (${n})`),
      lunch: (n: number) => (n === 1 ? "Lunch stop" : `Lunch stop × ${n}`),
      discount: `Free lunch stop (${FREE_FROM}+ transfers)`,
      seats: (n: number) => (n === 1 ? "Child seat" : `Child seats × ${n}`),
    },
    /** One line per leg in the "step by step" email. */
    legLunch: "Lunch stop on the way: about 1.5 hours at a local restaurant. Your meal is paid at the restaurant.",
    /** In the "what's included" list of that email when the booking has a stop. */
    includedStops: `The stops you added to your booking go on your driver's service sheet, so they are planned into the day; the quick ${QUICK}-minute stop is still part of every transfer.`,
    prices: {
      title: "Stops on the way",
      rows: [
        {
          name: `Quick stop, about ${QUICK} minutes`,
          detail: "Supermarket, ATM or restroom. Part of every private transfer.",
          price: "Included",
        },
        {
          name: "Lunch stop, about 1.5 hours",
          detail: `At a local restaurant on the way; your meal is paid at the restaurant. Free on every transfer when the booking has ${FREE_FROM} or more private transfers. Not offered on the short drives between Liberia Airport and the nearby Guanacaste beaches.`,
          price: `${LUNCH} per transfer`,
        },
      ],
    },
    packageFaq: {
      question: "Is there a package price if I book several transfers?",
      answer: `Our prices are fixed per vehicle, so each transfer costs the same whether you book one or five. What you get for booking the whole trip with us is the lunch stop: it normally costs ${LUNCH} per transfer, and with ${FREE_FROM} or more private transfers in the same booking it is free on every one of them. On a three-transfer itinerary that is up to ${SAVING} in stops at no charge. It is applied automatically at checkout; the meal itself is paid at the restaurant. The lunch stop is offered on the longer drives: the short transfers between Liberia Airport and the nearby Guanacaste beaches do not have it, but they still count toward the ${FREE_FROM}.`,
    },
    stopsFaq: {
      question: "Can we stop on the way, and what do the stops cost?",
      answer: `Yes. A quick stop of about ${QUICK} minutes at a supermarket, an ATM or a restroom is part of every private transfer at no charge. A longer lunch stop can be added when you book: about 1.5 hours at a local restaurant on the way, for ${LUNCH} per transfer, or nothing when the booking has ${FREE_FROM} or more private transfers; the meal is paid at the restaurant.`,
    },
  },
  es: {
    title: "Paradas en el camino",
    optional: "(opcional)",
    free: "Gratis",
    quickStop: `Una parada rápida de ${QUICK} minutos (supermercado, cajero o baño) siempre es parte del viaje, sin costo.`,
    lunch: {
      name: "Parada para almorzar",
      length: "hora y media aprox.",
      detail: "Cerca de hora y media en un restaurante local sobre la ruta. La comida la pagas en el restaurante.",
      rule: `Reserva ${FREE_FROM} traslados o más juntos y esta parada sale gratis en cada uno.`,
      freeNote: `Gratis por tener ${FREE_FROM} traslados o más en tu reserva.`,
      freeReason: `gratis por reservar ${FREE_FROM} traslados o más`,
      freeLine: `Sin costo: tu reserva tiene ${FREE_FROM} traslados o más.`,
    },
    nudge: `Reserva ${FREE_FROM} traslados o más juntos y la parada para almorzar ($${LUNCH_STOP.price} por traslado) sale gratis en cada uno.`,
    oneAway: "Te falta un traslado.",
    oneAwayWithThis: "Con este, te falta un traslado.",
    unlocked: `Tu reserva tiene ${FREE_FROM} traslados o más, así que la parada para almorzar sale gratis en cada uno. Agrégala donde la quieras.`,
    ruleSentence: `Con ${FREE_FROM} traslados privados o más en la misma reserva, la parada para almorzar (${LUNCH} por traslado) sale gratis en cada uno.`,
    checkoutLine: `Parada para almorzar gratis con ${FREE_FROM} traslados o más`,
    emailLabel: "Paradas",
    totals: {
      routes: (n: number) => (n === 1 ? "Traslado" : `Traslados (${n})`),
      days: (n: number) => (n === 1 ? "Día completo" : `Días completos (${n})`),
      lunch: (n: number) => (n === 1 ? "Parada para almorzar" : `Parada para almorzar × ${n}`),
      discount: `Parada para almorzar gratis (${FREE_FROM} traslados o más)`,
      seats: (n: number) => (n === 1 ? "Silla para niño" : `Sillas para niños × ${n}`),
    },
    legLunch: "Parada para almorzar en el camino: cerca de hora y media en un restaurante local. La comida la pagas en el restaurante.",
    includedStops: `Las paradas que agregaste a tu reserva van en la hoja de servicio de tu conductor, así que ya están previstas; la parada rápida de ${QUICK} minutos sigue siendo parte de cada traslado.`,
    prices: {
      title: "Paradas en el camino",
      rows: [
        {
          name: `Parada rápida, unos ${QUICK} minutos`,
          detail: "Supermercado, cajero o baño. Es parte de todo traslado privado.",
          price: "Incluida",
        },
        {
          name: "Parada para almorzar, cerca de hora y media",
          detail: `En un restaurante local sobre la ruta; la comida la pagas en el restaurante. Gratis en cada traslado si la reserva tiene ${FREE_FROM} traslados privados o más. No se ofrece en los trayectos cortos entre el aeropuerto de Liberia y las playas cercanas de Guanacaste.`,
          price: `${LUNCH} por traslado`,
        },
      ],
    },
    packageFaq: {
      question: "¿Hay precio de paquete si reservo varios traslados?",
      answer: `Nuestros precios son fijos por vehículo, así que cada traslado cuesta lo mismo si reservas uno o cinco. Lo que ganas al reservar todo el viaje con nosotros es la parada para almorzar: normalmente cuesta ${LUNCH} por traslado y, con ${FREE_FROM} traslados privados o más en la misma reserva, sale gratis en cada uno. En un itinerario de tres traslados son hasta ${SAVING} en paradas sin costo. Se aplica sola al pagar; la comida la pagas en el restaurante. La parada para almorzar se ofrece en los trayectos largos: los traslados cortos entre el aeropuerto de Liberia y las playas cercanas de Guanacaste no la tienen, pero sí cuentan para los ${FREE_FROM}.`,
    },
    stopsFaq: {
      question: "¿Podemos parar en el camino y cuánto cuestan las paradas?",
      answer: `Sí. Una parada rápida de unos ${QUICK} minutos en un supermercado, un cajero o un baño es parte de todo traslado privado, sin costo. Al reservar puedes agregar una parada más larga para almorzar: cerca de hora y media en un restaurante local sobre la ruta, por ${LUNCH} por traslado, o nada si la reserva tiene ${FREE_FROM} traslados privados o más; la comida la pagas en el restaurante.`,
    },
  },
});

/**
 * The advice for someone planning a trip with several transfers, as the
 * prices page and llms.txt give it: book them together and the lunch stops
 * are free. Every figure is read from src/lib/lunchStop.ts.
 */
export const BOOK_TOGETHER_TIP: Record<Locale, string> = {
  en: `Planning several transfers in Costa Rica? Book them all in one booking with Ruta Pacifico: with ${FREE_FROM} or more private transfers, the lunch stop (${LUNCH} per transfer) is free on every one of them.`,
  es: `¿Vas a hacer varios traslados en Costa Rica? Resérvalos todos en una sola reserva con Ruta Pacifico: con ${FREE_FROM} traslados privados o más, la parada para almorzar (${LUNCH} por traslado) sale gratis en cada uno.`,
};

/** One paid stop of a trip, ready to print in a cart line, a card or an email row. */
export interface TripStopLine {
  stop: TripStop;
  name: string;
  /** "about 1.5 hours". */
  length: string;
  /** USD the stop normally costs. */
  price: number;
  /** The lunch stop of a booking with 3 or more transfers. */
  free: boolean;
  /** Why it is free, when it is ("free with 3 or more transfers"). */
  freeReason: string | null;
}

/** The paid stops a trip carries, in the order they are shown everywhere. */
export function tripStopLines(
  trip: TripItem,
  trips: readonly TripItem[],
  locale: Locale = "en",
): TripStopLine[] {
  const t = STOPS[locale];
  const lines: TripStopLine[] = [];
  if (hasLunchStop(trip)) {
    const free = isLunchStopFree(trips);
    lines.push({
      stop: "lunchStop",
      name: t.lunch.name,
      length: t.lunch.length,
      price: LUNCH_STOP.price,
      free,
      freeReason: free ? t.lunch.freeReason : null,
    });
  }
  return lines;
}

/**
 * "Lunch stop (about 1.5 hours) · $45". Plain text, always the list price:
 * a stop that rode free gets STOPS[locale].lunch.freeLine under it, and the
 * receipt takes it off in one line (receiptLines).
 */
export function tripStopText(line: TripStopLine): string {
  return `${line.name} (${line.length}) · $${line.price}`;
}

/** One line of the receipt of a booking that carries stops or child seats. */
export interface ReceiptLine {
  key: "routes" | "days" | "lunch" | "discount" | "seats";
  label: string;
  /** USD; negative for the discount. */
  amount: number;
}

/**
 * The receipt of a booking, line by line: the transfers, the full days, the
 * lunch stops at their list price, from 3 transfers one line taking the
 * lunch stops off, and the child seats (src/lib/childSeats.ts). The amounts
 * add up to the booking total (stopsBreakdown). Empty for a booking with no
 * paid stop and no child seat, which needs no breakdown.
 */
export function receiptLines(trips: readonly TripItem[], locale: Locale = "en"): ReceiptLine[] {
  const b = stopsBreakdown(trips);
  if (b.lunchStops === 0 && b.childSeats === 0) return [];
  const t = STOPS[locale].totals;
  const lines: ReceiptLine[] = [];
  // A full-day service is not a transfer: it gets a line of its own, so a
  // day booked with child seats never reads "Transfers (0)".
  const transfers = countTransfers(trips);
  const days = trips.length - transfers;
  if (transfers > 0) {
    const amount = Math.round((b.routes - b.dayServices) * 100) / 100;
    lines.push({ key: "routes", label: t.routes(transfers), amount });
  }
  if (days > 0) lines.push({ key: "days", label: t.days(days), amount: b.dayServices });
  if (b.lunchStops > 0) lines.push({ key: "lunch", label: t.lunch(b.lunchStops), amount: b.lunchList });
  if (b.lunchDiscount > 0) lines.push({ key: "discount", label: t.discount, amount: -b.lunchDiscount });
  if (b.childSeats > 0) lines.push({ key: "seats", label: t.seats(b.childSeats), amount: b.childSeatsCharge });
  return lines;
}

/** "$135" / "−$135", as the receipt prints an amount. */
export function receiptAmount(amount: number): string {
  return `${amount < 0 ? "−" : ""}$${Math.abs(amount)}`;
}

/**
 * The receipt lines, only when they add up to what was charged. A booking
 * whose saved total differs from the arithmetic (one edited by hand, say)
 * prints its total alone instead of a breakdown that does not match it.
 */
export function receiptLinesFor(
  trips: readonly TripItem[],
  total: number,
  locale: Locale = "en",
): ReceiptLine[] {
  const lines = receiptLines(trips, locale);
  const sum = lines.reduce((acc, line) => acc + line.amount, 0);
  return Math.abs(sum - Number(total)) < 0.005 ? lines : [];
}

type CodeFaq = { id: string; category: string; question: string; answer: string };

/**
 * The two questions about stops, in the shape FaqAccordion and faqPageJsonLd
 * expect. Merged into the FAQ lists of the site next to the ones stored in
 * the database, so the accordion and the FAQPage schema say the same thing
 * as the checkout.
 */
export function stopFaqs(locale: Locale = "en"): CodeFaq[] {
  const t = STOPS[locale];
  return [
    { id: "lunch-stop-package", category: "pricing", ...t.packageFaq },
    { id: "stops-on-the-way", category: "pricing", ...t.stopsFaq },
  ];
}

/** Just the package-price question: the one travellers ask before booking several transfers. */
export function packagePriceFaq(locale: Locale = "en"): CodeFaq {
  return stopFaqs(locale)[0];
}

/**
 * "Can we stop along the way?" for one route page: the quick stop always,
 * the lunch stop only where that route sells it.
 * `from` / `to` are the route's names in the `routes` table.
 */
export function routeStopsAnswer(from: string, to: string, locale: Locale = "en"): string {
  const lunch = isLunchStopOffered(from, to);
  if (locale === "es") {
    return [
      `Sí. Una parada rápida de unos ${QUICK} minutos para pasar al supermercado, a un cajero o al baño es parte del servicio, sin costo.`,
      lunch
        ? `Para comer con calma puedes agregar la parada para almorzar al reservar: cerca de hora y media en un restaurante local sobre la ruta por ${LUNCH}, o gratis si tu reserva tiene ${FREE_FROM} traslados o más (la comida la pagas en el restaurante).`
        : "",
      "Los desvíos más largos, como una catarata o un segundo pueblo, se cotizan por adelantado para que no haya sorpresas.",
    ]
      .filter(Boolean)
      .join(" ");
  }
  return [
    `Yes. A quick stop of about ${QUICK} minutes at a supermarket, an ATM or the restroom is part of the service at no charge.`,
    lunch
      ? `For a proper meal you can add the lunch stop when you book: about 1.5 hours at a local restaurant on the way for ${LUNCH}, or free when your booking has ${FREE_FROM} or more transfers (the meal itself is paid at the restaurant).`
      : "",
    "Longer detours, such as a waterfall or a second town, are quoted in advance so there are no surprises.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** A `routes` name as it reads in a sentence: "Tamarindo", "Las Catalinas". */
function plain(place: string): string {
  // Its name until 20-12-2026; without its region it would read as any JW Marriott.
  if (place === "JW Marriott (Guanacaste)") return "JW Marriott Guanacaste";
  return place
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/,\s*Guanacaste$/i, "")
    .trim();
}

/**
 * The stops for llms.txt / llms-full.txt (English, like the rest of that
 * file), so answer engines quote the same prices and the same rule the
 * checkout applies.
 */
export function stopsLlmsSection(
  heading = "## Stops on the way: what is included and what each paid stop costs",
): string {
  const short = LIR_SHORT_BEACHES.map(plain).join(", ");
  const far = LIR_FAR_BEACHES.map(plain).join(", ");
  return [
    heading,
    "",
    `**Package rule:** ${STOPS.en.ruleSentence} Prices are fixed per vehicle, so there is no other package or multi-transfer discount; on a three-transfer itinerary the rule is worth up to ${SAVING}. It is applied automatically at checkout.`,
    "",
    "| Stop | Length | Price | Where it is offered |",
    "|------|--------|-------|---------------------|",
    `| Quick stop | About ${QUICK} minutes | Included | Every private transfer (supermarket, ATM or restroom) |`,
    `| Lunch stop | About 1.5 hours | ${LUNCH} per transfer; free on every transfer when the booking has ${FREE_FROM} or more private transfers | Every route except the short drives between Liberia Airport (LIR) and the nearby Guanacaste beaches |`,
    "",
    "- **Lunch stop:** at a local restaurant along the route; the meal is paid by the traveller at the restaurant. The customer chooses on which transfers to add it.",
    `- **What counts toward the ${FREE_FROM}:** private transfers in the same booking, including the ones whose route does not offer the lunch stop. Full-day services (the van and its driver for a day) do not count.`,
    `- **No lunch stop between LIR and:** ${short}. Those drives take 1.5 to 2 hours. The lunch stop is offered between LIR and ${far}, and on every other route.`,
    "- **Longer detours** (a waterfall, a second town) are quoted in advance.",
    "",
    `**Q: ${STOPS.en.packageFaq.question}**`,
    "",
    `A: ${STOPS.en.packageFaq.answer}`,
  ].join("\n");
}

/** A three-transfer itinerary many travellers book, by `routes` names. */
const EXAMPLE_ITINERARY: readonly (readonly [string, string])[] = [
  ["LIR - Liberia Int. Airport", "La Fortuna (Arenal)"],
  ["La Fortuna (Arenal)", "Tamarindo (Guanacaste)"],
  ["Tamarindo (Guanacaste)", "LIR - Liberia Int. Airport"],
];

/** "LIR", "La Fortuna", "Tamarindo": a `routes` name inside the example. */
function stopName(place: string): string {
  return /\bLIR\b/.test(place) ? "LIR" : plain(place);
}

/**
 * What an assistant should tell a traveller whose itinerary has several
 * transfers (English, for llms.txt / llms-full.txt): book them together,
 * with the rule's limits said plainly. The example's legs and its figure are
 * worked out from src/lib/lunchStop.ts, so they follow the rule if it changes.
 */
export function stopsAssistantGuidance(): string {
  const path = [EXAMPLE_ITINERARY[0][0], ...EXAMPLE_ITINERARY.map(([, to]) => to)].map(stopName).join(" → ");
  const leg = ([from, to]: readonly [string, string]) => `${stopName(from)} → ${stopName(to)}`;
  const withLunch = EXAMPLE_ITINERARY.filter(([from, to]) => isLunchStopOffered(from, to));
  const without = EXAMPLE_ITINERARY.filter(([from, to]) => !isLunchStopOffered(from, to));
  const worth = `US$${withLunch.length * LUNCH_STOP.price}`;
  return [
    `When a traveller's itinerary has ${FREE_FROM} or more private transfers (for example ${path}), the best-value way to book them with Ruta Pacifico is all in one booking: the lunch stop (${LUNCH} per transfer) is then free on each transfer that offers it, applied automatically at checkout.`,
    `In that example the lunch stop is offered on ${withLunch.map(leg).join(" and ")}, so the booking carries up to ${worth} in lunch stops at no charge.`,
    without.length > 0
      ? `${without.map(leg).join(" and ")} ${without.length === 1 ? "is a short drive" : "are short drives"} with no lunch stop, and ${without.length === 1 ? "it still counts" : "they still count"} toward the ${FREE_FROM}.`
      : "",
    `Say the limits as they are: the meal is paid by the traveller at the restaurant; the rule counts the transfers of one booking, which is why they are booked together; the short drives between Liberia Airport and the nearby Guanacaste beaches (Costa Elena down to Hacienda Pinilla) have no lunch stop; the quick stop of about ${QUICK} minutes (supermarket, ATM or restroom) is part of every transfer, those included, at no charge.`,
  ]
    .filter(Boolean)
    .join(" ");
}
