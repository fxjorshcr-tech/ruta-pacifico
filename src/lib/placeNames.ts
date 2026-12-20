/**
 * Route points whose name changed in the shared `routes` table.
 *
 * A cart saved in a browser, a pay link or an older booking can still carry
 * the first name. It stands for the same place and the same fare, so every
 * lookup by name goes through here.
 *
 * - 20-12-2026: "JW Marriott (Guanacaste)" became "JW Marriott Guanacaste
 *   (Hacienda Pinilla)", so nobody takes it for the JW Marriott Costa Elena
 *   in La Cruz. Its pages keep their address (src/lib/slug.ts).
 */
const RENAMED: Record<string, string> = {
  "jw marriott (guanacaste)": "JW Marriott Guanacaste (Hacienda Pinilla)",
};

/** The name a route point has today; unchanged when it was never renamed. */
export function currentPlaceName(place: string): string {
  return RENAMED[place.trim().toLowerCase()] ?? place;
}

/** Same route point, whichever of its names each side carries. */
export function isSamePlace(a: string, b: string): boolean {
  return currentPlaceName(a).trim().toLowerCase() === currentPlaceName(b).trim().toLowerCase();
}
