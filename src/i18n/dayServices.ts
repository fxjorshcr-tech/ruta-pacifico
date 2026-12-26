import { defineCopy, type Locale } from "@/lib/i18n";
import { WHATSAPP_DISPLAY } from "@/lib/contact";
import { CHILD_SEATS } from "@/i18n/childSeats";
import { LEAD_TIME_CUTOFF_HOUR } from "@/lib/leadTime";
import {
  DAY_SERVICE_VEHICLE,
  LA_FORTUNA_DRIVER as LF,
  LAS_CATALINAS_DAY as LC,
  dayServicePrice,
  formatClock,
} from "@/lib/dayServices";

/**
 * Copy for the two full-day services (src/lib/dayServices.ts): the pages
 * /private-driver-la-fortuna and /las-catalinas-day-trip, their booking
 * form, the messages of /api/day-service and the texts stored with the
 * booking. Every price, hour and time below is read from the config, so a
 * change there reaches all of it.
 */

const usd = (n: number) => `US$${n}`;
const LF_PRICE = usd(LF.price);
const LF_GUIDE = usd(LF.guideAddOn);
const LF_WITH_GUIDE = usd(dayServicePrice("la-fortuna-driver", true));
const LC_PRICE = usd(LC.price);
/** Both services run in the same vehicle: 1 to MAX passengers. */
const MAX = DAY_SERVICE_VEHICLE.maxPax;
const GROUP = MAX + 1;
const VEHICLE_NAME = DAY_SERVICE_VEHICLE.name;

const HOURS_EN = `${LF.hours.min} to ${LF.hours.max} hours`;
const HOURS_ES = `de ${LF.hours.min} a ${LF.hours.max} horas`;

/** "10" for "10:00", "10:30" for "10:30". */
function bareHour(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? String(hour) : `${hour}:${String(m).padStart(2, "0")}`;
}

/** "11 AM" / "11 a. m." for "11:00"; the full time when it has minutes. */
function shortClock(hhmm: string, locale: Locale): string {
  return formatClock(hhmm, locale).replace(":00", "");
}

function joinEn(items: readonly string[], last: "and" | "or"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${last} ${items[items.length - 1]}`;
}

/** Spanish "y" / "o", written "e" / "u" before the sound they repeat ("10:30 u 11:00"). */
function joinEs(items: readonly string[], last: "y" | "o"): string {
  if (items.length <= 1) return items.join("");
  const tail = items[items.length - 1];
  const word =
    last === "o" ? (/^(o|ho|8|11\b|11:)/i.test(tail) ? "u" : "o") : /^(i|hi)/i.test(tail) ? "e" : "y";
  return `${items.slice(0, -1).join(", ")} ${word} ${tail}`;
}

const LF_FIRST_EN = formatClock(LF.times[0], "en");
const LF_LAST_EN = formatClock(LF.times[LF.times.length - 1], "en");
const LF_FIRST_ES = formatClock(LF.times[0], "es");
const LF_LAST_ES = formatClock(LF.times[LF.times.length - 1], "es");

const LC_FIRST = LC.times[0];
const LC_LAST = LC.times[LC.times.length - 1];
/** "between 10 and 11 AM" / "entre las 10 y las 11 a. m." */
export const LC_BETWEEN_EN = `between ${bareHour(LC_FIRST)} and ${shortClock(LC_LAST, "en")}`;
export const LC_BETWEEN_ES = `entre las ${bareHour(LC_FIRST)} y las ${shortClock(LC_LAST, "es")}`;
const LC_TIMES_EN = joinEn(LC.times.map((t) => formatClock(t, "en")), "or");
/** "10, 10:30 u 11 a. m.": the times share their half of the day, so it is said once. */
const LC_TIMES_ES = `${joinEs(LC.times.map(bareHour), "o")} ${formatClock(LC_LAST, "es").replace(/^[\d:]+\s/, "")}`;
const LC_RETURN_EN = formatClock(LC.returnTime, "en");
const LC_RETURN_ES = formatClock(LC.returnTime, "es");
// A Spanish clock time ends in "a. m." or "p. m.": when it closes a sentence
// its own period is the full stop, so those sentences carry no second one.
const LC_ZONES_EN = joinEn(LC.pickupZones.map((z) => z.short), "and");
const LC_ZONES_ES = joinEs(LC.pickupZones.map((z) => z.short), "y");

/** "noon" while the cutoff is 12:00; the clock time if the rule ever moves. */
const CUTOFF_HHMM = `${String(LEAD_TIME_CUTOFF_HOUR).padStart(2, "0")}:00`;
const CUTOFF_EN = LEAD_TIME_CUTOFF_HOUR === 12 ? "noon" : formatClock(CUTOFF_HHMM, "en");
const CUTOFF_ES = LEAD_TIME_CUTOFF_HOUR === 12 ? "del mediodía" : `de las ${formatClock(CUTOFF_HHMM, "es")}`;

/** A customer's free text as one line that ends like a sentence. */
function sentence(text: string): string {
  const t = text.trim();
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}

// ── Texts stored with the booking (checkout, emails, operations panel) ─────

/**
 * Names the La Fortuna day was stored with until 26-12-2026, when the owner
 * ruled the add-on is a driver with naturalist knowledge and never a
 * "naturalist guide". Bookings made before that still carry them, so
 * whatever recognises a day service by its name has to know them too.
 */
export const FORMER_DAY_SERVICE_LABELS: readonly string[] = [
  "Private van, driver and naturalist guide for the day in La Fortuna",
  "Van privada con chofer y guía naturalista por el día en La Fortuna",
];

export const DAY_SERVICE_TRIP = defineCopy({
  en: {
    label: {
      fortuna: "Private van and driver for the day in La Fortuna",
      fortunaGuide: "Private van and a driver with naturalist knowledge for the day in La Fortuna",
      catalinas: `Full day at Las Catalinas (return at ${LC_RETURN_EN})`,
    },
    duration: {
      fortuna: `Full day, ${HOURS_EN}`,
      catalinas: "Full day",
    },
    notes: {
      fortuna: (o: { hotel: string; guide: boolean; plan: string }) =>
        `Van and driver for the day (${HOURS_EN}), starting and ending at ${o.hotel}. Driver with naturalist knowledge for the whole day: ${o.guide ? "yes, included in this price" : "no"}.${o.plan ? ` Your plan: ${sentence(o.plan)}` : ""} Entrance fees, tickets, rentals and meals are not included.`,
      catalinas: (o: { hotel: string; time: string; plan: string }) =>
        `Full day at Las Catalinas with the van and driver. Pickup at ${o.hotel} at ${formatClock(o.time, "en")}; the van leaves Las Catalinas at ${LC_RETURN_EN} and takes you back.${o.plan ? ` Your notes: ${sentence(o.plan)}` : ""} Meals, rentals and activities are not included.`,
    },
  },
  es: {
    label: {
      fortuna: "Van privada con chofer por el día en La Fortuna",
      fortunaGuide: "Van privada con un conductor con conocimientos naturalistas por el día en La Fortuna",
      catalinas: `Día completo en Las Catalinas (regreso a las ${LC_RETURN_ES})`,
    },
    duration: {
      fortuna: `Día completo, ${HOURS_ES}`,
      catalinas: "Día completo",
    },
    notes: {
      fortuna: (o: { hotel: string; guide: boolean; plan: string }) =>
        `Van con chofer por el día (${HOURS_ES}), con salida y regreso en ${o.hotel}. Conductor con conocimientos naturalistas todo el día: ${o.guide ? "sí, incluido en este precio" : "no"}.${o.plan ? ` Tu plan: ${sentence(o.plan)}` : ""} Las entradas, los tiquetes, los alquileres y las comidas no están incluidos.`,
      catalinas: (o: { hotel: string; time: string; plan: string }) =>
        `Día completo en Las Catalinas con la van y su chofer. Recogida en ${o.hotel} a las ${formatClock(o.time, "es")}; la van sale de Las Catalinas a las ${LC_RETURN_ES} y te lleva de regreso.${o.plan ? ` Tus notas: ${sentence(o.plan)}` : ""} Las comidas, los alquileres y las actividades no están incluidos.`,
    },
  },
});

// ── Booking form (src/components/DayServiceForm.tsx) ───────────────────────

export const DAY_SERVICE_FORM = defineCopy({
  en: {
    day: "Which day?",
    time: "Pickup time at your hotel",
    timeHint: {
      fortuna: `Any half hour between ${LF_FIRST_EN} and ${LF_LAST_EN}.`,
      catalinas: `The van leaves Las Catalinas at ${LC_RETURN_EN} to take you back.`,
    },
    chooseDate: "Please choose a day to continue.",
    travelers: "Who's travelling?",
    paxLimit: `One van carries 1 to ${MAX} passengers. Are you ${GROUP} or more?`,
    paxLimitCta: "Ask for a price on WhatsApp",
    zone: "Where are you staying?",
    zonePlaceholder: "Choose your area",
    hotel: "Hotel or rental",
    hotelPlaceholder: "Name of the hotel, villa or address",
    guideTitle: "Add a driver with naturalist knowledge for the whole day",
    guidePrice: `+${LF_GUIDE}`,
    plan: {
      fortuna: "What would you like to do?",
      catalinas: "Anything we should know?",
    },
    planPlaceholder: {
      fortuna: "e.g. hanging bridges in the morning, the waterfall, lunch in town, hot springs",
      catalinas: "e.g. children's ages, a restaurant booking",
    },
    planHint: {
      fortuna:
        "Tell us the stops you have in mind, and whether you want us to book them. We confirm the order of the day with you on WhatsApp.",
      catalinas: "Anything that helps your driver on the day.",
    },
    details: "Your details",
    total: "Total",
    totalNote: `Per vehicle, 1 to ${MAX} passengers. 13% VAT included.`,
    submit: (total: number) => `Continue to payment · ${usd(total)}`,
    submitting: "Saving your booking…",
    payNote: "You pay by card on the next page. Your day is confirmed once the payment is approved.",
    errorGeneric: "We could not save your booking. Please try again, or write to us on WhatsApp.",
  },
  es: {
    day: "¿Qué día?",
    time: "Hora de recogida en tu hotel",
    timeHint: {
      fortuna: `Cualquier media hora entre las ${LF_FIRST_ES} y las ${LF_LAST_ES}`,
      catalinas: `La van sale de Las Catalinas a las ${LC_RETURN_ES} para llevarte de regreso.`,
    },
    chooseDate: "Elige un día para continuar.",
    travelers: "¿Quiénes viajan?",
    paxLimit: `Una van lleva de 1 a ${MAX} pasajeros. ¿Son ${GROUP} o más?`,
    paxLimitCta: "Pide tu precio por WhatsApp",
    zone: "¿Dónde te hospedas?",
    zonePlaceholder: "Elige tu zona",
    hotel: "Hotel o casa de alquiler",
    hotelPlaceholder: "Nombre del hotel, la villa o la dirección",
    guideTitle: "Agregar un conductor con conocimientos naturalistas todo el día",
    guidePrice: `+${LF_GUIDE}`,
    plan: {
      fortuna: "¿Qué te gustaría hacer?",
      catalinas: "¿Algo que debamos saber?",
    },
    planPlaceholder: {
      fortuna: "p. ej. puentes colgantes en la mañana, la catarata, almuerzo en el centro, aguas termales",
      catalinas: "p. ej. edades de los niños, una reserva en un restaurante",
    },
    planHint: {
      fortuna:
        "Cuéntanos las paradas que tienes en mente y si quieres que te las reservemos. Confirmamos contigo el orden del día por WhatsApp.",
      catalinas: "Cualquier dato que le sirva a tu chofer ese día.",
    },
    details: "Tus datos",
    total: "Total",
    totalNote: `Por vehículo, de 1 a ${MAX} pasajeros. Incluye 13% de IVA.`,
    submit: (total: number) => `Continuar al pago · ${usd(total)}`,
    submitting: "Guardando tu reserva…",
    payNote: "Pagas con tarjeta en la página siguiente. Tu día queda confirmado cuando se aprueba el pago.",
    errorGeneric: "No pudimos guardar tu reserva. Inténtalo de nuevo o escríbenos por WhatsApp.",
  },
});

// ── Messages of /api/day-service and of the payment step ───────────────────

export const DAY_SERVICE_API = defineCopy({
  en: {
    invalid: "Some details are missing or not valid. Please check the form and try again.",
    rateLimited: "Too many attempts. Please try again in a minute.",
    unavailable: `Online booking is not available right now. Write to us on WhatsApp ${WHATSAPP_DISPLAY} and we book it for you.`,
    time: "Please choose one of the pickup times on the list.",
    pax: `The online price is for 1 to ${MAX} passengers. For ${GROUP} or more, write to us on WhatsApp ${WHATSAPP_DISPLAY} for a price.`,
    zone: "Please choose the area where you are staying.",
    hotel: "Please tell us the name of your hotel or rental.",
    contact: "Please check your name, email and phone number.",
    saveFailed: "We could not save your booking. Please try again.",
    /** A closed day (src/lib/closedDay.ts): no day service runs on it. */
    closedDay: (day: string) => `${day} is closed for new bookings. Please pick another day.`,
    /** The pay link of a day whose date has stopped being bookable. */
    payDateClosed: (date: string, reason: string) =>
      `This booking is for ${date}, and that day can no longer be paid for online. ${reason} Write to us on WhatsApp ${WHATSAPP_DISPLAY} and we help you move it to another day.`,
  },
  es: {
    invalid: "Faltan datos o hay alguno que no es válido. Revisa el formulario e inténtalo de nuevo.",
    rateLimited: "Demasiados intentos. Inténtalo de nuevo en un minuto.",
    unavailable: `La reserva en línea no está disponible en este momento. Escríbenos por WhatsApp al ${WHATSAPP_DISPLAY} y te la hacemos.`,
    time: "Elige una de las horas de recogida de la lista.",
    pax: `El precio en línea es de 1 a ${MAX} pasajeros. Si son ${GROUP} o más, escríbenos por WhatsApp al ${WHATSAPP_DISPLAY} y te damos el precio.`,
    zone: "Elige la zona donde te hospedas.",
    hotel: "Dinos el nombre de tu hotel o casa de alquiler.",
    contact: "Revisa tu nombre, tu correo y tu teléfono.",
    saveFailed: "No pudimos guardar tu reserva. Inténtalo de nuevo.",
    closedDay: (day: string) => `El ${day} está cerrado para nuevas reservas. Elige otro día.`,
    payDateClosed: (date: string, reason: string) =>
      `Esta reserva es para el ${date}, y ese día ya no se puede pagar en línea. ${reason} Escríbenos por WhatsApp al ${WHATSAPP_DISPLAY} y te ayudamos a pasarla a otro día.`,
  },
});

// ── The two pages ──────────────────────────────────────────────────────────

export interface DayServicePageCopy {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  hero: { eyebrow: string; title: string; subtitle: string; imageAlt: string };
  /** The question the page answers, and the answer, first thing on the page. */
  answer: { heading: string; body: string };
  included: { heading: string; items: string[] };
  notIncluded: { heading: string; items: string[] };
  bookCta: string;
  how: { heading: string; steps: string[] };
  /** La Fortuna only: one way to fill the day, shown as an example. */
  sample?: { heading: string; steps: { when: string; what: string }[]; note: string };
  facts: { heading: string; caption: string; detail: string; value: string; rows: { label: string; value: string }[] };
  book: { heading: string; intro: string };
  /** Under the form: what is quoted by conversation, with the WhatsApp link (dayServiceWhatsAppText). */
  whatsapp: { line: string; cta: string };
  faq: { heading: string; items: { q: string; a: string }[] };
  /** Links to the other day service and to the transfers. */
  more: { heading: string; other: string; otherCta: string; shuttles: string; shuttlesCta: string; refund: string };
  jsonLd: {
    serviceName: string;
    serviceType: string;
    area: string;
    offer: string;
    /** La Fortuna only: the offer with the driver who has naturalist knowledge. */
    offerGuide?: string;
    breadcrumbHome: string;
    breadcrumb: string;
  };
}

/**
 * The message a customer's WhatsApp opens with from each page. It names the
 * page, so the chat says where the customer came from.
 */
const WHATSAPP_TEXT = {
  en: {
    "la-fortuna-driver": "Hi! I saw the private driver for a day in La Fortuna page. I'd like a quote for:",
    "las-catalinas-day": "Hi! I saw the Las Catalinas day trip page. I'd like a quote for:",
  },
  es: {
    "la-fortuna-driver": "¡Hola! Vi la página del chofer privado por un día en La Fortuna. Quiero una cotización para:",
    "las-catalinas-day": "¡Hola! Vi la página del día completo en Las Catalinas. Quiero una cotización para:",
  },
} as const;

export function dayServiceWhatsAppText(service: keyof (typeof WHATSAPP_TEXT)["en"], locale: Locale): string {
  return WHATSAPP_TEXT[locale][service];
}

/**
 * What travellers ask before hiring the van for the day (parking, waiting,
 * distance, a longer day, several days). No overtime rate and no multi-day
 * discount is stated: those are quoted by conversation.
 */
const LF_DAY_FAQ_EN = [
  {
    q: "Are fuel and parking included?",
    a: "Yes. The price covers the van, the driver, fuel, parking and taxes. You only pay the entrance fees, the activities and the meals, at each place.",
  },
  {
    q: "Does the driver wait for us at each stop?",
    a: "Yes. The van and its driver stay with your group the whole day: the driver waits at each place while you do the activity and takes you to the next one.",
  },
  {
    q: "Is there a mileage limit?",
    a: `No, we do not count kilometres. The day is spent in the La Fortuna and Arenal area: the hanging bridges, La Fortuna Waterfall, Arenal Volcano, the zip lines, the chocolate and coffee tours and the hot springs. A trip outside the area is quoted separately on WhatsApp ${WHATSAPP_DISPLAY}.`,
  },
  {
    q: `What if we need more than ${LF.hours.max} hours?`,
    a: `The day is planned for ${HOURS_EN} from the pickup. If you think you will need longer, write to us on WhatsApp ${WHATSAPP_DISPLAY} before booking and we confirm whether it is possible and the price.`,
  },
  {
    q: "Can we book two days or more?",
    a: `Yes. Each day is booked on its own date, at the same price. For two days or more, write to us on WhatsApp ${WHATSAPP_DISPLAY}: we check the days together and, when the schedule allows it, the same driver goes with you.`,
  },
];
const LF_DAY_FAQ_ES = [
  {
    q: "¿Incluye el combustible y el parqueo?",
    a: "Sí. El precio cubre la van, el chofer, el combustible, el parqueo y los impuestos. Tú solo pagas las entradas, las actividades y las comidas, en cada lugar.",
  },
  {
    q: "¿El chofer nos espera en cada parada?",
    a: "Sí. La van y su chofer se quedan con tu grupo todo el día: el chofer espera en cada lugar mientras haces la actividad y te lleva al siguiente.",
  },
  {
    q: "¿Hay límite de kilómetros?",
    a: `No, no contamos kilómetros. El día se hace dentro de la zona de La Fortuna y Arenal: los puentes colgantes, la catarata de La Fortuna, el Volcán Arenal, los canopy, los tours de chocolate y café y las aguas termales. Un viaje fuera de la zona se cotiza aparte por WhatsApp al ${WHATSAPP_DISPLAY}.`,
  },
  {
    q: `¿Y si necesitamos más de ${LF.hours.max} horas?`,
    a: `El día está pensado para ${LF.hours.min} a ${LF.hours.max} horas desde la recogida. Si crees que vas a necesitar más, escríbenos por WhatsApp al ${WHATSAPP_DISPLAY} antes de reservar y te confirmamos si es posible y el precio.`,
  },
  {
    q: "¿Podemos reservar dos días o más?",
    a: `Sí. Cada día se reserva en su fecha, al mismo precio. Para dos días o más, escríbenos por WhatsApp al ${WHATSAPP_DISPLAY}: revisamos los días juntos y, cuando la agenda lo permite, te acompaña el mismo chofer.`,
  },
];

/**
 * The pickup of the sample day: 6:00 AM while the config offers it, its
 * first pickup time otherwise, so the example never shows a time the form
 * does not have.
 */
const LF_SAMPLE_PICKUP = (LF.times as readonly string[]).includes("06:00") ? "06:00" : LF.times[0];

/** One way to fill the day. An example only: no opening hours and no durations are stated. */
const LF_SAMPLE_EN = {
  heading: "A sample day",
  steps: [
    { when: formatClock(LF_SAMPLE_PICKUP, "en"), what: "Pickup at your hotel." },
    { when: "Early morning", what: "The hanging bridges, when there is more wildlife to see." },
    { when: "Mid-morning", what: "The Arenal 1968 trail and the Lake Arenal lookout." },
    { when: "Midday", what: "Lunch in La Fortuna town." },
    { when: "Afternoon", what: "La Fortuna Waterfall or a chocolate tour." },
    { when: "End of the day", what: `Back at your hotel, within the ${LF.hours.max} hours.` },
  ],
  note: "This is an example: you set the order and the pace. Entrance fees are paid at each place.",
};
const LF_SAMPLE_ES = {
  heading: "Un día de ejemplo",
  steps: [
    { when: formatClock(LF_SAMPLE_PICKUP, "es"), what: "Recogida en tu hotel." },
    { when: "Temprano", what: "Los puentes colgantes, cuando hay más vida silvestre." },
    { when: "Media mañana", what: "El sendero Arenal 1968 y el mirador del lago Arenal." },
    { when: "Mediodía", what: "Almuerzo en el centro de La Fortuna." },
    { when: "Tarde", what: "La catarata de La Fortuna o un tour de chocolate." },
    { when: "Fin del día", what: `De vuelta en tu hotel, dentro de las ${LF.hours.max} horas.` },
  ],
  note: "Es un ejemplo: el orden y el ritmo los pones tú. Las entradas se pagan en cada lugar.",
};

const CANCEL_FAQ_EN = {
  q: "Can we change or cancel the day?",
  a: "The same policy as our shuttles applies: changes are free up to 48 hours before the pickup, and a cancellation made 48 hours or more before the pickup is refunded in full minus 13%. Inside 48 hours the booking is non-refundable.",
};
const CANCEL_FAQ_ES = {
  q: "¿Podemos cambiar o cancelar el día?",
  a: "Aplica la misma política de nuestros shuttles: los cambios son gratis hasta 48 horas antes de la recogida, y si cancelas 48 horas o más antes de la recogida reembolsamos el monto completo menos un 13%. Dentro de las 48 horas la reserva no es reembolsable.",
};
const DEADLINE_FAQ_EN = {
  q: "How far ahead do we need to book?",
  a: `By ${CUTOFF_EN} (Costa Rica time) the day before. After ${CUTOFF_EN}, the earliest day you can book online is the day after tomorrow.`,
};
const DEADLINE_FAQ_ES = {
  q: "¿Con cuánta anticipación hay que reservar?",
  a: `Antes ${CUTOFF_ES} (hora de Costa Rica) del día anterior. Después de esa hora, el primer día que puedes reservar en línea es pasado mañana.`,
};

export const LA_FORTUNA_PAGE = defineCopy<DayServicePageCopy>({
  en: {
    metaTitle: `Private Driver in La Fortuna for a Day: ${LF_PRICE} per Van`,
    metaDescription: `Van and driver for a full day in La Fortuna: ${LF_PRICE} for 1 to ${MAX} passengers, ${HOURS_EN}, you choose the stops. Driver with naturalist knowledge +${LF_GUIDE}. Book online.`,
    keywords: [
      "private driver La Fortuna",
      "La Fortuna driver for a day",
      "private van La Fortuna full day",
      "Arenal private driver",
      "La Fortuna private transportation for activities",
    ],
    hero: {
      eyebrow: "La Fortuna · Arenal",
      title: "Private van and driver for a day in La Fortuna",
      subtitle: `${LF_PRICE} for the day · 1 to ${MAX} passengers · ${HOURS_EN}`,
      imageAlt: "Arenal Volcano above the rainforest near La Fortuna, Costa Rica",
    },
    answer: {
      heading: "How much is a private driver for a day in La Fortuna?",
      body: `A private van with its driver for a full day in La Fortuna costs ${LF_PRICE} for 1 to ${MAX} passengers. The day lasts ${HOURS_EN}, starts and ends at your hotel, and you choose the stops: hanging bridges, La Fortuna Waterfall, an Arenal Volcano hike, zip line, a chocolate and coffee tour or hot springs. With a driver with naturalist knowledge for the whole day the price is ${LF_WITH_GUIDE}. Entrance fees, tickets, rentals and meals are not included.`,
    },
    included: {
      heading: "Included",
      items: [
        `A private van for your group only (${VEHICLE_NAME}, 1 to ${MAX} passengers), with air conditioning.`,
        "A bilingual driver who stays with you the whole day.",
        "Pickup and drop-off at your hotel or rental in the La Fortuna area.",
        `The whole day: ${HOURS_EN} from the pickup.`,
        "Fuel, parking and 13% VAT.",
      ],
    },
    notIncluded: {
      heading: "Not included",
      items: [
        "Entrance fees and activity tickets: you pay them at each place.",
        "Rentals and meals.",
        `The driver with naturalist knowledge, unless you add it (+${LF_GUIDE} for the whole day).`,
        CHILD_SEATS.en.dayNotIncluded,
      ],
    },
    bookCta: "Book your day",
    how: {
      heading: "How the day goes",
      steps: [
        `Book the day online by ${CUTOFF_EN} (Costa Rica time) the day before, and tell us which stops you have in mind.`,
        "We confirm the pickup time and the order of the stops with you on WhatsApp. We can book the activities for you, or you book your own.",
        `Your driver picks you up at your hotel at the time you chose, between ${LF_FIRST_EN} and ${LF_LAST_EN}.`,
        "The van stays with you all day: it waits at each stop and drives you to the next one.",
        `After ${HOURS_EN} the driver takes you back to your hotel.`,
      ],
    },
    sample: LF_SAMPLE_EN,
    facts: {
      heading: "The facts at a glance",
      caption: "Private van and driver for a day in La Fortuna: price, hours and what is included",
      detail: "Detail",
      value: "What you get",
      rows: [
        { label: `Price, 1 to ${MAX} passengers`, value: `${LF_PRICE} per day, per vehicle` },
        { label: "With a driver with naturalist knowledge", value: `${LF_WITH_GUIDE} per day (+${LF_GUIDE})` },
        { label: "Length of the day", value: HOURS_EN },
        { label: "Hotel pickup", value: `Any half hour between ${LF_FIRST_EN} and ${LF_LAST_EN}` },
        { label: "Start and end", value: "Your hotel or rental in the La Fortuna area" },
        { label: "Vehicle", value: `${VEHICLE_NAME}, private, 1 to ${MAX} passengers` },
        { label: "Included", value: "Van, driver, fuel, parking and 13% VAT" },
        { label: "Not included", value: "Entrance fees, tickets, rentals and meals" },
        { label: "Booking deadline", value: `${CUTOFF_EN === "noon" ? "Noon" : CUTOFF_EN} (Costa Rica time) the day before` },
        { label: `${GROUP} or more passengers`, value: `Price on WhatsApp ${WHATSAPP_DISPLAY}` },
      ],
    },
    book: {
      heading: "Book your day in La Fortuna",
      intro: `Choose the day and the pickup time. You pay ${LF_PRICE} by card on the next page (${LF_WITH_GUIDE} with the driver with naturalist knowledge), and the day is confirmed once the payment is approved.`,
    },
    whatsapp: { line: `Two days or more, or ${GROUP} or more passengers?`, cta: "Write to us on WhatsApp" },
    faq: {
      heading: "Frequently asked questions",
      items: [
        {
          q: "How much does a private driver cost in La Fortuna for a day?",
          a: `${LF_PRICE} for the van and its driver for ${HOURS_EN}, for 1 to ${MAX} passengers. It is a price per vehicle, not per person, with fuel, parking and 13% VAT included. With a driver with naturalist knowledge for the whole day the total is ${LF_WITH_GUIDE}. For ${GROUP} or more passengers we quote a larger vehicle on WhatsApp ${WHATSAPP_DISPLAY}.`,
        },
        {
          q: "What is included, and what is not?",
          a: "Included: the private van, the driver, fuel, parking and taxes, with pickup and drop-off at your hotel in the La Fortuna area. Not included: entrance fees, activity tickets, rentals and meals, which you pay at each place.",
        },
        {
          q: "Which places can we visit in one day?",
          a: `You choose. The usual stops are the hanging bridges, La Fortuna Waterfall, a hike at Arenal Volcano, a zip line, a chocolate and coffee tour and the hot springs. Two or three activities and lunch usually fill the ${HOURS_EN}. Tell us your plan when you book and we confirm the order of the stops with you.`,
        },
        {
          q: "Do you book the activities, or do we?",
          a: "Either one. We can book them for you, or you book your own and we drive you between them. In both cases the entrance fees are paid at each place.",
        },
        ...LF_DAY_FAQ_EN,
        DEADLINE_FAQ_EN,
        CANCEL_FAQ_EN,
      ],
    },
    more: {
      heading: "More from Ruta Pacifico",
      other: `Heading to the Guanacaste beaches too? A full day at Las Catalinas with the van and driver is ${LC_PRICE}.`,
      otherCta: "Las Catalinas day trip",
      shuttles: "Need the ride to or from La Fortuna? Private shuttles at a fixed price per vehicle.",
      shuttlesCta: "Private shuttles",
      refund: "Refund policy",
    },
    jsonLd: {
      serviceName: "Private van and driver for a day in La Fortuna",
      serviceType: "Private driver for the day",
      area: "La Fortuna, Alajuela, Costa Rica",
      offer: `Van and driver for the day, 1 to ${MAX} passengers`,
      offerGuide: `Van and a driver with naturalist knowledge for the day, 1 to ${MAX} passengers`,
      breadcrumbHome: "Home",
      breadcrumb: "Private driver in La Fortuna",
    },
  },
  es: {
    metaTitle: `Chofer privado en La Fortuna por un día: ${LF_PRICE} por van`,
    metaDescription: `Van con chofer por un día completo en La Fortuna: ${LF_PRICE} de 1 a ${MAX} pasajeros, ${HOURS_ES}, tú eliges las paradas. Conductor con conocimientos naturalistas +${LF_GUIDE}. Reserva en línea.`,
    keywords: [
      "chofer privado La Fortuna",
      "van con chofer La Fortuna por día",
      "transporte privado La Fortuna día completo",
      "chofer privado Arenal",
      "transporte privado para tours en La Fortuna",
    ],
    hero: {
      eyebrow: "La Fortuna · Arenal",
      title: "Van privada con chofer por un día en La Fortuna",
      subtitle: `${LF_PRICE} por el día · de 1 a ${MAX} pasajeros · ${HOURS_ES}`,
      imageAlt: "El Volcán Arenal sobre el bosque lluvioso, cerca de La Fortuna, Costa Rica",
    },
    answer: {
      heading: "¿Cuánto cuesta un chofer privado por un día en La Fortuna?",
      body: `Una van privada con su chofer por un día completo en La Fortuna cuesta ${LF_PRICE} de 1 a ${MAX} pasajeros. El día dura ${HOURS_ES}, empieza y termina en tu hotel, y tú eliges las paradas: puentes colgantes, la catarata de La Fortuna, caminata al Volcán Arenal, canopy, tour de chocolate y café o aguas termales. Con un conductor con conocimientos naturalistas todo el día el precio es ${LF_WITH_GUIDE}. Las entradas, los tiquetes, los alquileres y las comidas no están incluidos.`,
    },
    included: {
      heading: "Incluye",
      items: [
        `Una van privada solo para tu grupo (${VEHICLE_NAME}, de 1 a ${MAX} pasajeros), con aire acondicionado.`,
        "Un chofer bilingüe que te acompaña todo el día.",
        "Recogida y regreso en tu hotel o casa de alquiler en la zona de La Fortuna.",
        `El día completo: ${HOURS_ES} desde la recogida.`,
        "Combustible, parqueo y 13% de IVA.",
      ],
    },
    notIncluded: {
      heading: "No incluye",
      items: [
        "Entradas y tiquetes de las actividades: los pagas en cada lugar.",
        "Alquileres y comidas.",
        `El conductor con conocimientos naturalistas, salvo que lo agregues (+${LF_GUIDE} por todo el día).`,
        CHILD_SEATS.es.dayNotIncluded,
      ],
    },
    bookCta: "Reservar mi día",
    how: {
      heading: "Cómo es el día",
      steps: [
        `Reserva el día en línea antes ${CUTOFF_ES} (hora de Costa Rica) del día anterior y cuéntanos qué paradas tienes en mente.`,
        "Confirmamos contigo por WhatsApp la hora de recogida y el orden de las paradas. Te reservamos las actividades, o las reservas tú.",
        `Tu chofer te recoge en tu hotel a la hora que elegiste, entre las ${LF_FIRST_ES} y las ${LF_LAST_ES}`,
        "La van se queda contigo todo el día: te espera en cada parada y te lleva a la siguiente.",
        `Después ${HOURS_ES}, el chofer te lleva de regreso a tu hotel.`,
      ],
    },
    sample: LF_SAMPLE_ES,
    facts: {
      heading: "Los datos, de un vistazo",
      caption: "Van privada con chofer por un día en La Fortuna: precio, horas y qué incluye",
      detail: "Dato",
      value: "Lo que recibes",
      rows: [
        { label: `Precio, de 1 a ${MAX} pasajeros`, value: `${LF_PRICE} por día, por vehículo` },
        { label: "Con conductor con conocimientos naturalistas", value: `${LF_WITH_GUIDE} por día (+${LF_GUIDE})` },
        { label: "Duración del día", value: HOURS_ES.replace(/^de /, "De ") },
        { label: "Recogida en el hotel", value: `Cualquier media hora entre las ${LF_FIRST_ES} y las ${LF_LAST_ES}` },
        { label: "Salida y regreso", value: "Tu hotel o casa de alquiler en la zona de La Fortuna" },
        { label: "Vehículo", value: `${VEHICLE_NAME}, privada, de 1 a ${MAX} pasajeros` },
        { label: "Incluye", value: "Van, chofer, combustible, parqueo y 13% de IVA" },
        { label: "No incluye", value: "Entradas, tiquetes, alquileres y comidas" },
        { label: "Límite para reservar", value: `Antes ${CUTOFF_ES} (hora de Costa Rica) del día anterior` },
        { label: `${GROUP} pasajeros o más`, value: `Precio por WhatsApp ${WHATSAPP_DISPLAY}` },
      ],
    },
    book: {
      heading: "Reserva tu día en La Fortuna",
      intro: `Elige el día y la hora de recogida. Pagas ${LF_PRICE} con tarjeta en la página siguiente (${LF_WITH_GUIDE} con el conductor con conocimientos naturalistas), y el día queda confirmado cuando se aprueba el pago.`,
    },
    whatsapp: { line: `¿Dos días o más, o ${GROUP} pasajeros o más?`, cta: "Escríbenos por WhatsApp" },
    faq: {
      heading: "Preguntas frecuentes",
      items: [
        {
          q: "¿Cuánto cuesta un chofer privado en La Fortuna por un día?",
          a: `${LF_PRICE} por la van con su chofer durante ${LF.hours.min} a ${LF.hours.max} horas, de 1 a ${MAX} pasajeros. Es un precio por vehículo, no por persona, con combustible, parqueo y 13% de IVA incluidos. Con un conductor con conocimientos naturalistas todo el día el total es ${LF_WITH_GUIDE}. Si son ${GROUP} pasajeros o más, te cotizamos un vehículo más grande por WhatsApp al ${WHATSAPP_DISPLAY}.`,
        },
        {
          q: "¿Qué incluye y qué no?",
          a: "Incluye: la van privada, el chofer, el combustible, el parqueo y los impuestos, con recogida y regreso en tu hotel en la zona de La Fortuna. No incluye: entradas, tiquetes de actividades, alquileres ni comidas, que pagas en cada lugar.",
        },
        {
          q: "¿Qué lugares podemos visitar en un día?",
          a: `Tú eliges. Las paradas más comunes son los puentes colgantes, la catarata de La Fortuna, una caminata al Volcán Arenal, un canopy, un tour de chocolate y café y las aguas termales. Dos o tres actividades y el almuerzo suelen llenar las ${LF.hours.min} a ${LF.hours.max} horas. Cuéntanos tu plan al reservar y confirmamos contigo el orden de las paradas.`,
        },
        {
          q: "¿Las actividades las reservan ustedes o nosotros?",
          a: "Como prefieras. Te las reservamos nosotros, o las reservas tú y te llevamos de una a otra. En los dos casos las entradas se pagan en cada lugar.",
        },
        ...LF_DAY_FAQ_ES,
        DEADLINE_FAQ_ES,
        CANCEL_FAQ_ES,
      ],
    },
    more: {
      heading: "Más de Ruta Pacifico",
      other: `¿También vas a las playas de Guanacaste? Un día completo en Las Catalinas con la van y su chofer cuesta ${LC_PRICE}.`,
      otherCta: "Día en Las Catalinas",
      shuttles: "¿Necesitas el traslado hacia o desde La Fortuna? Shuttles privados con precio fijo por vehículo.",
      shuttlesCta: "Shuttles privados",
      refund: "Política de reembolso",
    },
    jsonLd: {
      serviceName: "Van privada con chofer por un día en La Fortuna",
      serviceType: "Chofer privado por el día",
      area: "La Fortuna, Alajuela, Costa Rica",
      offer: `Van con chofer por el día, de 1 a ${MAX} pasajeros`,
      offerGuide: `Van con un conductor con conocimientos naturalistas por el día, de 1 a ${MAX} pasajeros`,
      breadcrumbHome: "Inicio",
      breadcrumb: "Chofer privado en La Fortuna",
    },
  },
});

export const LAS_CATALINAS_PAGE = defineCopy<DayServicePageCopy>({
  en: {
    metaTitle: `Las Catalinas Day Trip with a Private Van and Driver: ${LC_PRICE}`,
    metaDescription: `A full day at Las Catalinas with a private van and driver: ${LC_PRICE} for 1 to ${MAX} passengers. Hotel pickup ${LC_BETWEEN_EN}, back after the sunset.`,
    keywords: [
      "Las Catalinas day trip",
      "Las Catalinas from Tamarindo",
      "private driver Las Catalinas",
      "Las Catalinas transportation",
      "Guanacaste private driver for a day",
    ],
    hero: {
      eyebrow: "Guanacaste · Las Catalinas",
      title: "A day at Las Catalinas with your own van and driver",
      subtitle: `${LC_PRICE} for the day · 1 to ${MAX} passengers · hotel pickup and return`,
      imageAlt: "Sunset on a Guanacaste beach, Costa Rica",
    },
    answer: {
      heading: "How much is a day trip to Las Catalinas with a private driver?",
      body: `A full day at Las Catalinas with a private van and driver costs ${LC_PRICE} for 1 to ${MAX} passengers. We pick you up at your hotel ${LC_BETWEEN_EN}, you spend the day in town at your own pace and stay for the sunset, and the van leaves Las Catalinas at ${LC_RETURN_EN} to take you back to your hotel. Meals, rentals and activities are not included.`,
    },
    included: {
      heading: "Included",
      items: [
        `A private van for your group only (${VEHICLE_NAME}, 1 to ${MAX} passengers), with air conditioning.`,
        "A bilingual driver, with the van at your service for the day.",
        "Pickup at your hotel and the ride back to the same hotel.",
        "Fuel and 13% VAT.",
      ],
    },
    notIncluded: {
      heading: "Not included",
      items: [
        "Meals and drinks.",
        "Rentals and activities in town.",
        "Anything you buy in Las Catalinas.",
        CHILD_SEATS.en.dayNotIncluded,
      ],
    },
    bookCta: "Book your day",
    how: {
      heading: "How the day goes",
      steps: [
        `Book the day online by ${CUTOFF_EN} (Costa Rica time) the day before.`,
        `Choose your pickup time: ${LC_TIMES_EN}.`,
        "Your driver picks you up at your hotel and drives you to Las Catalinas.",
        "You spend the day in a car-free beach town: Playa Danta, restaurants, shops and trails, at your own pace.",
        `You stay for the sunset. The van leaves Las Catalinas at ${LC_RETURN_EN} and takes you back to your hotel.`,
      ],
    },
    facts: {
      heading: "The facts at a glance",
      caption: "Full day at Las Catalinas with a private van and driver: price, times and pickup areas",
      detail: "Detail",
      value: "What you get",
      rows: [
        { label: `Price, 1 to ${MAX} passengers`, value: `${LC_PRICE} per day, per vehicle` },
        { label: "Hotel pickup", value: LC_TIMES_EN },
        { label: "Return", value: `The van leaves Las Catalinas at ${LC_RETURN_EN}` },
        { label: "Pickup areas", value: LC_ZONES_EN },
        { label: "Vehicle", value: `${VEHICLE_NAME}, private, 1 to ${MAX} passengers` },
        { label: "Included", value: "Van, driver, fuel, 13% VAT, hotel pickup and return" },
        { label: "Not included", value: "Meals, rentals and activities" },
        { label: "Booking deadline", value: `${CUTOFF_EN === "noon" ? "Noon" : CUTOFF_EN} (Costa Rica time) the day before` },
        { label: `${GROUP} or more passengers`, value: `Price on WhatsApp ${WHATSAPP_DISPLAY}` },
      ],
    },
    book: {
      heading: "Book your day at Las Catalinas",
      intro: `Choose the day, your area and the pickup time. You pay ${LC_PRICE} by card on the next page, and the day is confirmed once the payment is approved.`,
    },
    whatsapp: { line: `${GROUP} or more passengers, or a question about the day?`, cta: "Write to us on WhatsApp" },
    faq: {
      heading: "Frequently asked questions",
      items: [
        {
          q: "How much is a day trip to Las Catalinas with a private driver?",
          a: `${LC_PRICE} for the van and its driver for the day, for 1 to ${MAX} passengers. It is a price per vehicle, not per person, with the hotel pickup, the ride back, fuel and 13% VAT included. For ${GROUP} or more passengers we quote a larger vehicle on WhatsApp ${WHATSAPP_DISPLAY}.`,
        },
        {
          q: "Where do you pick up for the Las Catalinas day?",
          a: `At your hotel or rental in ${LC_ZONES_EN}. Staying somewhere else in Guanacaste? Write to us on WhatsApp ${WHATSAPP_DISPLAY} for a price.`,
        },
        {
          q: "What time is the pickup, and when do we come back?",
          a: `You choose the pickup: ${LC_TIMES_EN}. The van leaves Las Catalinas at ${LC_RETURN_EN}, after the sunset, and takes you back to your hotel.`,
        },
        {
          q: "What is there to do in Las Catalinas, and what is not included?",
          a: "Las Catalinas is a car-free beach town: Playa Danta, restaurants, shops and trails, all on foot. You spend the day at your own pace. Meals, rentals and activities are paid there and are not part of the price.",
        },
        DEADLINE_FAQ_EN,
        CANCEL_FAQ_EN,
      ],
    },
    more: {
      heading: "More from Ruta Pacifico",
      other: `Going to La Fortuna on this trip? A van and its driver for a full day there is ${LF_PRICE}.`,
      otherCta: "Private driver in La Fortuna",
      shuttles: "Need a ride between beaches or to the airport? Private shuttles at a fixed price per vehicle.",
      shuttlesCta: "Private shuttles",
      refund: "Refund policy",
    },
    jsonLd: {
      serviceName: "Full day at Las Catalinas with a private van and driver",
      serviceType: "Private day trip transportation",
      area: "Guanacaste, Costa Rica",
      offer: `Van and driver for the day, 1 to ${MAX} passengers`,
      breadcrumbHome: "Home",
      breadcrumb: "Las Catalinas day trip",
    },
  },
  es: {
    metaTitle: `Día en Las Catalinas con van privada y chofer: ${LC_PRICE}`,
    metaDescription: `Un día completo en Las Catalinas con van privada y chofer: ${LC_PRICE} de 1 a ${MAX} pasajeros. Recogida en tu hotel ${LC_BETWEEN_ES}, regreso después del atardecer.`,
    keywords: [
      "día en Las Catalinas",
      "Las Catalinas desde Tamarindo",
      "chofer privado Las Catalinas",
      "transporte a Las Catalinas",
      "chofer privado por un día en Guanacaste",
    ],
    hero: {
      eyebrow: "Guanacaste · Las Catalinas",
      title: "Un día en Las Catalinas con tu propia van y chofer",
      subtitle: `${LC_PRICE} por el día · de 1 a ${MAX} pasajeros · recogida y regreso a tu hotel`,
      imageAlt: "Atardecer en una playa de Guanacaste, Costa Rica",
    },
    answer: {
      heading: "¿Cuánto cuesta un día en Las Catalinas con chofer privado?",
      body: `Un día completo en Las Catalinas con van privada y chofer cuesta ${LC_PRICE} de 1 a ${MAX} pasajeros. Te recogemos en tu hotel ${LC_BETWEEN_ES}, pasas el día en el pueblo a tu ritmo y te quedas al atardecer, y la van sale de Las Catalinas a las ${LC_RETURN_ES} para llevarte de regreso a tu hotel. Las comidas, los alquileres y las actividades no están incluidos.`,
    },
    included: {
      heading: "Incluye",
      items: [
        `Una van privada solo para tu grupo (${VEHICLE_NAME}, de 1 a ${MAX} pasajeros), con aire acondicionado.`,
        "Un chofer bilingüe, con la van a tu disposición durante el día.",
        "Recogida en tu hotel y regreso al mismo hotel.",
        "Combustible y 13% de IVA.",
      ],
    },
    notIncluded: {
      heading: "No incluye",
      items: [
        "Comidas y bebidas.",
        "Alquileres y actividades en el pueblo.",
        "Lo que compres en Las Catalinas.",
        CHILD_SEATS.es.dayNotIncluded,
      ],
    },
    bookCta: "Reservar mi día",
    how: {
      heading: "Cómo es el día",
      steps: [
        `Reserva el día en línea antes ${CUTOFF_ES} (hora de Costa Rica) del día anterior.`,
        `Elige tu hora de recogida: ${LC_TIMES_ES}`,
        "Tu chofer te recoge en tu hotel y te lleva a Las Catalinas.",
        "Pasas el día en un pueblo de playa sin carros: Playa Danta, restaurantes, tiendas y senderos, a tu ritmo.",
        `Te quedas al atardecer. La van sale de Las Catalinas a las ${LC_RETURN_ES} y te lleva de regreso a tu hotel.`,
      ],
    },
    facts: {
      heading: "Los datos, de un vistazo",
      caption: "Día completo en Las Catalinas con van privada y chofer: precio, horarios y zonas de recogida",
      detail: "Dato",
      value: "Lo que recibes",
      rows: [
        { label: `Precio, de 1 a ${MAX} pasajeros`, value: `${LC_PRICE} por día, por vehículo` },
        { label: "Recogida en el hotel", value: LC_TIMES_ES },
        { label: "Regreso", value: `La van sale de Las Catalinas a las ${LC_RETURN_ES}` },
        { label: "Zonas de recogida", value: LC_ZONES_ES },
        { label: "Vehículo", value: `${VEHICLE_NAME}, privada, de 1 a ${MAX} pasajeros` },
        { label: "Incluye", value: "Van, chofer, combustible, 13% de IVA, recogida y regreso al hotel" },
        { label: "No incluye", value: "Comidas, alquileres y actividades" },
        { label: "Límite para reservar", value: `Antes ${CUTOFF_ES} (hora de Costa Rica) del día anterior` },
        { label: `${GROUP} pasajeros o más`, value: `Precio por WhatsApp ${WHATSAPP_DISPLAY}` },
      ],
    },
    book: {
      heading: "Reserva tu día en Las Catalinas",
      intro: `Elige el día, tu zona y la hora de recogida. Pagas ${LC_PRICE} con tarjeta en la página siguiente, y el día queda confirmado cuando se aprueba el pago.`,
    },
    whatsapp: { line: `¿${GROUP} pasajeros o más, o una duda sobre el día?`, cta: "Escríbenos por WhatsApp" },
    faq: {
      heading: "Preguntas frecuentes",
      items: [
        {
          q: "¿Cuánto cuesta un día en Las Catalinas con chofer privado?",
          a: `${LC_PRICE} por la van con su chofer por el día, de 1 a ${MAX} pasajeros. Es un precio por vehículo, no por persona, con la recogida en tu hotel, el regreso, el combustible y el 13% de IVA incluidos. Si son ${GROUP} pasajeros o más, te cotizamos un vehículo más grande por WhatsApp al ${WHATSAPP_DISPLAY}.`,
        },
        {
          q: "¿Dónde recogen para el día en Las Catalinas?",
          a: `En tu hotel o casa de alquiler en ${LC_ZONES_ES}. ¿Te hospedas en otra parte de Guanacaste? Escríbenos por WhatsApp al ${WHATSAPP_DISPLAY} y te damos el precio.`,
        },
        {
          q: "¿A qué hora es la recogida y a qué hora regresamos?",
          a: `Tú eliges la recogida: ${LC_TIMES_ES} La van sale de Las Catalinas a las ${LC_RETURN_ES}, después del atardecer, y te lleva de regreso a tu hotel.`,
        },
        {
          q: "¿Qué hay para hacer en Las Catalinas y qué no está incluido?",
          a: "Las Catalinas es un pueblo de playa sin carros: Playa Danta, restaurantes, tiendas y senderos, todo a pie. Pasas el día a tu ritmo. Las comidas, los alquileres y las actividades se pagan allá y no forman parte del precio.",
        },
        DEADLINE_FAQ_ES,
        CANCEL_FAQ_ES,
      ],
    },
    more: {
      heading: "Más de Ruta Pacifico",
      other: `¿Vas a La Fortuna en este viaje? Una van con su chofer por un día completo allá cuesta ${LF_PRICE}.`,
      otherCta: "Chofer privado en La Fortuna",
      shuttles: "¿Necesitas un traslado entre playas o al aeropuerto? Shuttles privados con precio fijo por vehículo.",
      shuttlesCta: "Shuttles privados",
      refund: "Política de reembolso",
    },
    jsonLd: {
      serviceName: "Día completo en Las Catalinas con van privada y chofer",
      serviceType: "Transporte privado para paseo de un día",
      area: "Guanacaste, Costa Rica",
      offer: `Van con chofer por el día, de 1 a ${MAX} pasajeros`,
      breadcrumbHome: "Inicio",
      breadcrumb: "Día en Las Catalinas",
    },
  },
});

// ── The block that links to the two days from the rest of the site ─────────

/**
 * "Need the van for the whole day?": the two day services as linked cards,
 * shown on the home page, the price list, the FAQ page and the transfer
 * routes that start or end where a day is sold
 * (src/components/DayServicesTeaser.tsx).
 */
export const DAY_SERVICES_TEASER = defineCopy({
  en: {
    heading: "Need the van for the whole day?",
    intro: "Besides the transfers, you can book the van and its driver for a full day, at a fixed price per vehicle.",
    cards: {
      "la-fortuna-driver": {
        title: "Private driver for a day in La Fortuna",
        price: `${LF_PRICE} per van · 1 to ${MAX} passengers · ${HOURS_EN}`,
        body: `You choose the stops and the driver waits at each one. With a driver with naturalist knowledge for the whole day: ${LF_WITH_GUIDE}.`,
        cta: "See the day in La Fortuna",
      },
      "las-catalinas-day": {
        title: "Full day at Las Catalinas",
        price: `${LC_PRICE} per van · 1 to ${MAX} passengers`,
        body: `Pickup at your hotel ${LC_BETWEEN_EN}. The van leaves Las Catalinas at ${LC_RETURN_EN}, after the sunset, and takes you back.`,
        cta: "See the day at Las Catalinas",
      },
    },
  },
  es: {
    heading: "¿Necesitas la van todo el día?",
    intro: "Además de los traslados, puedes reservar la van con su chofer por un día completo, a precio fijo por vehículo.",
    cards: {
      "la-fortuna-driver": {
        title: "Chofer privado por un día en La Fortuna",
        price: `${LF_PRICE} por van · de 1 a ${MAX} pasajeros · ${HOURS_ES}`,
        body: `Tú eliges las paradas y el chofer te espera en cada una. Con un conductor con conocimientos naturalistas todo el día: ${LF_WITH_GUIDE}.`,
        cta: "Ver el día en La Fortuna",
      },
      "las-catalinas-day": {
        title: "Día completo en Las Catalinas",
        price: `${LC_PRICE} por van · de 1 a ${MAX} pasajeros`,
        body: `Recogida en tu hotel ${LC_BETWEEN_ES}; la van sale de Las Catalinas a las ${LC_RETURN_ES}, después del atardecer, y te lleva de regreso.`,
        cta: "Ver el día en Las Catalinas",
      },
    },
  },
});
