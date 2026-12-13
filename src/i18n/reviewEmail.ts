import { defineCopy } from "@/lib/i18n";

/**
 * The review request (src/lib/reviewEmail.ts): one short email after the
 * customer's last service, with a single button to our Google profile. Who
 * gets it and when lives in src/lib/reviewRequest.ts. Plain text: the
 * renderer escapes it. It says nothing we cannot show, asks once and tells
 * the customer how to reach the owner if the ride was not right.
 */
export const REVIEW_EMAIL = defineCopy({
  en: {
    subject: (name: string) => `How was your ride, ${name}?`,
    preheader: "One minute of your time helps a small local company a lot.",
    title: "Thank you for riding with us",
    hello: (name: string) => `¡Pura vida, ${name}!`,
    thanks: {
      airport: "I hope you got home well. Thank you for trusting us with your ride.",
      airportMany: "I hope you got home well. Thank you for trusting us with your rides.",
      other: "Thank you for trusting us with your ride. I hope it was a good part of your trip.",
      otherMany: "Thank you for trusting us with your rides. I hope they were a good part of your trip.",
    },
    cardTitle: { one: "Your ride", many: "Your last ride" },
    labels: { date: "Date", from: "From", to: "To", pickup: "Pickup", service: "Service", driver: "Driver" },
    ask: "Would you leave us a short review on Google? We are a small local company, and other travelers read reviews like yours before they choose who drives them. It takes about a minute.",
    button: "Write a Google review",
    tip: (driver: string | null) =>
      driver
        ? `It helps most if you mention your route and your driver, ${driver}.`
        : "It helps most if you mention your route.",
    notRight: "Was something not right? Reply to this email and tell me. I want to know.",
    signOff: "Thank you. Jorge, Ruta Pacifico",
    once: "We send this once, after your last ride with us.",
    footer: "Ruta Pacifico · Private shuttles in Guanacaste · ICT licence #4121-2025",
  },
  es: {
    subject: (name: string) => `¿Cómo estuvo tu viaje, ${name}?`,
    preheader: "Un minuto de tu tiempo ayuda mucho a una empresa local pequeña.",
    title: "Gracias por viajar con nosotros",
    hello: (name: string) => `¡Pura vida, ${name}!`,
    thanks: {
      airport: "Espero que hayas llegado bien a casa. Gracias por confiarnos tu traslado.",
      airportMany: "Espero que hayas llegado bien a casa. Gracias por confiarnos tus traslados.",
      other: "Gracias por confiarnos tu traslado. Espero que haya sido una buena parte de tu viaje.",
      otherMany: "Gracias por confiarnos tus traslados. Espero que hayan sido una buena parte de tu viaje.",
    },
    cardTitle: { one: "Tu traslado", many: "Tu último traslado" },
    labels: { date: "Fecha", from: "Desde", to: "Hasta", pickup: "Recogida", service: "Servicio", driver: "Chofer" },
    ask: "¿Nos dejas una reseña corta en Google? Somos una empresa local pequeña, y otros viajeros leen reseñas como la tuya antes de elegir quién los lleva. Toma cerca de un minuto.",
    button: "Escribir una reseña en Google",
    tip: (driver: string | null) =>
      driver
        ? `Ayuda mucho si mencionas tu ruta y a tu chofer, ${driver}.`
        : "Ayuda mucho si mencionas tu ruta.",
    notRight: "¿Algo no estuvo bien? Responde a este correo y cuéntame. Quiero saberlo.",
    signOff: "Gracias. Jorge, Ruta Pacifico",
    once: "Enviamos este correo una sola vez, después de tu último traslado con nosotros.",
    footer: "Ruta Pacifico · Shuttles privados en Guanacaste · Licencia ICT #4121-2025",
  },
});
