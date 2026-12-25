"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "@/components/LocaleLink";
import SiteNav from "@/components/SiteNav";
import PhoneInput from "@/components/PhoneInput";
import PowertranzHostedPayment from "@/components/PowertranzHostedPayment";
import TripStops, { LunchStopNotice, StopsReceipt } from "@/components/TripStops";
import TripChildSeats from "@/components/ChildSeats";
import { useLocale } from "@/components/LocaleProvider";
import { localePath } from "@/lib/i18n";
import { useSafeRouter } from "@/lib/safeNavigation";
import { CHECKOUT } from "@/i18n/checkout";
import { isPickupDateAllowed } from "@/lib/leadTime";
import { isPeakCapacityBlocked, peakCapacityCopy } from "@/lib/peakCapacity";
import { closedDayCopy, isClosedDayBlocked } from "@/lib/closedDay";
import { getTier, isVehicleKey, vehicleTierCopy } from "@/lib/vehicles";
import {
  BOOKING_STORAGE_KEY,
  CART_STORAGE_KEY,
  getCartTotal,
  generateConfirmationCode,
  formatDate,
  formatTime,
  setTripChildSeats,
  setTripStop,
  tripDurationLabel,
  type TripItem,
} from "@/lib/booking";

const HERO_URL =
  "https://mmlbslwljvmscbgsqkkq.supabase.co/storage/v1/object/public/Ruta%20Pacifico/hero-ruta-pacifico.webp";

// Card payments at checkout (BAC Credomatic via Powertranz). Off → the site
// keeps the "confirm now, we email the payment link" flow untouched. The
// switch lives in src/lib/paymentMode.ts. A pay-by-link visit (?pay=) still
// opens the card step: while payments are paused /api/powertranz/start
// answers "not available" and the step offers the payment link by email.
import { CARD_PAYMENTS_ENABLED } from "@/lib/paymentMode";

interface CardStep {
  bookingId: string;
  total: number;
  confirmationCode: string;
}

function subscribeCart(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("rp-cart-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("rp-cart-change", callback);
  };
}

function getCartSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return window.sessionStorage.getItem(CART_STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function getCartServerSnapshot(): string | null {
  return null;
}

export default function CheckoutPage() {
  const router = useSafeRouter();
  const locale = useLocale();
  const t = CHECKOUT[locale];

  const raw = useSyncExternalStore(
    subscribeCart,
    getCartSnapshot,
    getCartServerSnapshot
  );

  const cart = useMemo<TripItem[]>(() => {
    if (!raw) return [];
    try {
      return JSON.parse(raw) as TripItem[];
    } catch {
      return [];
    }
  }, [raw]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Card flow: set once the booking is saved server-side; shows the Powertranz step.
  const [cardStep, setCardStep] = useState<CardStep | null>(null);
  // Pay-by-link: /private-shuttle/checkout?pay=<booking id> reopens a saved
  // booking (payment reminder, "pay later" follow-up) straight at the card
  // step, with the trips the server has instead of the browser's cart.
  const [resume, setResume] = useState<{ loading: boolean; trips: TripItem[] } | null>(null);

  const trips = resume ? resume.trips : cart;
  // Route prices plus the paid stops (src/lib/lunchStop.ts) and the child
  // seats (src/lib/childSeats.ts). Once the booking is saved, the figure is
  // the one the server worked out: what the card step charges.
  const total = cardStep ? cardStep.total : getCartTotal(trips);
  // The stops can change until the booking is saved; a saved booking (the
  // card step, a pay-by-link visit) only lists the ones it has.
  const stopsEditable = !resume && !cardStep && !submitting;
  // Same for the child seats; while the booking is being sent their picker
  // stays in place, switched off.
  const seatsEditable = !resume && !cardStep;
  // A full-day service reads as "your day": no luggage or courtesy-stop lines.
  const isDay = trips.length > 0 && trips.every((trip) => trip.dayService);

  useEffect(() => {
    let payId: string | null = null;
    try {
      payId = new URLSearchParams(window.location.search).get("pay");
    } catch {
      payId = null;
    }
    if (!payId) return;
    let cancelled = false;
    setResume({ loading: true, trips: [] });
    (async () => {
      try {
        const res = await fetch(`/api/bookings/resume?id=${encodeURIComponent(payId as string)}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as {
          bookingId: string; confirmationCode: string; name: string; email: string; phone: string | null;
          trips: TripItem[]; total: number; createdAt: string; paid: boolean;
        };
        if (cancelled) return;
        const stored = {
          trips: data.trips, name: data.name, email: data.email, phone: data.phone ?? "",
          total: data.total, confirmationCode: data.confirmationCode, createdAt: data.createdAt,
        };
        try {
          sessionStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify({ ...stored, paid: data.paid }));
        } catch {
          // sessionStorage disabled
        }
        if (data.paid) {
          router.replace(localePath(locale, "/private-shuttle/confirmation?paid=1"));
          return;
        }
        setName(data.name);
        setEmail(data.email);
        setPhone(data.phone ?? "");
        setResume({ loading: false, trips: data.trips });
        setCardStep({ bookingId: data.bookingId, total: data.total, confirmationCode: data.confirmationCode });
      } catch {
        if (!cancelled) setResume(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale, router]);

  // Back button after a card payment: the cart is gone (it was cleared on
  // success) but the paid booking is still in sessionStorage — go to its
  // confirmation instead of showing an empty trip.
  useEffect(() => {
    if (raw === null || cart.length !== 0) return;
    try {
      // A pay-by-link visit decides on its own where to go.
      if (new URLSearchParams(window.location.search).get("pay")) return;
      const stored = sessionStorage.getItem(BOOKING_STORAGE_KEY);
      const booking = stored ? (JSON.parse(stored) as { paid?: boolean }) : null;
      if (booking?.paid === true) {
        router.replace(localePath(locale, "/private-shuttle/confirmation?paid=1"));
      }
    } catch {
      // sessionStorage disabled
    }
  }, [raw, cart.length, locale, router]);

  function updateStoredBooking(patch: Record<string, unknown>) {
    try {
      const raw = sessionStorage.getItem(BOOKING_STORAGE_KEY);
      const current = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      sessionStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
    } catch {
      // sessionStorage disabled
    }
  }

  // Card approved: the booking is final. Record the receipt for the
  // confirmation page, drop the cart and go.
  function handlePaid() {
    updateStoredBooking({ paid: true });
    try {
      sessionStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // sessionStorage disabled
    }
    router.push(localePath(locale, "/private-shuttle/confirmation?paid=1"));
  }

  // Customer asked for the payment link instead (only offered after a failed
  // card): same outcome as the link flow.
  function handlePayLater() {
    try {
      sessionStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // sessionStorage disabled
    }
    setTimeout(() => router.push(localePath(locale, "/private-shuttle/confirmation")), 1200);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitError(null);

    // The cart may have been built earlier in the day; re-check the lead-time
    // rule with the current time before sending anything.
    const tooSoon = cart.find((t) => !isPickupDateAllowed(t.date));
    if (tooSoon) {
      setSubmitError(t.errors.tooSoon(formatDate(tooSoon.date, locale), tooSoon.from, tooSoon.to));
      return;
    }
    // Closed day (src/lib/closedDay.ts): only Liberia Airport transfers can
    // be booked on that date.
    const closedDay = cart.find((item) => isClosedDayBlocked(item.date, item.from, item.to));
    if (closedDay) {
      setSubmitError(closedDayCopy(locale).checkoutError(closedDay.from, closedDay.to, closedDay.date));
      return;
    }
    // Same for the peak-season capacity rule: a trip added before the rule
    // existed, or in another tab, must not reach the API.
    const peakBlocked = cart.find((item) =>
      isPeakCapacityBlocked(
        item.date,
        item.adults + item.children,
        isVehicleKey(item.vehicleKey) ? getTier(item.vehicleKey).maxPax : item.adults + item.children,
      ),
    );
    if (peakBlocked) {
      setSubmitError(
        peakCapacityCopy(locale).checkoutError(
          formatDate(peakBlocked.date, locale),
          peakBlocked.from,
          peakBlocked.to,
        ),
      );
      return;
    }
    setSubmitting(true);

    const booking = {
      trips: cart,
      name,
      email,
      phone,
      total,
      confirmationCode: generateConfirmationCode(),
      createdAt: new Date().toISOString(),
    };

    let saved: { bookingId: string; total: number; trips: TripItem[] } | null = null;
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `locale` only picks the language of the customer email; the stored
        // booking (sessionStorage) keeps its original shape. `payWithCard`
        // asks the server to price + persist the booking and hold the emails
        // until the card step settles.
        body: JSON.stringify({ ...booking, locale, payWithCard: CARD_PAYMENTS_ENABLED }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? t.errors.failed);
      }
      const data = (await res.json().catch(() => null)) as
        | { bookingId?: string; total?: number; trips?: TripItem[] }
        | null;
      if (CARD_PAYMENTS_ENABLED && data?.bookingId) {
        saved = {
          bookingId: data.bookingId,
          total: typeof data.total === "number" ? data.total : total,
          trips: Array.isArray(data.trips) && data.trips.length ? data.trips : cart,
        };
      }
    } catch (err) {
      setSubmitting(false);
      setSubmitError(
        err instanceof Error
          ? err.message
          : t.errors.failedRetry,
      );
      return;
    }

    if (saved) {
      // Card flow: keep the cart (the customer may still back out), store the
      // server-priced booking for the confirmation page and open the card step.
      try {
        sessionStorage.setItem(
          BOOKING_STORAGE_KEY,
          JSON.stringify({ ...booking, trips: saved.trips, total: saved.total }),
        );
      } catch {
        // sessionStorage disabled
      }
      setCardStep({ bookingId: saved.bookingId, total: saved.total, confirmationCode: booking.confirmationCode });
      setSubmitting(false);
      setTimeout(() => {
        document.getElementById("payment-step")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
      return;
    }

    try {
      sessionStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(booking));
      sessionStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // sessionStorage disabled
    }

    router.push(localePath(locale, "/private-shuttle/confirmation"));
  }

  if (raw === null && typeof window === "undefined") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-light-surface">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-sunset-orange/20 border-t-sunset-orange" />
      </main>
    );
  }

  if (resume?.loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-light-surface">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-sunset-orange/20 border-t-sunset-orange" />
      </main>
    );
  }

  if (trips.length === 0) {
    return (
      <main className="bg-light-surface min-h-screen">
        <SiteNav transparent={false} />
        <div className="mx-auto max-w-2xl px-6 py-32 text-center">
          <h1 className="text-2xl font-bold text-foreground">
            {t.empty.title}
          </h1>
          <p className="mt-3 text-sm text-foreground/60">
            {t.empty.body}
          </p>
          <Link
            href="/private-shuttle"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-sunset-orange px-6 py-3 text-sm font-semibold text-white transition hover:bg-sunset-gold"
          >
            {t.empty.cta}
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-light-surface min-h-screen">
      <SiteNav transparent />

      {/* ─── HERO ─── */}
      <section className="relative flex min-h-[40vh] items-center overflow-hidden">
        <Image src={HERO_URL} alt={t.heroAlt} fill className="object-cover" sizes="100vw" preload />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-light-surface via-transparent to-transparent" />
        <div className="relative z-10 mx-auto w-full max-w-3xl px-6 pt-24 pb-20 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {t.title}
          </h1>
          <p className="mt-3 text-white/70">
            {isDay ? t.day.intro : t.intro(trips.length)}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 pb-20 pt-10">
        <form onSubmit={handleSubmit}>
          <div className="grid gap-8 lg:grid-cols-3">
            {/* ── LEFT: Shuttles + Info ── */}
            <div className="space-y-6 lg:col-span-2">
              {/* Shuttle cards */}
              <div className="space-y-4">
                {trips.map((trip, idx) => {
                  const pax = t.pax(trip.adults, trip.children);
                  return (
                    <div key={trip.id} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {trips.length > 1 && (
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sunset-orange text-xs font-bold text-white">
                              {idx + 1}
                            </span>
                          )}
                          <div>
                            <div className="font-bold text-foreground">{trip.from} → {trip.to}</div>
                            <div className="mt-0.5 text-xs text-foreground/50">
                              {formatDate(trip.date, locale)} · {formatTime(trip.time, locale)}
                              {trip.duracion && <> · {tripDurationLabel(trip)}</>}
                            </div>
                          </div>
                        </div>
                        <div className="text-xl font-bold text-sunset-orange">${trip.price}</div>
                      </div>
                      <div className="mt-4 grid gap-x-6 gap-y-2 text-sm text-foreground/70 sm:grid-cols-2">
                        <div><span className="text-foreground/40">{t.labels.vehicle}</span> {trip.vehicleName} ({isVehicleKey(trip.vehicleKey) ? vehicleTierCopy(trip.vehicleKey, locale).paxLabel : trip.vehiclePax})</div>
                        <div><span className="text-foreground/40">{t.labels.travelers}</span> {pax}</div>
                        {trip.flight && <div><span className="text-foreground/40">{t.labels.flight}</span> {trip.flight}</div>}
                        <div><span className="text-foreground/40">{t.labels.pickup}</span> {trip.pickup}</div>
                        <div><span className="text-foreground/40">{t.labels.dropoff}</span> {trip.dropoff}</div>
                        {trip.notes && <div className="sm:col-span-2"><span className="text-foreground/40">{t.labels.notes}</span> {trip.notes}</div>}
                      </div>
                      {/* Paid stops: a tick box each while the trip can change, a plain list after. */}
                      <TripStops
                        trip={trip}
                        trips={trips}
                        onToggle={stopsEditable ? (stop, on) => setTripStop(trip.id, stop, on) : undefined}
                        className="mt-4 border-t border-black/5 pt-4"
                      />
                      {/* Child seats, when children travel: the picker while
                          the trip can change, what the booking carries after. */}
                      <TripChildSeats
                        trip={trip}
                        onChange={seatsEditable ? (seats) => setTripChildSeats(trip.id, seats) : undefined}
                        disabled={submitting}
                        notice="saved"
                        className="mt-4 border-t border-black/5 pt-4"
                      />
                    </div>
                  );
                })}
                {stopsEditable && <LunchStopNotice trips={trips} />}
                {!resume && (
                <div className="text-right">
                  <Link href="/private-shuttle" className="text-sm font-semibold text-sunset-orange transition hover:text-sunset-red">
                    {t.addAnother}
                  </Link>
                </div>
                )}
              </div>

              {/* Your Information */}
              <div className="rounded-2xl border-2 border-sunset-orange/30 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sunset-orange text-xs font-bold text-white">
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0" />
                    </svg>
                  </span>
                  <h2 className="text-lg font-bold text-foreground">{t.details.title}</h2>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="checkout-name" className="text-sm font-medium text-foreground/70">{t.details.name}</label>
                    <input id="checkout-name" type="text" required disabled={!!cardStep} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 w-full rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20" />
                  </div>
                  <div>
                    <label htmlFor="checkout-email" className="text-sm font-medium text-foreground/70">{t.details.email}</label>
                    <input id="checkout-email" type="email" required disabled={!!cardStep} value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20" />
                  </div>
                  <div>
                    <label htmlFor="checkout-phone" className="text-sm font-medium text-foreground/70">{t.details.phone}</label>
                    <div className="mt-2"><PhoneInput id="checkout-phone" value={phone} onChange={setPhone} required /></div>
                  </div>
                </div>
              </div>

              {/* ── CARD STEP (Powertranz) or CONFIRM BOOKING BLOCK ── */}
              {cardStep ? (
              <div id="payment-step" className="scroll-mt-24 overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
                <div className="bg-foreground px-5 py-4 text-white sm:px-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                      </svg>
                    </span>
                    <div>
                      <div className="text-lg font-bold">{t.card.stepTitle}</div>
                      <div className="text-xs text-white/60">{t.card.stepSub(cardStep.confirmationCode)}</div>
                    </div>
                  </div>
                </div>
                <div className="bg-light-surface p-4 sm:p-6">
                  <PowertranzHostedPayment
                    bookingId={cardStep.bookingId}
                    amount={cardStep.total}
                    onSuccess={handlePaid}
                    onAlreadyPaid={handlePaid}
                    onPayLater={handlePayLater}
                  />
                </div>
              </div>
              ) : (
              <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
                {submitError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {submitError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="group flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-green-500 to-green-600 px-8 py-5 text-base font-bold text-white shadow-lg shadow-green-500/25 transition hover:shadow-xl hover:shadow-green-500/40 disabled:cursor-not-allowed disabled:opacity-60 sm:text-lg"
                >
                  {submitting ? (
                    t.confirming
                  ) : (
                    <>
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
                        />
                      </svg>
                      {CARD_PAYMENTS_ENABLED ? t.card.continue(total) : t.confirm(total)}
                    </>
                  )}
                </button>

                {/* Yellow "How does payment work?" notice */}
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 shrink-0 text-amber-500">
                      <svg
                        className="h-6 w-6"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.8}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2.25 8.25h19.5M2.25 9v10.5A1.5 1.5 0 0 0 3.75 21h16.5a1.5 1.5 0 0 0 1.5-1.5V9M3.75 3h16.5A1.5 1.5 0 0 1 21.75 4.5v3.75H2.25V4.5A1.5 1.5 0 0 1 3.75 3Z"
                        />
                      </svg>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-amber-900">
                        {CARD_PAYMENTS_ENABLED ? t.card.paymentTitle : t.payment.title}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-amber-900/80">
                        {CARD_PAYMENTS_ENABLED ? (
                          <>
                            {t.card.paymentBefore}
                            <strong>{t.card.paymentStrong}</strong>
                            {t.card.paymentAfter}
                          </>
                        ) : (
                          <>
                            {t.payment.before}
                            <strong>{t.payment.strong}</strong>
                            {t.payment.after}
                          </>
                        )}
                      </p>
                      {CARD_PAYMENTS_ENABLED && (
                        <p className="mt-3 text-xs leading-relaxed text-amber-900/70">
                          <strong>{t.card.bankTitle}:</strong> {t.card.bankBody}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Trust badges row */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-black/5 pt-5 text-sm">
                  <div className="flex items-center gap-2 text-foreground/70">
                    <svg
                      className="h-5 w-5 text-green-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.8}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                      />
                    </svg>
                    {t.badges.guaranteed}
                  </div>
                  <div className="flex items-center gap-2 text-foreground/70">
                    <svg
                      className="h-5 w-5 text-green-700"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.8}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z"
                      />
                    </svg>
                    {CARD_PAYMENTS_ENABLED ? t.card.secureBadge : t.badges.secure}
                  </div>
                  <div className="flex items-center gap-2 text-foreground/70">
                    <svg
                      className="h-5 w-5 text-blue-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.8}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                      />
                    </svg>
                    {t.badges.ict}
                  </div>
                </div>
              </div>
              )}

              {/* Back + ICT footer */}
              <div className="flex flex-col-reverse items-start justify-between gap-4 pt-2 sm:flex-row sm:items-center">
                <Link
                  href="/private-shuttle"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-foreground/60 transition hover:text-sunset-orange"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
                    />
                  </svg>
                  {t.back}
                </Link>
                <div className="inline-flex items-center gap-2.5 rounded-xl border border-black/5 bg-white px-4 py-2.5 shadow-sm">
                  <svg
                    className="h-4 w-4 text-blue-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                    />
                  </svg>
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-foreground">
                      {t.ict.title}
                    </div>
                    <div className="text-[0.65rem] text-foreground/50">
                      {t.ict.sub}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── RIGHT: Sidebar ── */}
            <div className="space-y-6">
              {/* Total + Pay */}
              <div className="sticky top-24 space-y-6">
                <div className="rounded-2xl border border-sunset-orange/20 bg-sunset-orange/5 p-6">
                  {/* Stops at list price, what 3 transfers take off, and the child seats. */}
                  <StopsReceipt
                    trips={trips}
                    total={total}
                    className="mb-4 border-b border-sunset-orange/20 pb-4"
                  />
                  <div className="text-sm text-foreground/60">
                    {isDay ? t.day.total : t.total(trips.length)}
                  </div>
                  <div className="mt-1 text-3xl font-bold text-sunset-orange">${total}</div>
                  <div className="text-xs text-foreground/40">{t.vat}</div>
                  <p className="mt-3 text-xs text-foreground/40">
                    {CARD_PAYMENTS_ENABLED ? t.card.sidebarNote : t.sidebarNote}
                  </p>
                </div>

                {/* What's Included */}
                <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-foreground">{t.includedTitle}</h3>
                  <ul className="mt-3 space-y-2.5">
                    {(isDay ? t.day.included : t.included).map((item) => (
                      <li key={item} className="flex items-center gap-2.5 text-sm text-foreground/70">
                        <svg className="h-4 w-4 shrink-0 text-sunset-orange" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                        </svg>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Important Info */}
                <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-foreground">{t.importantTitle}</h3>
                  <ul className="mt-3 space-y-2.5">
                    {(isDay ? t.day.important : t.important).map((item) => (
                      <li key={item} className="flex items-center gap-2.5 text-sm text-foreground/70">
                        <svg className="h-4 w-4 shrink-0 text-foreground/30" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                        </svg>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
