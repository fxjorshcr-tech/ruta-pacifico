import { INTL_LOCALE, type Locale } from "@/lib/i18n";

export interface TripItem {
  id: string; // unique per cart item
  from: string;
  to: string;
  duracion: string | null;
  date: string;
  time: string;
  adults: number;
  children: number;
  flight?: string;
  pickup: string;
  dropoff: string;
  /** Per-shuttle special requests (child seats, extra stop, luggage…). */
  notes?: string;
  vehicleKey: "staria" | "hiace" | "maxus";
  vehicleName: string;
  vehiclePax: string;
  price: number;
  isAirportPickup: boolean;
  /**
   * Set when the item is a full-day service (src/lib/dayServices.ts) instead
   * of a transfer: `to` holds the service name, `pickup` and `dropoff` the
   * hotel, and `duracion` a "full day" text rather than a drive time.
   */
  dayService?: "la-fortuna-driver" | "las-catalinas-day";
}

/**
 * The duration as shown next to a trip: "~3 H" for a transfer (a drive time,
 * so "about"), the text as it is for a day service ("Full day, 8 to 10 hours").
 */
export function tripDurationLabel(trip: Pick<TripItem, "duracion" | "dayService">): string {
  if (!trip.duracion) return "";
  return trip.dayService ? trip.duracion : `~${trip.duracion}`;
}

export interface Booking {
  // Route
  from: string;
  to: string;
  duracion: string | null;

  // Trip
  date: string;
  time: string;
  adults: number;
  children: number;
  flight?: string;
  pickup: string;
  dropoff: string;

  // Vehicle
  vehicleKey: "staria" | "hiace" | "maxus";
  vehicleName: string;
  vehiclePax: string;
  price: number;

  // Customer
  name: string;
  email: string;
  phone: string;

  // Meta
  isAirportPickup: boolean;
  confirmationCode: string;
  createdAt: string;
}

export const BOOKING_STORAGE_KEY = "rp_booking";
export const CART_STORAGE_KEY = "rp_cart";

export function generateTripId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function getCart(): TripItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCart(items: TripItem[]): void {
  try {
    sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // sessionStorage disabled
  }
}

export function addToCart(item: TripItem): TripItem[] {
  const cart = getCart();
  cart.push(item);
  saveCart(cart);
  return cart;
}

export function removeFromCart(id: string): TripItem[] {
  const cart = getCart().filter((item) => item.id !== id);
  saveCart(cart);
  return cart;
}

export function getCartTotal(items: TripItem[]): number {
  return items.reduce((sum, item) => sum + item.price, 0);
}

export function generateConfirmationCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `RP-${code}`;
}

/** "Thursday, September 17, 2026" / "jueves, 17 de septiembre de 2026". */
export function formatDate(isoDate: string, locale: Locale = "en"): string {
  if (!isoDate) return "";
  const d = new Date(isoDate + "T00:00:00");
  return d.toLocaleDateString(INTL_LOCALE[locale], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** "2:30 PM" / "2:30 p. m.". */
export function formatTime(isoTime: string, locale: Locale = "en"): string {
  if (!isoTime) return "";
  const [h, m] = isoTime.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m);
  return d.toLocaleTimeString(INTL_LOCALE[locale], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
