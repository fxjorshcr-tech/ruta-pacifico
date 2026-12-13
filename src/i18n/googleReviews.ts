import { defineCopy } from "@/lib/i18n";

/**
 * The "what travelers say" section (src/components/GoogleReviews.tsx): the
 * reviews Google returns for our Business Profile, shown as their authors
 * wrote them, with the live rating and a way to read them all on Google.
 * Nothing here states a figure: the rating and the count come from Google.
 */
export const GOOGLE_REVIEWS = defineCopy({
  en: {
    title: "What travelers say",
    rating: (value: string, count: number) => `${value} out of 5 from ${count} Google reviews`,
    stars: (n: number) => `${n} out of 5 stars`,
    readAll: (count: number) => `Read all ${count} reviews on Google`,
    readOnGoogle: "Read on Google",
    authorLabel: (name: string) => `${name} on Google Maps (opens in a new tab)`,
    source: "The reviews Google shows first, in Google's order and as their authors wrote them.",
    readReview: (name: string) => `Read the review by ${name} on Google (opens in a new tab)`,
    cta: {
      title: "Rode with us?",
      body: "Tell other travelers how it went. It takes about a minute.",
      button: "Write a review",
    },
  },
  es: {
    title: "Lo que dicen los viajeros",
    rating: (value: string, count: number) => `${value} de 5 en ${count} reseñas de Google`,
    stars: (n: number) => `${n} de 5 estrellas`,
    readAll: (count: number) => `Lee las ${count} reseñas en Google`,
    readOnGoogle: "Leer en Google",
    authorLabel: (name: string) => `${name} en Google Maps (se abre en una pestaña nueva)`,
    source: "Las reseñas que Google muestra primero, en el orden de Google y tal como las escribieron sus autores.",
    readReview: (name: string) => `Leer la reseña de ${name} en Google (se abre en una pestaña nueva)`,
    cta: {
      title: "¿Viajaste con nosotros?",
      body: "Cuéntales a otros viajeros cómo te fue. Toma cerca de un minuto.",
      button: "Escribir una reseña",
    },
  },
});
