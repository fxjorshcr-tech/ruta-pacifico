/**
 * A route point renamed in the shared `routes` table keeps the slug of its
 * first name, so its route pages and its destination page stay at the same
 * address (and `destinations_ruta_pacifico.slug` still finds it).
 */
const KEPT_SLUGS: Record<string, string> = {
  "JW Marriott Guanacaste (Hacienda Pinilla)": "jw-marriott-guanacaste",
};

export function toSlug(text: string): string {
  const kept = KEPT_SLUGS[text.trim()];
  if (kept) return kept;
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function routeSlug(origen: string, destino: string): string {
  return `${toSlug(origen)}-to-${toSlug(destino)}`;
}

export function isAirportOrigin(origen: string): boolean {
  const o = origen.toUpperCase();
  return o.includes("LIR") || o.includes("SJO") || o.includes("AIRPORT");
}
