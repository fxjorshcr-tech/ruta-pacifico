import { defineCopy } from "@/lib/i18n";

/**
 * The email sent the day after a paid one-way booking
 * (src/lib/returnOfferEmail.ts): the same route in the other direction,
 * priced for the customer's group. Two wordings: "return" when the booked
 * leg ends at a hotel or town (the way back is missing), "arrival" when it
 * ends at an airport (the ride on landing day is missing). Plain text: the
 * renderer escapes it.
 */
export const RETURN_OFFER_EMAIL = defineCopy({
  en: {
    subject: {
      return: (place: string) => `Your way back from ${place}?`,
      arrival: (place: string) => `Your ride from ${place} when you land?`,
    },
    /** How an airport reads in a subject line. */
    airport: { lir: "Liberia Airport", sjo: "San José Airport" },
    preheader: {
      return: "The same private van, at its fixed price, ready to book.",
      arrival: "The same private van waiting for you at arrivals, at its fixed price.",
    },
    title: {
      return: "Is your way back sorted?",
      arrival: "Is your arrival ride sorted?",
    },
    hello: (name: string) => `¡Pura vida, ${name}!`,
    intro: {
      return: (route: string, date: string) =>
        `Your shuttle ${route} on ${date} is confirmed. If you still need the way back, here it is at its fixed price, ready to book:`,
      arrival: (route: string, date: string) =>
        `Your shuttle ${route} on ${date} is confirmed. If you still need the ride on the day you land, here it is at its fixed price, ready to book:`,
    },
    booked: "Booked",
    price: (price: string, pax: number) =>
      pax === 1 ? `${price} in total, private van` : `${price} in total for your group of ${pax}`,
    drive: (time: string) => `Drive time: ${time}`,
    button: {
      return: "Book the way back",
      arrival: "Book the arrival ride",
    },
    perks: [
      "The same private van and service, just your group.",
      "Free changes up to 48 hours before pickup.",
      "Flight tracking on airport pickups.",
    ],
    terms: "Final price per vehicle, 13% VAT included. You choose the date and time when you book.",
    /** Shown while the site is not charging cards (src/lib/paymentMode.ts): the booking comes in and the payment link is sent by hand. */
    payByLink:
      "Book it on our site and we email you the secure payment link. If you prefer, message me on WhatsApp and I book it for you.",
    other: "Going somewhere else next? Tell me where and I send you the price:",
    whatsappText: (code: string) => `Hi Jorge! I have booking ${code} and I need another shuttle.`,
    signOff: "Jorge, Ruta Pacifico",
    why: (code: string) => `We send this once, because you booked with us (booking ${code}).`,
    footer: "Ruta Pacifico · Private shuttles in Guanacaste · ICT licence #4121-2025",
  },
  es: {
    subject: {
      return: (place: string) => `¿Y tu regreso desde ${place}?`,
      arrival: (place: string) => `¿Y tu traslado desde ${place} al aterrizar?`,
    },
    airport: { lir: "el aeropuerto de Liberia", sjo: "el aeropuerto de San José" },
    preheader: {
      return: "La misma van privada, con su precio fijo, lista para reservar.",
      arrival: "La misma van privada esperándote en llegadas, con su precio fijo.",
    },
    title: {
      return: "¿Ya tienes resuelto el regreso?",
      arrival: "¿Ya tienes resuelto el traslado de llegada?",
    },
    hello: (name: string) => `¡Pura vida, ${name}!`,
    intro: {
      return: (route: string, date: string) =>
        `Tu shuttle ${route} del ${date} está confirmado. Si todavía te falta el regreso, aquí lo tienes con su precio fijo, listo para reservar:`,
      arrival: (route: string, date: string) =>
        `Tu shuttle ${route} del ${date} está confirmado. Si todavía te falta el traslado del día que aterrizas, aquí lo tienes con su precio fijo, listo para reservar:`,
    },
    booked: "Reservado",
    price: (price: string, pax: number) =>
      pax === 1 ? `${price} en total, van privada` : `${price} en total para tu grupo de ${pax}`,
    drive: (time: string) => `Tiempo de viaje: ${time}`,
    button: {
      return: "Reservar el regreso",
      arrival: "Reservar el traslado de llegada",
    },
    perks: [
      "La misma van privada y el mismo servicio, solo para tu grupo.",
      "Cambios gratis hasta 48 horas antes de la recogida.",
      "Seguimiento de vuelo en las recogidas de aeropuerto.",
    ],
    terms: "Precio final por vehículo, con el 13% de IVA incluido. La fecha y la hora las eliges al reservar.",
    payByLink:
      "Resérvalo en nuestro sitio y te enviamos por correo el enlace de pago seguro. Si prefieres, escríbeme por WhatsApp y lo reservo por ti.",
    other: "¿Después vas a otro lugar? Dime a dónde y te envío el precio:",
    whatsappText: (code: string) => `¡Hola, Jorge! Tengo la reserva ${code} y necesito otro shuttle.`,
    signOff: "Jorge, Ruta Pacifico",
    why: (code: string) => `Te lo enviamos una sola vez, porque reservaste con nosotros (reserva ${code}).`,
    footer: "Ruta Pacifico · Shuttles privados en Guanacaste · Licencia ICT #4121-2025",
  },
});
