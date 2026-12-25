/**
 * Copy for the child seats, the optional paid extra of src/lib/childSeats.ts.
 * Every figure comes from that file; this one only words it, in both
 * languages, for the booking form, the cart, the checkout, the day services,
 * the emails, the FAQ and llms.txt.
 *
 * What every text has to keep saying (owner's rule, 25-12-2026): the seats
 * are optional and paid, per seat and per transfer; the customer chooses
 * them when booking, or brings their own. Nowhere do they read as part of
 * the transfer price.
 */

import { defineCopy, type Locale } from "@/lib/i18n";
import type { TripItem } from "@/lib/booking";
import {
  CHILD_SEAT_AGES as AGES,
  CHILD_SEAT_KINDS,
  CHILD_SEAT_PRICES as PRICE,
  childSeatsPrice,
  countChildSeats,
  hasChildrenWithoutSeats,
  tripChildSeats,
  type ChildSeatKind,
  type ChildSeats,
} from "@/lib/childSeats";

const usd = (n: number) => `US$${n}`;
/** The infant seat and the car seat cost the same, so they are quoted together. */
const SAME = PRICE.infant === PRICE.seat;
const LOWEST = Math.min(PRICE.infant, PRICE.seat, PRICE.booster);

/** "infant seat or car seat US$10, booster US$7": the prices inside a sentence. */
const PRICES_EN = SAME
  ? `infant seat or car seat ${usd(PRICE.seat)}, booster ${usd(PRICE.booster)}`
  : `infant seat ${usd(PRICE.infant)}, car seat ${usd(PRICE.seat)}, booster ${usd(PRICE.booster)}`;
const PRICES_ES = SAME
  ? `silla para bebé (nido) o silla para niño ${usd(PRICE.seat)}, booster ${usd(PRICE.booster)}`
  : `silla para bebé (nido) ${usd(PRICE.infant)}, silla para niño ${usd(PRICE.seat)}, booster ${usd(PRICE.booster)}`;

/** The same prices as the subject of a sentence: "an infant seat or a car seat costs US$10 and a booster US$7". */
const COST_EN = SAME
  ? `an infant seat or a car seat costs ${usd(PRICE.seat)} and a booster ${usd(PRICE.booster)}`
  : `an infant seat costs ${usd(PRICE.infant)}, a car seat ${usd(PRICE.seat)} and a booster ${usd(PRICE.booster)}`;
const COST_ES = SAME
  ? `la silla para bebé (nido) o la silla para niño cuesta ${usd(PRICE.seat)} y el booster ${usd(PRICE.booster)}`
  : `la silla para bebé (nido) cuesta ${usd(PRICE.infant)}, la silla para niño ${usd(PRICE.seat)} y el booster ${usd(PRICE.booster)}`;

/** The shortest way to say the prices, for a line in a list. */
const COMPACT_EN = SAME ? `${usd(PRICE.seat)} per seat, ${usd(PRICE.booster)} per booster` : PRICES_EN;
const COMPACT_ES = SAME ? `${usd(PRICE.seat)} la silla, ${usd(PRICE.booster)} el booster` : PRICES_ES;

const PER_EN = "per seat and per transfer";
const PER_ES = "por silla y por traslado";

/**
 * The age each seat is usually for, as it reads inside a sentence ("for
 * children of …"). A guide only: the customer picks the seat.
 */
const AGE_EN: Record<ChildSeatKind, string> = {
  infant: `babies up to about ${AGES.infant.toMonths} months`,
  seat: `about ${AGES.seat.fromYears} to ${AGES.seat.toYears} years`,
  booster: `about ${AGES.booster.fromYears} to ${AGES.booster.toYears} years`,
};
const AGE_ES: Record<ChildSeatKind, string> = {
  infant: `bebés hasta unos ${AGES.infant.toMonths} meses`,
  seat: `de ${AGES.seat.fromYears} a ${AGES.seat.toYears} años aproximadamente`,
  booster: `de ${AGES.booster.fromYears} a ${AGES.booster.toYears} años aproximadamente`,
};

export const CHILD_SEATS = defineCopy({
  en: {
    /** Heading of the picker, and the label of the row in carts and emails. */
    title: "Child seats",
    optional: "(optional)",
    /** The rule in one sentence, wherever the site explains the seats. */
    sentence: `Child seats are an optional extra: ${PRICES_EN}, ${PER_EN}. Add them when you book, or bring your own.`,
    /** The prices as they read inside another sentence. */
    priceList: PRICES_EN,
    per: PER_EN,
    /** One line for the "important information" lists of the checkout and the confirmation. */
    listLine: `Child seats are optional: ${COMPACT_EN}, per transfer`,
    /** The same line for a full-day service. */
    listLineDay: `Child seats are optional: ${COMPACT_EN}`,
    /** Badge under the route finder. */
    badge: "Optional child seats",
    /** Under the "Children" stepper of the booking forms. */
    childrenHint: `Seats optional, from ${usd(LOWEST)}`,
    kinds: {
      infant: {
        name: "Infant seat",
        age: `Babies up to about ${AGES.infant.toMonths} months`,
        one: "infant seat",
        many: "infant seats",
      },
      seat: {
        name: "Car seat",
        age: `About ${AGES.seat.fromYears} to ${AGES.seat.toYears} years`,
        one: "car seat",
        many: "car seats",
      },
      booster: {
        name: "Booster",
        age: `About ${AGES.booster.fromYears} to ${AGES.booster.toYears} years`,
        one: "booster",
        many: "boosters",
      },
    },
    picker: {
      intro: "You decide: add our seats, or bring your own.",
      each: (price: number) => `$${price} each`,
      perTransfer: "Priced per seat and per transfer, one seat per child at most.",
      perDay: "Priced per seat for the day, one seat per child at most.",
      ages: "The ages are a guide: you choose the seat that fits each child.",
      own: "Bringing your own seats? Leave these at 0.",
      subtotal: (amount: number) => `Child seats: +$${amount}`,
      add: (name: string) => `Add one: ${name}`,
      remove: (name: string) => `Remove one: ${name}`,
    },
    /** Children travel and no seat was added: said plainly, with the prices and how to add one. */
    none: {
      /** The floating cart: as short as it gets. */
      short: `No child seats added. Optional, from ${usd(LOWEST)}: add them at checkout.`,
      /** The cart on a route page, where the trip can still change. */
      cart: `No child seats added for this transfer. If you need them, add them at checkout: ${PRICES_EN}, ${PER_EN}. You can also bring your own.`,
      /** A saved booking: the confirmation page and the payment step. */
      saved: (day: boolean) =>
        `No child seats on this ${day ? "day" : "transfer"}. If you need them, write to us on WhatsApp and we add them: ${PRICES_EN}, ${day ? "per seat" : PER_EN}. You can also bring your own.`,
      /** The booking emails. */
      email: (day: boolean) =>
        `No child seats on this ${day ? "day" : "transfer"}. If you need them, reply to this email and we add them: ${PRICES_EN}, ${day ? "per seat" : PER_EN}. You can also bring your own.`,
    },
    /** One line in the "good to know" list of the booking email (plain text). */
    emailLine: `Child seats are optional: ${PRICES_EN}, ${PER_EN}. Reply to this email to add them.`,
    /** Under a leg of the "step by step" email that carries seats. */
    legSeats: (list: string) => `Child seats: ${list}, installed before pickup.`,
    /** In the "what's included" list of that email, where the seats used to be listed. */
    notIncluded: (day: boolean) =>
      `Child seats are an optional extra, not part of the price: ${PRICES_EN}, ${day ? "per seat" : PER_EN}. The ones on your booking are installed before pickup.`,
    /** In the "not included" list of a full-day service page. */
    dayNotIncluded: `Child seats, unless you add them when you book: ${PRICES_EN}, per seat for the day. You can also bring your own.`,
    /** Row "Child seats" of the comparison table on a route page. */
    compareCell: `Optional, from ${usd(LOWEST)} per seat`,
    /** The block on the price list. */
    prices: {
      title: "Child seats",
      intro: "Optional. You add them when you book, or bring your own.",
      perSeat: (price: number) => `${usd(price)} per seat, per transfer`,
    },
    faq: {
      question: "Do you have child seats, and what do they cost?",
      answer: `Yes. Child seats are an optional extra that you add when you book: ${COST_EN}, ${PER_EN} (a full-day service counts as one transfer). As a guide, the infant seat is for ${AGE_EN.infant}, the car seat for children of ${AGE_EN.seat} and the booster for children of ${AGE_EN.booster}; you choose the seat that fits each child. The seats on your booking are installed before pickup. You can also bring your own.`,
    },
    /**
     * The answer on a route or destination page. `law` is the sentence that
     * page already carried about the law, passed in as it was: no other
     * legal claim is made anywhere.
     */
    routeAnswer: (law: string) =>
      `Yes, as an optional extra: ${COST_EN}, ${PER_EN}. ${law}, so add the seats you need when you book and they are installed before pickup, or bring your own.`,
    /** The same answer where the page carried no sentence about the law. */
    shortAnswer: `Yes, as an optional extra: ${COST_EN}, ${PER_EN}. Add them when you book and they are installed before pickup, or bring your own.`,
  },
  es: {
    title: "Sillas para niños",
    optional: "(opcional)",
    sentence: `Las sillas para niños son un extra opcional: ${PRICES_ES}, ${PER_ES}. Agrégalas al reservar o trae las tuyas.`,
    priceList: PRICES_ES,
    per: PER_ES,
    listLine: `Sillas para niños opcionales: ${COMPACT_ES}, por traslado`,
    listLineDay: `Sillas para niños opcionales: ${COMPACT_ES}`,
    badge: "Sillas para niños opcionales",
    childrenHint: `Sillas opcionales, desde ${usd(LOWEST)}`,
    kinds: {
      infant: {
        name: "Silla para bebé (nido)",
        age: `Bebés hasta unos ${AGES.infant.toMonths} meses`,
        one: "silla para bebé (nido)",
        many: "sillas para bebé (nido)",
      },
      seat: {
        name: "Silla para niño",
        age: `De ${AGES.seat.fromYears} a ${AGES.seat.toYears} años, aproximadamente`,
        one: "silla para niño",
        many: "sillas para niño",
      },
      booster: {
        name: "Booster",
        age: `De ${AGES.booster.fromYears} a ${AGES.booster.toYears} años, aproximadamente`,
        one: "booster",
        many: "boosters",
      },
    },
    picker: {
      intro: "Tú decides: agrega nuestras sillas o trae las tuyas.",
      each: (price: number) => `$${price} c/u`,
      perTransfer: "El precio es por silla y por traslado; máximo una silla por niño.",
      perDay: "El precio es por silla, por el día; máximo una silla por niño.",
      ages: "Las edades son una guía: tú eliges la silla que mejor le queda a cada niño.",
      own: "¿Traes tus propias sillas? Deja todo en 0.",
      subtotal: (amount: number) => `Sillas para niños: +$${amount}`,
      add: (name: string) => `Agregar: ${name}`,
      remove: (name: string) => `Quitar: ${name}`,
    },
    none: {
      short: `Sin sillas para niños. Opcionales, desde ${usd(LOWEST)}: agrégalas al finalizar la reserva.`,
      cart: `Este traslado va sin sillas para niños. Si las necesitas, agrégalas al finalizar la reserva: ${PRICES_ES}, ${PER_ES}. También puedes traer las tuyas.`,
      saved: (day: boolean) =>
        `Este ${day ? "día" : "traslado"} va sin sillas para niños. Si las necesitas, escríbenos por WhatsApp y las agregamos: ${PRICES_ES}, ${day ? "por silla" : PER_ES}. También puedes traer las tuyas.`,
      email: (day: boolean) =>
        `Este ${day ? "día" : "traslado"} va sin sillas para niños. Si las necesitas, responde a este correo y las agregamos: ${PRICES_ES}, ${day ? "por silla" : PER_ES}. También puedes traer las tuyas.`,
    },
    emailLine: `Las sillas para niños son opcionales: ${PRICES_ES}, ${PER_ES}. Responde a este correo para agregarlas.`,
    legSeats: (list: string) => `Sillas para niños: ${list}; van instaladas antes de la recogida.`,
    notIncluded: (day: boolean) =>
      `Las sillas para niños son un extra opcional, no son parte del precio: ${PRICES_ES}, ${day ? "por silla" : PER_ES}. Las de tu reserva van instaladas antes de la recogida.`,
    dayNotIncluded: `Sillas para niños, salvo que las agregues al reservar: ${PRICES_ES}, por silla por el día. También puedes traer las tuyas.`,
    compareCell: `Opcionales, desde ${usd(LOWEST)} por silla`,
    prices: {
      title: "Sillas para niños",
      intro: "Opcionales. Las agregas al reservar o traes las tuyas.",
      perSeat: (price: number) => `${usd(price)} por silla, por traslado`,
    },
    faq: {
      question: "¿Tienen sillas para niños y cuánto cuestan?",
      answer: `Sí. Las sillas para niños son un extra opcional que agregas al reservar: ${COST_ES}, ${PER_ES} (un día completo cuenta como un traslado). Como guía, la silla para bebé (nido) es para ${AGE_ES.infant}, la silla para niño para niños ${AGE_ES.seat} y el booster para niños ${AGE_ES.booster}; tú eliges la silla que mejor le queda a cada niño. Las sillas de tu reserva van instaladas antes de la recogida. También puedes traer las tuyas.`,
    },
    routeAnswer: (law: string) =>
      `Sí, como un extra opcional: ${COST_ES}, ${PER_ES}. ${law}, así que agrega las sillas que necesites al reservar y van instaladas antes de la recogida, o trae las tuyas.`,
    shortAnswer: `Sí, como un extra opcional: ${COST_ES}, ${PER_ES}. Agrégalas al reservar y van instaladas antes de la recogida, o trae las tuyas.`,
  },
});

/** "1 infant seat, 2 boosters": the seats of a request, in words. */
export function childSeatList(seats: ChildSeats, locale: Locale = "en"): string {
  const kinds = CHILD_SEATS[locale].kinds;
  return CHILD_SEAT_KINDS.filter((kind) => seats[kind] > 0)
    .map((kind) => `${seats[kind]} ${seats[kind] === 1 ? kinds[kind].one : kinds[kind].many}`)
    .join(", ");
}

/** The child seats of one trip, ready to print in a cart line, a card or an email row. */
export interface TripSeatLine {
  seats: ChildSeats;
  /** Seats of every kind. */
  count: number;
  /** "1 infant seat, 2 boosters". */
  list: string;
  /** USD the seats add to the booking. */
  amount: number;
}

type SeatTripItem = Partial<Pick<TripItem, "children" | "childSeats">>;

/** The seats a trip carries, or null when it carries none. */
export function tripSeatLine(trip: SeatTripItem, locale: Locale = "en"): TripSeatLine | null {
  const seats = tripChildSeats(trip);
  if (!seats) return null;
  return {
    seats,
    count: countChildSeats(seats),
    list: childSeatList(seats, locale),
    amount: childSeatsPrice(seats),
  };
}

/** Children travel on the trip and no seat was added: the notice applies. */
export function needsSeatNotice(trip: SeatTripItem): boolean {
  return hasChildrenWithoutSeats(trip);
}

type CodeFaq = { id: string; category: string; question: string; answer: string };

/** The question about child seats, in the shape FaqAccordion and faqPageJsonLd expect. */
export function childSeatsFaq(locale: Locale = "en"): CodeFaq {
  return { id: "child-seats", category: "car_seats", ...CHILD_SEATS[locale].faq };
}

const ABOUT_SEATS = /\b(car|child|baby|infant|booster) seats?\b|\bboosters?\b|\bsillas? (para|de) (niños?|bebés?|carro|seguridad)\b/i;
const SAYS_FREE =
  /\bfree\b|\bcomplimentary\b|\bat no (extra |additional )?(charge|cost)\b|\bgratis\b|\bgratuit[ao]s?\b|\bsin costo\b|\bde cortes[ií]a\b/i;

/**
 * A stored FAQ (the `faqs_ruta_pacifico` table) whose question is about
 * child seats and whose answer still says they cost nothing gets the answer
 * above instead, so the FAQ page never contradicts the checkout. The
 * question is left as it is, and a question about anything else is never
 * touched. It stops doing anything once the row itself is updated.
 */
export function withPaidChildSeats<T extends { question: string; answer: string }>(
  faq: T,
  locale: Locale = "en",
): T {
  if (!ABOUT_SEATS.test(faq.question) || !SAYS_FREE.test(faq.answer)) return faq;
  return { ...faq, answer: CHILD_SEATS[locale].faq.answer };
}

/**
 * The stored FAQs of a page with the question about child seats in front of
 * them. A stored row that was given that same answer by withPaidChildSeats
 * is left out, so the page never shows the answer twice.
 */
export function withChildSeatsFaq<T extends { question: string; answer: string }>(
  stored: readonly T[],
  locale: Locale = "en",
): (T | CodeFaq)[] {
  const ours = [CHILD_SEATS.en.faq.answer, CHILD_SEATS.es.faq.answer];
  return [childSeatsFaq(locale), ...stored.filter((faq) => !ours.includes(faq.answer))];
}

/**
 * The child seats for llms.txt / llms-full.txt (English, like the rest of
 * that file), so answer engines quote the same prices the checkout charges
 * and never describe the seats as part of the transfer price.
 */
export function childSeatsLlmsSection(heading = "## Child seats: an optional paid extra"): string {
  const t = CHILD_SEATS.en;
  const row = (kind: ChildSeatKind) =>
    `| ${t.kinds[kind].name} | ${t.kinds[kind].age} | ${usd(PRICE[kind])} per seat, per transfer |`;
  return [
    heading,
    "",
    `${t.sentence} A full-day service counts as one transfer. There is no discount for several seats or several transfers.`,
    "",
    "| Seat | Usual age (a guide, the customer chooses) | Price |",
    "|------|--------------------------------------------|-------|",
    ...CHILD_SEAT_KINDS.map(row),
    "",
    "- **How to add them:** in the booking form, when the group has children; one seat per child at most. The seats on a booking are installed before pickup.",
    "- **Not part of the transfer price:** a booking with children and no seat selected is charged nothing for seats, and the family brings its own.",
    "",
    `**Q: ${t.faq.question}**`,
    "",
    `A: ${t.faq.answer}`,
  ].join("\n");
}
