import type { TripItem } from "@/lib/booking";
import { withCleanChildSeats } from "@/lib/childSeats";
import { bookingTotal, withOfferedStops } from "@/lib/lunchStop";
import { isSamePlace } from "@/lib/placeNames";
import { getRoutes, type Route } from "@/lib/routes";
import { getTier, isVehicleKey } from "@/lib/vehicles";

/**
 * Re-price a cart on the server before any money moves.
 *
 * The browser builds each TripItem from a route page, so `from` / `to` are the
 * route's `origen` / `destino` verbatim and `vehicleKey` picks the tier. The
 * price the browser sends is only ever used for display; the amount we charge
 * is looked up again here in the shared `routes` table.
 *
 * Paid stops (src/lib/lunchStop.ts) follow the same rule: the browser only
 * says which transfers carry one. A stop asked for on a route that does not
 * offer it is dropped here, and what the stops cost (US$45 per lunch stop,
 * free with 3 or more transfers) is added to the
 * total from that file, never from the request.
 *
 * Child seats (src/lib/childSeats.ts) too: the browser only says how many of
 * each kind. The request is cleaned here (whole numbers, never more seats
 * than children) and its charge is added from that file.
 */
export type RepriceResult =
  | { ok: true; trips: TripItem[]; total: number; adjusted: boolean }
  | { ok: false; error: string };

/** A cart saved before a route point was renamed still finds its route. */
function findRoute(routes: Route[], from: string, to: string): Route | undefined {
  return routes.find((r) => isSamePlace(r.origen, from) && isSamePlace(r.destino, to));
}

export async function repriceTrips(trips: TripItem[]): Promise<RepriceResult> {
  const routes = await getRoutes();
  if (routes.length === 0) {
    return { ok: false, error: "Price list unavailable right now. Please try again in a moment." };
  }

  const repriced: TripItem[] = [];
  let adjusted = false;

  for (const trip of trips) {
    const route = findRoute(routes, trip.from, trip.to);
    if (!route) {
      return { ok: false, error: `Route ${trip.from} → ${trip.to} is not available for online booking.` };
    }
    if (!isVehicleKey(trip.vehicleKey)) {
      return { ok: false, error: `Vehicle not available for ${trip.from} → ${trip.to}.` };
    }
    const tier = getTier(trip.vehicleKey);
    const price = route[tier.priceField];
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
      return { ok: false, error: `${tier.name} is not offered on ${trip.from} → ${trip.to}.` };
    }
    if (Math.round(price * 100) !== Math.round(Number(trip.price) * 100)) adjusted = true;
    repriced.push(
      withCleanChildSeats(
        withOfferedStops({
          ...trip,
          // The names the table uses today, even when the cart carried an older one.
          from: route.origen,
          to: route.destino,
          price,
          duracion: trip.duracion ?? route.duracion ?? null,
        }),
      ),
    );
  }

  // Route prices plus the stops, counted over the whole booking (the lunch
  // stop is free once the booking has 3 transfers or more), plus the child
  // seats of each trip.
  const total = bookingTotal(repriced);
  return { ok: true, trips: repriced, total, adjusted };
}
