"use client";

import { useLocale } from "@/components/LocaleProvider";
import { STOPS, receiptAmount, receiptLinesFor, tripStopLines } from "@/i18n/stops";
import type { TripItem, TripStop } from "@/lib/booking";
import {
  LUNCH_STOP,
  SUPERMARKET_STOP,
  hasLunchStop,
  hasSupermarketStop,
  isLunchStopFree,
  isLunchStopOffered,
  isSupermarketStopOffered,
  isTransfer,
  transfersUntilLunchStopFree,
} from "@/lib/lunchStop";

interface StopOptionProps {
  name: string;
  detail?: string;
  /** USD the stop normally costs. */
  price: number;
  /** Shown as free, with the normal price struck through. */
  free?: boolean;
  checked: boolean;
  onChange: (on: boolean) => void;
  /** One line under the detail ("Free on every transfer when…"). */
  note?: string;
}

/** One paid stop as a tick box: name, what it is, and what it adds. */
export function StopOption({ name, detail, price, free = false, checked, onChange, note }: StopOptionProps) {
  const locale = useLocale();
  const t = STOPS[locale];
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition ${
        checked
          ? "border-sunset-orange bg-sunset-orange/5"
          : "border-black/10 bg-white hover:border-sunset-orange/40"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-sunset-orange"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{name}</span>
        {detail && <span className="mt-0.5 block text-xs leading-relaxed text-foreground/50">{detail}</span>}
        {note && <span className="mt-1 block text-xs font-medium text-sunset-orange">{note}</span>}
      </span>
      <span className="shrink-0 whitespace-nowrap text-right text-sm font-bold">
        {free ? (
          <>
            <span className="font-medium text-foreground/30 line-through">${price}</span>{" "}
            <span className="text-green-600">{t.free}</span>
          </>
        ) : (
          <span className="text-sunset-orange">+${price}</span>
        )}
      </span>
    </label>
  );
}

interface Props {
  trip: TripItem;
  /** Every trip of the booking: the lunch stop is free from 3 transfers. */
  trips: TripItem[];
  /**
   * Called when the customer adds or takes off a stop. Without it the
   * component only lists the stops the trip already has (a saved booking,
   * the card step, the confirmation).
   */
  onToggle?: (stop: TripStop, on: boolean) => void;
  className?: string;
}

/**
 * The paid stops of one transfer (src/lib/lunchStop.ts). Editable: a tick box
 * for each stop that route sells. Read-only: one line per stop it carries.
 * Renders nothing for a day service or a route with no stop to offer.
 */
export default function TripStops({ trip, trips, onToggle, className = "" }: Props) {
  const locale = useLocale();
  const t = STOPS[locale];
  if (!isTransfer(trip)) return null;

  if (!onToggle) {
    const lines = tripStopLines(trip, trips, locale);
    if (lines.length === 0) return null;
    return (
      <ul className={`space-y-1.5 ${className}`}>
        {lines.map((line) => (
          <li key={line.stop} className="text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-foreground/70">
                <span className="font-semibold text-foreground">{line.name}</span>{" "}
                <span className="text-foreground/50">({line.length})</span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-bold text-sunset-orange">+${line.price}</span>
            </div>
            {/* The stop keeps its list price; the receipt takes it off in one line. */}
            {line.free && (
              <p className="mt-0.5 text-xs font-semibold text-green-700">✓ {t.lunch.freeLine}</p>
            )}
          </li>
        ))}
      </ul>
    );
  }

  const lunchOffered = isLunchStopOffered(trip.from, trip.to);
  const marketOffered = isSupermarketStopOffered(trip.from, trip.to);
  if (!lunchOffered && !marketOffered) return null;
  // LunchStopNotice says the 3-transfer rule once for the whole booking, so
  // the options here carry no note of their own.
  const lunchFree = isLunchStopFree(trips);

  return (
    <div className={`space-y-2 ${className}`}>
      {lunchOffered && (
        <StopOption
          name={t.lunch.name}
          detail={t.lunch.detail}
          price={LUNCH_STOP.price}
          free={lunchFree}
          checked={hasLunchStop(trip)}
          onChange={(on) => onToggle("lunchStop", on)}
        />
      )}
      {marketOffered && (
        <StopOption
          name={t.supermarket.name}
          detail={t.supermarket.detail}
          price={SUPERMARKET_STOP.price}
          checked={hasSupermarketStop(trip)}
          onChange={(on) => onToggle("supermarketStop", on)}
        />
      )}
    </div>
  );
}

interface NoticeProps {
  trips: TripItem[];
  className?: string;
}

/**
 * The 3-transfer rule as it stands for this booking. With 1 or 2 transfers:
 * book 3 or more together and the lunch stop is free on each one (and, with
 * 2, "you are one transfer away"). With 3 or more: it already is. Shown only
 * when some transfer of the booking can carry a lunch stop.
 */
export function LunchStopNotice({ trips, className = "" }: NoticeProps) {
  const locale = useLocale();
  const t = STOPS[locale];
  const transfers = trips.filter(isTransfer);
  if (!transfers.some((trip) => isLunchStopOffered(trip.from, trip.to))) return null;
  const missing = transfersUntilLunchStopFree(trips);
  const unlocked = missing <= 0;
  return (
    <p
      className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
        unlocked
          ? "border-green-200 bg-green-50 text-green-800"
          : "border-sunset-orange/30 bg-sunset-orange/5 text-foreground/80"
      } ${className}`}
    >
      <svg
        className={`mt-0.5 h-4 w-4 shrink-0 ${unlocked ? "text-green-600" : "text-sunset-orange"}`}
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={2.5}
        stroke="currentColor"
        aria-hidden="true"
      >
        {unlocked ? (
          <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        )}
      </svg>
      <span>
        {unlocked ? t.unlocked : t.nudge}
        {missing === 1 && <strong className="font-semibold text-foreground"> {t.oneAway}</strong>}
      </span>
    </p>
  );
}

interface ReceiptProps {
  trips: TripItem[];
  /** What the booking is charged: the lines are shown only if they add up to it. */
  total: number;
  /** On the dark total box of the confirmation page. */
  dark?: boolean;
  className?: string;
}

/**
 * The receipt of a booking that carries stops, above its total: the
 * transfers, each stop at its list price and, from 3 transfers, the line
 * that takes the lunch stops off. Renders nothing for a booking with no stop.
 */
export function StopsReceipt({ trips, total, dark = false, className = "" }: ReceiptProps) {
  const locale = useLocale();
  const lines = receiptLinesFor(trips, total, locale);
  if (lines.length === 0) return null;
  return (
    <dl className={`space-y-1.5 text-sm ${className}`}>
      {lines.map((line) => (
        <div
          key={line.key}
          className={`flex items-baseline justify-between gap-3 ${
            line.key === "discount"
              ? dark
                ? "font-semibold text-green-300"
                : "font-semibold text-green-700"
              : dark
                ? "text-white/70"
                : "text-foreground/70"
          }`}
        >
          <dt>{line.label}</dt>
          <dd className="shrink-0 whitespace-nowrap font-semibold">{receiptAmount(line.amount)}</dd>
        </div>
      ))}
    </dl>
  );
}
