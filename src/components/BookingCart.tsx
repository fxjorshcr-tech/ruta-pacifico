"use client";

import Link from "@/components/LocaleLink";
import { useLocale } from "@/components/LocaleProvider";
import { BOOKING } from "@/i18n/booking";
import TripStops, { LunchStopNotice } from "@/components/TripStops";
import TripChildSeats from "@/components/ChildSeats";
import { formatDate, formatTime, getCartTotal, type TripItem, type TripStop } from "@/lib/booking";

interface Props {
  items: TripItem[];
  onRemove: (id: string) => void;
  /** Add or take off a paid stop on one transfer; without it the stops are only listed. */
  onToggleStop?: (id: string, stop: TripStop, on: boolean) => void;
  /** "LIR → Tamarindo" when the route of the page is not in the trip yet. */
  pendingRoute?: string | null;
}

export default function BookingCart({ items, onRemove, onToggleStop, pendingRoute = null }: Props) {
  const locale = useLocale();
  const t = BOOKING[locale].cart;
  if (items.length === 0) return null;

  const total = getCartTotal(items);

  return (
    <div className="rounded-3xl border border-sunset-orange/20 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sunset-orange text-sm font-bold text-white">
          {items.length}
        </div>
        <h2 className="text-lg font-bold text-foreground">
          {items.length === 1 ? t.yourShuttle : t.yourShuttles}
        </h2>
      </div>

      <div className="mt-4 space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="rounded-2xl border border-black/5 bg-light-surface p-4"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sunset-orange/10 text-xs font-bold text-sunset-orange">
                {idx + 1}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-foreground">
                  {item.from} → {item.to}
                </div>
                <div className="mt-0.5 text-xs text-foreground/50">
                  {formatDate(item.date, locale)} · {formatTime(item.time, locale)} · {item.vehicleName}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-sunset-orange">${item.price}</div>
              </div>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foreground/30 transition hover:bg-red-50 hover:text-red-500"
                aria-label={t.remove}
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {/* Paid stops this route sells: a tick box each, priced for the whole trip. */}
            <TripStops
              trip={item}
              trips={items}
              onToggle={onToggleStop ? (stop, on) => onToggleStop(item.id, stop, on) : undefined}
              className="mt-3"
            />
            {/* Child seats: what this shuttle carries and what it adds, or,
                with children and no seat, the prices and where to add them. */}
            <TripChildSeats trip={item} notice="cart" className="mt-3" />
          </div>
        ))}
      </div>

      {/* Book 3 or more together and the lunch stop is free, or it already is. */}
      <LunchStopNotice trips={items} className="mt-4" />

      {pendingRoute && (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-sunset-gold/40 bg-sunset-gold/10 px-4 py-3 text-sm text-foreground/80">
          <svg className="mt-0.5 h-4 w-4 shrink-0 text-sunset-orange" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
          </svg>
          <span>{t.notAddedYet(pendingRoute)}</span>
        </p>
      )}

      <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="text-sm text-foreground/60">{t.total}</div>
          <div className="text-2xl font-bold text-foreground">${total}</div>
          <div className="text-xs text-foreground/40">{t.vatIncluded}</div>
        </div>
        <Link
          href="/private-shuttle/checkout"
          className="group inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-sunset-red via-sunset-orange to-sunset-gold px-8 py-4 text-base font-bold text-white shadow-lg shadow-sunset-orange/25 transition hover:shadow-xl hover:shadow-sunset-orange/40"
        >
          {t.continueCheckout}
          <svg className="h-5 w-5 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
          </svg>
        </Link>
      </div>
    </div>
  );
}
