"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/components/LocaleLink";
import { useSafeRouter } from "@/lib/safeNavigation";
import type { Route } from "@/lib/routes";
import DatePicker from "@/components/DatePicker";
import {
  earliestPickupDate,
  isPickupDateAllowed,
  leadTimeMessage,
} from "@/lib/leadTime";
import TimePicker from "@/components/TimePicker";
import {
  addToCart,
  formatDate,
  generateTripId,
  type TripItem,
} from "@/lib/booking";
import {
  PEAK_CAPACITY,
  PEAK_OPEN_TIER,
  isPeakCapacityBlocked,
  isPeakCapacityDate,
  isPeakCapacityNoticeActive,
  peakCapacityCopy,
} from "@/lib/peakCapacity";
import { closedDayCopy, isClosedDayBlocked } from "@/lib/closedDay";
import {
  MAX_PAX,
  VEHICLE_TIERS,
  vehicleTierCopy,
  type VehicleKey,
  type VehicleTier,
} from "@/lib/vehicles";
import { localePath } from "@/lib/i18n";
import { useLocale } from "@/components/LocaleProvider";
import { BOOKING } from "@/i18n/booking";
import { STOPS } from "@/i18n/stops";
import { StopOption } from "@/components/TripStops";
import { ChildSeatPicker } from "@/components/ChildSeats";
import { childSeatsPrice, sanitizeChildSeats, type ChildSeats } from "@/lib/childSeats";
import {
  LUNCH_STOP,
  isLunchStopFree,
  isLunchStopOffered,
  transfersUntilLunchStopFree,
  tripStopsCharge,
  type StopTrip,
} from "@/lib/lunchStop";

interface Props {
  route: Route;
  isAirportPickup: boolean;
  initialVehicle?: VehicleKey;
  onCartUpdate?: (cart: TripItem[]) => void;
  /** Short names of both ends ("LIR", "Tamarindo") for the next-step buttons. */
  originShort?: string;
  destinationShort?: string;
  /** The reverse route, when sold: one tap to add the way back. */
  returnRoute?: { href: string; price: number } | null;
  /**
   * What is already in the trip. The lunch stop is free from 3 transfers in
   * the same booking, so the form needs to know how many this one joins.
   */
  cartItems?: TripItem[];
}

interface VehicleOption extends VehicleTier {
  price: number;
}

export default function BookingForm({
  route,
  isAirportPickup,
  initialVehicle,
  onCartUpdate,
  originShort,
  destinationShort,
  returnRoute,
  cartItems,
}: Props) {
  const router = useSafeRouter();
  const locale = useLocale();
  const t = BOOKING[locale].form;
  const s = STOPS[locale];
  const successRef = useRef<HTMLDivElement>(null);
  const vehicleErrorRef = useRef<HTMLParagraphElement>(null);
  const dateTimeErrorRef = useRef<HTMLParagraphElement>(null);
  const [added, setAdded] = useState(false);

  // One card per tier the route is actually priced for. The smallest tier is
  // always offered; the larger vehicles only when the route has a price.
  const vehicles: VehicleOption[] = useMemo(() => {
    const list = VEHICLE_TIERS.flatMap((tier) => {
      const price = route[tier.priceField];
      return price ? [{ ...tier, price }] : [];
    });
    // Keep the form usable even if a route is missing its base-tier price.
    return list.length > 0
      ? list
      : [{ ...VEHICLE_TIERS[0], price: route.precio1a5 }];
  }, [route]);

  const [vehicleKey, setVehicleKey] = useState<VehicleKey>(() => {
    if (initialVehicle && vehicles.some((v) => v.key === initialVehicle)) {
      return initialVehicle;
    }
    return vehicles[0].key;
  });

  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  // Child seats (src/lib/childSeats.ts): optional and paid, chosen by the
  // customer once the group has children. Nothing is preselected, and the
  // price shown here is for display; the server works out what is charged.
  const [childSeats, setChildSeats] = useState<ChildSeats | undefined>(undefined);
  const seats = sanitizeChildSeats(childSeats, children);
  const seatsExtra = childSeatsPrice(seats);
  const [flight, setFlight] = useState("");
  const [pickupAddr, setPickupAddr] = useState("");
  const [dropoffAddr, setDropoffAddr] = useState("");
  const [notes, setNotes] = useState("");
  // Paid stop (src/lib/lunchStop.ts): offered only where the route sells
  // it. The price shown here is for display; the server works out what is
  // charged.
  const [lunchStop, setLunchStop] = useState(false);
  const lunchOffered = isLunchStopOffered(route.origen, route.destino);
  const stopPreview: StopTrip = {
    from: route.origen,
    to: route.destino,
    lunchStop: lunchOffered && lunchStop,
  };
  // The trip as it would be with this transfer in it.
  const tripWithThis: StopTrip[] = [...(cartItems ?? []), stopPreview];
  const lunchFree = isLunchStopFree(tripWithThis);
  const stopsExtra = tripStopsCharge(stopPreview, tripWithThis);
  // Under the lunch stop: free already, or what booking 3 together gets.
  const lunchNote = lunchFree
    ? s.lunch.freeNote
    : `${s.lunch.rule}${transfersUntilLunchStopFree(tripWithThis) === 1 ? ` ${s.oneAwayWithThis}` : ""}`;

  // Personal info is collected on the checkout page

  const [submitting, setSubmitting] = useState(false);
  const [showDateTimeError, setShowDateTimeError] = useState(false);
  const [dateTooSoon, setDateTooSoon] = useState(false);

  // Earliest bookable pickup date. Recomputed on every render so it tracks the
  // real clock; it only affects the calendar popup, which renders client-side
  // after a click, so there is no hydration mismatch.
  const minPickupDate = earliestPickupDate();

  const selectedVehicle =
    vehicles.find((v) => v.key === vehicleKey) ?? vehicles[0];

  const totalPax = adults + children;
  const vehicleTooSmall = totalPax > selectedVehicle.maxPax;
  // The group outgrew every vehicle we operate — a larger one won't help.
  const groupTooLarge = totalPax > MAX_PAX;

  // Peak-season rule (src/lib/peakCapacity.ts): inside the window only the
  // smallest vehicle exists. The hint shows while the window is upcoming;
  // the hard stop only once the chosen date and group / vehicle conflict.
  const pc = peakCapacityCopy(locale);
  const peakNoticeActive = isPeakCapacityNoticeActive();
  const peakDate = isPeakCapacityDate(date);
  const peakBlocked = isPeakCapacityBlocked(date, totalPax, selectedVehicle.maxPax);
  const peakErrorRef = useRef<HTMLParagraphElement>(null);
  // Closed day (src/lib/closedDay.ts): no new bookings on that date unless
  // the route starts or ends at Liberia Airport.
  const closedDayBlocked = isClosedDayBlocked(date, route.origen, route.destino);
  const closedDayErrorRef = useRef<HTMLParagraphElement>(null);
  // The sold-out vehicle the customer had picked before choosing a date in
  // the window. The form moves them to the open vehicle (the one we can
  // actually sell) and says so out loud, so nobody reaches checkout
  // believing they booked the large van.
  const [peakSwitchedFrom, setPeakSwitchedFrom] = useState<VehicleOption | null>(null);
  const peakSwitched =
    peakSwitchedFrom !== null && peakDate && vehicleKey === PEAK_OPEN_TIER.key;
  const peakSwitchRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!peakSwitched) return;
    peakSwitchRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [peakSwitched]);

  useEffect(() => {
    if (!peakBlocked) return;
    peakErrorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [peakBlocked]);

  useEffect(() => {
    if (!closedDayBlocked) return;
    closedDayErrorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [closedDayBlocked]);

  useEffect(() => {
    if (!showDateTimeError && !dateTooSoon) return;
    dateTimeErrorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [showDateTimeError, dateTooSoon]);

  useEffect(() => {
    if (!vehicleTooSmall) return;
    vehicleErrorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [vehicleTooSmall]);

  // One child fewer takes a seat with it: a trip never carries more seats
  // than children.
  function changeChildren(next: number) {
    setChildren(next);
    setChildSeats((current) => sanitizeChildSeats(current, next));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (vehicleTooSmall || peakBlocked || closedDayBlocked) return;
    if (!date || !time) {
      setShowDateTimeError(true);
      return;
    }
    setShowDateTimeError(false);
    // Re-check at submit time: the page may have been open across the noon cutoff.
    if (!isPickupDateAllowed(date)) {
      setDateTooSoon(true);
      return;
    }
    setDateTooSoon(false);
    setSubmitting(true);

    const tripItem: TripItem = {
      id: generateTripId(),
      from: route.origen,
      to: route.destino,
      duracion: route.duracion ?? null,
      date,
      time,
      adults,
      children,
      flight: isAirportPickup ? flight : undefined,
      pickup: pickupAddr,
      dropoff: dropoffAddr,
      notes: notes.trim() || undefined,
      vehicleKey: selectedVehicle.key,
      vehicleName: selectedVehicle.name,
      vehiclePax: selectedVehicle.paxLabel,
      price: selectedVehicle.price,
      isAirportPickup,
    };
    if (lunchOffered && lunchStop) tripItem.lunchStop = true;
    if (seats) tripItem.childSeats = seats;

    const updatedCart = addToCart(tripItem);
    onCartUpdate?.(updatedCart);
    setAdded(true);
    setSubmitting(false);

    // Scroll the success message into view
    setTimeout(() => {
      successRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-10">
      {/* ── Section 1: Trip details ── */}
      <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sunset-orange text-sm font-bold text-white">
            1
          </span>
          <h2 className="text-xl font-bold text-foreground sm:text-2xl">
            {t.tripDetails}
          </h2>
        </div>

        {/* Vehicle selection */}
        <div>
          <label className="text-sm font-medium text-foreground/70">
            {t.chooseVehicle}
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {vehicles.map((v) => {
              const active = v.key === vehicleKey;
              const soldOut = peakDate && v.maxPax > PEAK_CAPACITY.MAX_PAX;
              return (
                <button
                  type="button"
                  key={v.key}
                  onClick={() => {
                    setVehicleKey(v.key);
                    setPeakSwitchedFrom(null);
                  }}
                  aria-disabled={soldOut}
                  className={`group relative rounded-2xl border-2 p-4 text-center transition ${
                    soldOut
                      ? "border-dashed border-black/10 bg-light-surface opacity-60"
                      : active
                        ? "border-sunset-orange bg-sunset-orange/5 shadow-md"
                        : "border-black/5 bg-light-surface hover:border-sunset-orange/40"
                  }`}
                >
                  {soldOut && (
                    <span className="absolute left-1/2 top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-foreground px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-white">
                      {pc.soldOut}
                    </span>
                  )}
                  <div className={`relative mx-auto h-20 w-full ${soldOut ? "grayscale" : ""}`}>
                    <Image
                      src={v.image}
                      alt={v.name}
                      fill
                      className="object-contain"
                      sizes="(min-width: 640px) 33vw, 100vw"
                    />
                  </div>
                  <div className="mt-2 text-xs font-semibold text-foreground/50">
                    {vehicleTierCopy(v.key, locale).paxLabel}
                  </div>
                  <div className="mt-1 text-sm font-bold text-foreground">
                    {v.name}
                  </div>
                  <div className="mt-2 text-xl font-bold text-sunset-orange">
                    ${v.price}
                  </div>
                </button>
              );
            })}
          </div>
          {vehicleTooSmall && !peakBlocked && (
            <p
              ref={vehicleErrorRef}
              className="mt-3 scroll-mt-24 text-xs font-medium text-red-600"
            >
              {groupTooLarge
                ? t.groupTooLarge(totalPax)
                : t.vehicleTooSmall(selectedVehicle.name, selectedVehicle.maxPax, totalPax)}
            </p>
          )}
          {peakBlocked ? (
            <p
              ref={peakErrorRef}
              role="alert"
              className="mt-3 scroll-mt-24 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              {pc.formError(formatDate(date, locale))}
            </p>
          ) : peakSwitched && peakSwitchedFrom ? (
            <p
              ref={peakSwitchRef}
              role="alert"
              className="mt-3 scroll-mt-24 rounded-xl border-2 border-sunset-orange bg-sunset-orange/10 px-4 py-3 text-sm font-medium text-foreground"
            >
              <span className="mr-2 inline-block rounded-full bg-sunset-orange px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-white">
                {pc.switchedTag}
              </span>
              {pc.formSwitched(
                peakSwitchedFrom.name,
                formatDate(date, locale),
                selectedVehicle.name,
                selectedVehicle.maxPax,
                selectedVehicle.price,
              )}
            </p>
          ) : peakNoticeActive ? (
            <p className="mt-3 flex items-start gap-2 rounded-xl border border-sunset-gold/40 bg-sunset-gold/10 px-4 py-3 text-xs text-foreground/80">
              <span className="mt-0.5 shrink-0 rounded-full bg-sunset-orange px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-white">
                {pc.tag}
              </span>
              <span>{pc.formHint}</span>
            </p>
          ) : null}
        </div>

        {/* When — Date + Time */}
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground/70">
            <svg className="h-4 w-4 text-sunset-orange" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
            </svg>
            {t.whenPickup}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <DatePicker
              value={date}
              onChange={(iso) => {
                setDate(iso);
                setDateTooSoon(false);
                // A sold-out vehicle was selected before the date: move a
                // group that fits onto the vehicle we do have, and tell the
                // customer (the alert under the vehicle cards) instead of
                // changing their choice behind their back.
                if (
                  isPeakCapacityDate(iso) &&
                  selectedVehicle.maxPax > PEAK_CAPACITY.MAX_PAX &&
                  totalPax <= PEAK_CAPACITY.MAX_PAX &&
                  vehicles.some((v) => v.key === PEAK_OPEN_TIER.key)
                ) {
                  setPeakSwitchedFrom(selectedVehicle);
                  setVehicleKey(PEAK_OPEN_TIER.key);
                } else if (!isPeakCapacityDate(iso)) {
                  setPeakSwitchedFrom(null);
                }
              }}
              minDate={new Date(minPickupDate + "T00:00:00")}
            />
            <TimePicker value={time} onChange={setTime} />
          </div>
          <p className="mt-3 text-xs text-foreground/50">{t.leadTimeHint}</p>
          {(showDateTimeError || dateTooSoon) && (
            <p
              ref={dateTimeErrorRef}
              className="mt-3 scroll-mt-24 text-xs font-medium text-red-600"
            >
              {dateTooSoon ? leadTimeMessage(locale) : t.chooseDateTime}
            </p>
          )}
          {closedDayBlocked && (
            <p
              ref={closedDayErrorRef}
              role="alert"
              className="mt-3 scroll-mt-24 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              {closedDayCopy(locale).formError(date)}
            </p>
          )}
        </div>

        {/* Travelers — Adults + Children steppers */}
        <div className="mt-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground/70">
            <svg className="h-4 w-4 text-sunset-orange" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
            </svg>
            {t.whoTravelling}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {/* Adults stepper */}
            <div className="flex items-center gap-4 rounded-2xl border-2 border-black/5 bg-white p-5 transition hover:border-sunset-orange/40 hover:shadow-md">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sunset-orange/20 to-sunset-gold/20 text-sunset-orange">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-foreground/40">
                  {t.adults}
                </div>
                <div className="text-xs text-foreground/50">{t.adultsHint}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdults(Math.max(1, adults - 1))}
                  disabled={adults <= 1}
                  aria-label={t.removeAdult}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-black/10 text-foreground transition hover:border-sunset-orange hover:bg-sunset-orange/5 hover:text-sunset-orange disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-black/10 disabled:hover:bg-transparent disabled:hover:text-foreground"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                  </svg>
                </button>
                <span className="w-7 text-center text-xl font-bold tabular-nums text-foreground">
                  {adults}
                </span>
                <button
                  type="button"
                  onClick={() => setAdults(Math.min(MAX_PAX, adults + 1))}
                  disabled={adults >= MAX_PAX}
                  aria-label={t.addAdult}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-sunset-orange/30 bg-sunset-orange/5 text-sunset-orange transition hover:border-sunset-orange hover:bg-sunset-orange hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m7-7H5" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Children stepper */}
            <div className="flex items-center gap-4 rounded-2xl border-2 border-black/5 bg-white p-5 transition hover:border-sunset-orange/40 hover:shadow-md">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sunset-orange/20 to-sunset-gold/20 text-sunset-orange">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 0v2.25m0 0-3 4.5m3-4.5 3 4.5m-6 0v4.5m6-4.5v4.5" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-foreground/40">
                  {t.children}
                </div>
                <div className="text-xs text-foreground/50">{t.childrenHint}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => changeChildren(Math.max(0, children - 1))}
                  disabled={children <= 0}
                  aria-label={t.removeChild}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-black/10 text-foreground transition hover:border-sunset-orange hover:bg-sunset-orange/5 hover:text-sunset-orange disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-black/10 disabled:hover:bg-transparent disabled:hover:text-foreground"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                  </svg>
                </button>
                <span className="w-7 text-center text-xl font-bold tabular-nums text-foreground">
                  {children}
                </span>
                <button
                  type="button"
                  onClick={() => changeChildren(Math.min(MAX_PAX - 1, children + 1))}
                  disabled={children >= MAX_PAX - 1}
                  aria-label={t.addChild}
                  className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-sunset-orange/30 bg-sunset-orange/5 text-sunset-orange transition hover:border-sunset-orange hover:bg-sunset-orange hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m7-7H5" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
          {/* Child seats: shown as soon as a child travels. Once the shuttle
              is in the trip they can still be changed at checkout. */}
          {!added && (
            <ChildSeatPicker
              childCount={children}
              value={seats}
              onChange={setChildSeats}
              className="mt-4 rounded-2xl border-2 border-black/5 bg-light-surface p-5"
            />
          )}
        </div>

        {/* Flight (conditional) */}
        {isAirportPickup && (
          <div className="mt-6">
            <label
              htmlFor="booking-flight"
              className="text-sm font-medium text-foreground/70"
            >
              {t.flightNumber}
            </label>
            <input
              id="booking-flight"
              type="text"
              required
              placeholder={t.flightPlaceholder}
              value={flight}
              onChange={(e) => setFlight(e.target.value.toUpperCase())}
              className="mt-2 w-full rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20"
            />
            <p className="mt-1 text-xs text-foreground/40">{t.flightHint}</p>
          </div>
        )}

        {/* Addresses */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="booking-pickup"
              className="text-sm font-medium text-foreground/70"
            >
              {t.pickupLocation}{" "}
              <span className="text-sunset-orange">({route.origen})</span>
            </label>
            <input
              id="booking-pickup"
              type="text"
              required
              placeholder={
                isAirportPickup
                  ? t.terminalPlaceholder
                  : t.addressPlaceholder
              }
              value={pickupAddr}
              onChange={(e) => setPickupAddr(e.target.value)}
              className="mt-2 w-full rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20"
            />
          </div>
          <div>
            <label
              htmlFor="booking-dropoff"
              className="text-sm font-medium text-foreground/70"
            >
              {t.dropoffLocation}{" "}
              <span className="text-sunset-orange">({route.destino})</span>
            </label>
            <input
              id="booking-dropoff"
              type="text"
              required
              placeholder={t.addressPlaceholder}
              value={dropoffAddr}
              onChange={(e) => setDropoffAddr(e.target.value)}
              className="mt-2 w-full rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20"
            />
          </div>
        </div>

        {/* Notes / special requests (optional) */}
        <div className="mt-6">
          <label
            htmlFor="booking-notes"
            className="text-sm font-medium text-foreground/70"
          >
            {t.notes}{" "}
            <span className="text-foreground/40">{t.optional}</span>
          </label>
          <textarea
            id="booking-notes"
            rows={3}
            maxLength={500}
            placeholder={t.notesPlaceholder}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-2 w-full resize-none rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20"
          />
          <p className="mt-1 text-xs text-foreground/40">{t.notesHint}</p>
        </div>

        {/* Paid stop, where this route sells it. Once the shuttle is in the
            trip the same box lives in the cart below, where it still works. */}
        {!added && lunchOffered && (
          <div className="mt-6">
            <div className="text-sm font-medium text-foreground/70">
              {s.title} <span className="text-foreground/40">{s.optional}</span>
            </div>
            <div className="mt-2 space-y-2">
              {lunchOffered && (
                <StopOption
                  name={s.lunch.name}
                  detail={s.lunch.detail}
                  price={LUNCH_STOP.price}
                  free={lunchFree}
                  checked={lunchStop}
                  onChange={setLunchStop}
                  note={lunchNote}
                />
              )}
            </div>
            <p className="mt-2 text-xs text-foreground/60">{s.quickStop}</p>
          </div>
        )}
      </section>

      {/* ── Submit ── */}
      {added ? (
        <div ref={successRef} className="rounded-3xl border border-green-200 bg-green-50 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-600">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          </div>
          <h3 className="mt-4 text-lg font-bold text-foreground">{t.added}</h3>
          <p className="mt-2 text-sm text-foreground/60">
            {t.addedTo(route.origen, route.destino)}
          </p>
          {/* Next step: the way back in one tap, the next leg from where this
              one ends (the finder opens on that origin), or checkout. */}
          <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
            {returnRoute && (
              <Link
                href={returnRoute.href}
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-sunset-orange px-6 py-3 text-sm font-bold text-sunset-orange transition hover:bg-sunset-orange/5"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182" />
                </svg>
                {t.bookReturn(destinationShort ?? route.destino, originShort ?? route.origen, returnRoute.price)}
              </Link>
            )}
            <Link
              href={`/destinations?from=${encodeURIComponent(route.destino)}#finder`}
              className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-sunset-orange px-6 py-3 text-sm font-bold text-sunset-orange transition hover:bg-sunset-orange/5"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              {t.bookNextFrom(destinationShort ?? route.destino)}
            </Link>
            <button
              type="button"
              onClick={() => router.push(localePath(locale, "/private-shuttle/checkout"))}
              className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-sunset-red via-sunset-orange to-sunset-gold px-8 py-3 text-sm font-bold text-white shadow-lg shadow-sunset-orange/25 transition hover:shadow-xl hover:shadow-sunset-orange/40"
            >
              {t.continueCheckout}
              <svg className="h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
              </svg>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-sunset-orange/20 bg-sunset-orange/5 p-6 sm:p-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-sm text-foreground/60">{t.thisShuttle}</div>
              <div className="text-3xl font-bold text-sunset-orange">
                ${selectedVehicle.price + stopsExtra + seatsExtra}
              </div>
              <div className="text-xs text-foreground/40">
                {t.vatIncluded}
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || vehicleTooSmall || peakBlocked || closedDayBlocked}
              className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full bg-gradient-to-r from-sunset-red via-sunset-orange to-sunset-gold px-10 py-4 text-base font-bold text-white shadow-lg shadow-sunset-orange/25 transition hover:shadow-xl hover:shadow-sunset-orange/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.adding : t.addToTrip}
              <svg className="h-5 w-5 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
