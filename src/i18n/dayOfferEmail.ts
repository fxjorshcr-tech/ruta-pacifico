import { defineCopy } from "@/lib/i18n";
import {
  DAY_SERVICE_VEHICLE,
  LA_FORTUNA_DRIVER as LF,
  LAS_CATALINAS_DAY as LC,
  dayServicePrice,
  formatClock,
  type PickupZone,
} from "@/lib/dayServices";
import { LC_BETWEEN_EN, LC_BETWEEN_ES } from "@/i18n/dayServices";

/**
 * The email sent the day after a booking (src/lib/dayOfferEmail.ts): one
 * card per full-day service that fits the customer's trip. Plain text: the
 * renderer escapes it. Every figure comes from src/lib/dayServices.ts.
 */

const usd = (n: number) => `US$${n}`;
const LF_PRICE = usd(LF.price);
const LF_WITH_GUIDE = usd(dayServicePrice("la-fortuna-driver", true));
const LC_PRICE = usd(LC.price);
const MAX = DAY_SERVICE_VEHICLE.maxPax;
const GROUP = MAX + 1;

export const DAY_OFFER_EMAIL = defineCopy({
  en: {
    subject: {
      fortuna: "A van and driver for your day in La Fortuna",
      catalinas: "A day at Las Catalinas with your own van and driver",
      both: "Two day trips with your own van and driver",
    },
    preheader: {
      fortuna: `${LF_PRICE} for the day, up to ${MAX} people. You choose the stops.`,
      catalinas: `${LC_PRICE} for the day, up to ${MAX} people. Hotel pickup, back after the sunset.`,
      both: `La Fortuna ${LF_PRICE} · Las Catalinas ${LC_PRICE}, each for up to ${MAX} people.`,
    },
    hello: (name: string) => `¡Pura vida, ${name}!`,
    intro: {
      fortuna: "For one of your days in La Fortuna you can have a van and its driver from morning to evening:",
      catalinas: "For one of your beach days in Guanacaste, here is a day at Las Catalinas with the van at your service:",
      both: "Two full days you can add to your trip, each with a van and its driver for your group only:",
    },
    fortuna: {
      title: "Private van and driver for the day · La Fortuna",
      line: `${LF_PRICE} for the day · up to ${MAX} people · ${LF.hours.min} to ${LF.hours.max} hours`,
      bullets: [
        "You choose the stops: hanging bridges, La Fortuna Waterfall, an Arenal Volcano hike, zip line, a chocolate and coffee tour, hot springs.",
        "We book the activities for you, or you book your own and we drive you between them. Entrance fees are paid at each place.",
        `With a driver with naturalist knowledge for the whole day: ${LF_WITH_GUIDE}.`,
      ],
      button: "Choose your day",
      imageAlt: "Arenal Volcano above the rainforest",
    },
    catalinas: {
      title: "Full day at Las Catalinas",
      line: `${LC_PRICE} for the day · up to ${MAX} people · van and driver all day`,
      /** The first bullet names where the customer is staying, when the booking says it. */
      pickup: (zone: PickupZone | null) =>
        !zone
          ? `Pickup at your hotel ${LC_BETWEEN_EN}.`
          : zone.isHotel
            ? `Pickup at the ${zone.short} ${LC_BETWEEN_EN}.`
            : `Pickup at your hotel in ${zone.short} ${LC_BETWEEN_EN}.`,
      bullets: [
        "A car-free beach town: Playa Danta, restaurants, shops and trails, at your own pace.",
        `You stay for the sunset and the van takes you back at ${formatClock(LC.returnTime, "en")}.`,
      ],
      button: "Choose your day",
      imageAlt: "Sunset on a Guanacaste beach",
    },
    terms:
      "Days are booked by noon (Costa Rica time) of the day before. Final price per vehicle, taxes included; meals and entrance fees are not.",
    /** Shown while the site is not charging cards (src/lib/paymentMode.ts): the booking comes in and the payment link is sent by hand. */
    payByLink:
      "Choose your day on our site and we email you the secure payment link. If you prefer, message me on WhatsApp and I book it for you.",
    whatsapp: `Questions, or a group of ${GROUP} or more? Write me on WhatsApp:`,
    whatsappText: (code: string) => `Hi Jorge! I have a question about a day with the van. My booking is ${code}.`,
    signOff: "Jorge, Ruta Pacifico",
    why: (code: string) => `We send this once, because you booked with us (booking ${code}).`,
    footer: "Ruta Pacifico · Private shuttles in Guanacaste · ICT licence #4121-2025",
  },
  es: {
    subject: {
      fortuna: "Una van con chofer para tu día en La Fortuna",
      catalinas: "Un día en Las Catalinas con tu propia van y chofer",
      both: "Dos paseos de día completo con tu propia van y chofer",
    },
    preheader: {
      fortuna: `${LF_PRICE} por el día, hasta ${MAX} personas. Tú eliges las paradas.`,
      catalinas: `${LC_PRICE} por el día, hasta ${MAX} personas. Recogida en tu hotel y regreso después del atardecer.`,
      both: `La Fortuna ${LF_PRICE} · Las Catalinas ${LC_PRICE}, cada uno para hasta ${MAX} personas.`,
    },
    hello: (name: string) => `¡Pura vida, ${name}!`,
    intro: {
      fortuna: "Para uno de tus días en La Fortuna puedes tener una van con su chofer de la mañana a la tarde:",
      catalinas: "Para uno de tus días de playa en Guanacaste, aquí tienes un día en Las Catalinas con la van a tu disposición:",
      both: "Dos días completos que puedes sumar a tu viaje, cada uno con una van y su chofer solo para tu grupo:",
    },
    fortuna: {
      title: "Van privada con chofer por el día · La Fortuna",
      line: `${LF_PRICE} por el día · hasta ${MAX} personas · de ${LF.hours.min} a ${LF.hours.max} horas`,
      bullets: [
        "Tú eliges las paradas: puentes colgantes, la catarata de La Fortuna, caminata al Volcán Arenal, canopy, tour de chocolate y café, aguas termales.",
        "Te reservamos las actividades, o las reservas tú y nosotros te llevamos de una a otra. Las entradas se pagan en cada lugar.",
        `Con un conductor con conocimientos naturalistas todo el día: ${LF_WITH_GUIDE}.`,
      ],
      button: "Elegir mi día",
      imageAlt: "El Volcán Arenal sobre el bosque lluvioso",
    },
    catalinas: {
      title: "Día completo en Las Catalinas",
      line: `${LC_PRICE} por el día · hasta ${MAX} personas · van y chofer todo el día`,
      pickup: (zone: PickupZone | null) =>
        !zone
          ? `Te recogemos en tu hotel ${LC_BETWEEN_ES}`
          : zone.isHotel
            ? `Te recogemos en el ${zone.short} ${LC_BETWEEN_ES}`
            : `Te recogemos en tu hotel en ${zone.short} ${LC_BETWEEN_ES}`,
      bullets: [
        "Un pueblo de playa sin carros: Playa Danta, restaurantes, tiendas y senderos, a tu ritmo.",
        `Te quedas al atardecer y la van te lleva de regreso a las ${formatClock(LC.returnTime, "es")}`,
      ],
      button: "Elegir mi día",
      imageAlt: "Atardecer en una playa de Guanacaste",
    },
    terms:
      "Los días se reservan antes del mediodía (hora de Costa Rica) del día anterior. Precio final por vehículo, con impuestos incluidos; comidas y entradas aparte.",
    payByLink:
      "Elige tu día en nuestro sitio y te enviamos por correo el enlace de pago seguro. Si prefieres, escríbeme por WhatsApp y lo reservo por ti.",
    whatsapp: `¿Dudas, o son ${GROUP} personas o más? Escríbeme por WhatsApp:`,
    whatsappText: (code: string) => `¡Hola, Jorge! Tengo una consulta sobre un día con la van. Mi reserva es ${code}.`,
    signOff: "Jorge, Ruta Pacifico",
    why: (code: string) => `Te lo enviamos una sola vez, porque reservaste con nosotros (reserva ${code}).`,
    footer: "Ruta Pacifico · Shuttles privados en Guanacaste · Licencia ICT #4121-2025",
  },
});
