import { defineCopy } from "@/lib/i18n";
import { WHATSAPP_DISPLAY } from "@/lib/contact";

/**
 * The day-before reminder (src/lib/reminderEmail.ts), sent by the
 * /api/cron/booking-reminder cron to every confirmed booking of tomorrow:
 * pickup time and place once more, what to have ready and when the
 * driver's details arrive. "shuttle" wording for a transfer, "day" wording
 * for a full-day service. Plain text: the renderer escapes it. What it
 * promises is what the "step by step" email already promised.
 */
export const REMINDER_EMAIL = defineCopy({
  en: {
    subject: {
      shuttle: (time: string) => `Tomorrow: your shuttle${time ? ` · pickup at ${time}` : ""}`,
      day: (time: string) => `Tomorrow: your day with the van${time ? ` · pickup at ${time}` : ""}`,
    },
    preheader: "Pickup time and place, what to have ready and when your driver's details arrive.",
    title: "Everything is set for tomorrow",
    subtitle: {
      shuttle: "Your private shuttle with Ruta Pacifico",
      day: "Your day with the van and its driver",
    },
    hello: (name: string) => `¡Pura vida, ${name}!`,
    intro: {
      shuttle: "A quick reminder that your shuttle is tomorrow. Here are the details once more and the few things to have ready.",
      shuttles: "A quick reminder that your shuttles are tomorrow. Here are the details once more and the few things to have ready.",
      day: "A quick reminder that your day with the van is tomorrow. Here are the details once more and the few things to have ready.",
    },
    legOf: (n: number, total: number) => `Shuttle ${n} of ${total}`,
    labels: {
      booking: "Booking",
      date: "Date",
      pickupTime: "Pickup time",
      pickup: "Pickup",
      destination: "Destination",
      service: "Service",
      flight: "Flight",
      passengers: "Passengers",
    },
    pax: (n: number) => `${n} passenger${n === 1 ? "" : "s"}`,
    readyTitle: "Have ready",
    ready: [
      "Be at the pickup point 10 minutes before the time above (hotel reception or main entrance).",
      `Keep your phone on with WhatsApp: ${WHATSAPP_DISPLAY} is your contact for anything.`,
      "A few hours before pickup you receive the driver's name, the type of vehicle and the licence plate, by email and WhatsApp.",
    ],
    airportIn:
      "Arriving by plane? We track your flight: if it lands late, your pickup moves with it at no charge, and your driver waits at the arrivals exit with a sign with your name.",
    airportOut:
      "Flying out? For international flights we recommend being at the airport 3 hours before departure. If your flight time changed, tell me today and we adjust the pickup.",
    dayNote: "The van stays with your group for the whole day. Entrance fees and meals are paid at each place.",
    changes: "Is a detail wrong (time, address, flight)? Reply to this email or write me on WhatsApp today and we fix it:",
    whatsappText: (code: string) => `Hi Jorge! It's about my booking ${code} for tomorrow.`,
    signOff: "See you tomorrow. Jorge, Ruta Pacifico",
    footer: "Ruta Pacifico · Private shuttles in Guanacaste · ICT licence #4121-2025",
  },
  es: {
    subject: {
      shuttle: (time: string) => `Mañana: tu shuttle${time ? ` · recogida a las ${time}` : ""}`,
      day: (time: string) => `Mañana: tu día con la van${time ? ` · recogida a las ${time}` : ""}`,
    },
    preheader: "Hora y lugar de recogida, qué tener listo y cuándo llegan los datos de tu chofer.",
    title: "Todo listo para mañana",
    subtitle: {
      shuttle: "Tu shuttle privado con Ruta Pacifico",
      day: "Tu día con la van y su chofer",
    },
    hello: (name: string) => `¡Pura vida, ${name}!`,
    intro: {
      shuttle: "Un recordatorio rápido: tu shuttle es mañana. Aquí van los datos otra vez y lo poco que necesitas tener listo.",
      shuttles: "Un recordatorio rápido: tus shuttles son mañana. Aquí van los datos otra vez y lo poco que necesitas tener listo.",
      day: "Un recordatorio rápido: tu día con la van es mañana. Aquí van los datos otra vez y lo poco que necesitas tener listo.",
    },
    legOf: (n: number, total: number) => `Shuttle ${n} de ${total}`,
    labels: {
      booking: "Reserva",
      date: "Fecha",
      pickupTime: "Hora de recogida",
      pickup: "Recogida",
      destination: "Destino",
      service: "Servicio",
      flight: "Vuelo",
      passengers: "Pasajeros",
    },
    pax: (n: number) => `${n} pasajero${n === 1 ? "" : "s"}`,
    readyTitle: "Ten listo",
    ready: [
      "Estar en el punto de recogida 10 minutos antes de la hora indicada (recepción del hotel o entrada principal).",
      `Tener el teléfono encendido con WhatsApp: ${WHATSAPP_DISPLAY} es tu contacto para todo.`,
      "Unas horas antes de la recogida recibes el nombre del chofer, el tipo de vehículo y la placa, por correo y WhatsApp.",
    ],
    airportIn:
      "¿Llegas en avión? Seguimos tu vuelo: si aterriza tarde, la recogida se mueve con él sin costo, y tu chofer te espera en la salida de llegadas con un rótulo con tu nombre.",
    airportOut:
      "¿Vas a volar? Para vuelos internacionales recomendamos estar en el aeropuerto 3 horas antes de la salida. Si la hora de tu vuelo cambió, dímelo hoy y ajustamos la recogida.",
    dayNote: "La van se queda con tu grupo todo el día. Las entradas y las comidas se pagan en cada lugar.",
    changes: "¿Hay un dato equivocado (hora, dirección, vuelo)? Responde a este correo o escríbeme hoy por WhatsApp y lo corregimos:",
    whatsappText: (code: string) => `¡Hola, Jorge! Es sobre mi reserva ${code} de mañana.`,
    signOff: "Nos vemos mañana. Jorge, Ruta Pacifico",
    footer: "Ruta Pacifico · Shuttles privados en Guanacaste · Licencia ICT #4121-2025",
  },
});
