"use client";

import { useLocale } from "@/components/LocaleProvider";
import { CHILD_SEATS, tripSeatLine } from "@/i18n/childSeats";
import type { TripItem } from "@/lib/booking";
import {
  CHILD_SEAT_KINDS,
  CHILD_SEAT_PRICES,
  childSeatsPrice,
  childrenOn,
  countChildSeats,
  sanitizeChildSeats,
  type ChildSeats,
} from "@/lib/childSeats";

const NO_SEATS: ChildSeats = { infant: 0, seat: 0, booster: 0 };

const STEP_BUTTON =
  "flex h-9 w-9 items-center justify-center rounded-full border-2 transition disabled:cursor-not-allowed disabled:opacity-30";

interface PickerProps {
  /** Children on the trip: the seats never pass them, and with none the picker is not shown. */
  childCount: number;
  value: ChildSeats | undefined;
  /** Called with the cleaned request, or undefined when no seat is left. */
  onChange: (seats: ChildSeats | undefined) => void;
  /** A full-day service: the price is per seat for the day. */
  day?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * The child seats of one trip (src/lib/childSeats.ts): a stepper for each
 * kind of seat with its price, the age each one is usually for and the
 * reminder that the family can bring its own. Nothing is preselected: the
 * customer decides. The amounts shown are for the eye only; the server
 * works out what is charged.
 */
export function ChildSeatPicker({ childCount, value, onChange, day = false, disabled = false, className = "" }: PickerProps) {
  const locale = useLocale();
  const t = CHILD_SEATS[locale];
  if (childCount <= 0) return null;

  const seats = sanitizeChildSeats(value, childCount) ?? NO_SEATS;
  const total = countChildSeats(seats);
  const amount = childSeatsPrice(seats);
  const set = (kind: keyof ChildSeats, n: number) => onChange(sanitizeChildSeats({ ...seats, [kind]: n }, childCount));

  return (
    <div className={className}>
      <div className="text-sm font-medium text-foreground/70">
        {t.title} <span className="text-foreground/40">{t.optional}</span>
      </div>
      <p className="mt-1 text-xs text-foreground/60">{t.picker.intro}</p>
      <div className="mt-2 space-y-2">
        {CHILD_SEAT_KINDS.map((kind) => {
          const n = seats[kind];
          const copy = t.kinds[kind];
          return (
            <div
              key={kind}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition ${
                n > 0 ? "border-sunset-orange bg-sunset-orange/5" : "border-black/10 bg-white"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-foreground">{copy.name}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-foreground/50">{copy.age}</div>
                <div className="mt-0.5 text-xs font-bold text-sunset-orange">{t.picker.each(CHILD_SEAT_PRICES[kind])}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => set(kind, n - 1)}
                  disabled={disabled || n <= 0}
                  aria-label={t.picker.remove(copy.name)}
                  className={`${STEP_BUTTON} border-black/10 text-foreground hover:border-sunset-orange hover:text-sunset-orange`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
                  </svg>
                </button>
                <span className="w-6 text-center text-lg font-bold tabular-nums text-foreground" aria-live="polite">
                  {n}
                </span>
                <button
                  type="button"
                  onClick={() => set(kind, n + 1)}
                  disabled={disabled || total >= childCount}
                  aria-label={t.picker.add(copy.name)}
                  className={`${STEP_BUTTON} border-sunset-orange/30 bg-sunset-orange/5 text-sunset-orange hover:border-sunset-orange hover:bg-sunset-orange hover:text-white`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m7-7H5" />
                  </svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {amount > 0 && (
        <p className="mt-2 text-sm font-semibold text-foreground" aria-live="polite">
          {t.picker.subtotal(amount)}
        </p>
      )}
      <p className="mt-2 text-xs text-foreground/60">
        {day ? t.picker.perDay : t.picker.perTransfer} {t.picker.ages}
      </p>
      <p className="mt-1 text-xs text-foreground/60">{t.picker.own}</p>
    </div>
  );
}

interface TripProps {
  trip: TripItem;
  /**
   * Called when the customer changes the seats. Without it the component
   * only says what the trip carries (the cart, a saved booking, the
   * confirmation).
   */
  onChange?: (seats: ChildSeats | undefined) => void;
  /** With `onChange`: shown, but not changeable right now (the booking is being sent). */
  disabled?: boolean;
  /**
   * Which notice a trip with children and no seats gets: in the cart the
   * seats can still be added at checkout; on a saved booking we add them.
   */
  notice?: "cart" | "saved";
  className?: string;
}

/**
 * The child seats of one trip of a booking. Editable: the picker. Read-only:
 * one line with the seats and what they add, or, when children travel and
 * no seat was added, a short notice with the prices and how to add them.
 * Renders nothing for a trip without children.
 */
export default function TripChildSeats({ trip, onChange, disabled = false, notice = "saved", className = "" }: TripProps) {
  const locale = useLocale();
  const t = CHILD_SEATS[locale];
  const childCount = childrenOn(trip);
  if (childCount <= 0) return null;
  const day = Boolean(trip.dayService);

  if (onChange) {
    return (
      <ChildSeatPicker
        childCount={childCount}
        value={trip.childSeats}
        onChange={onChange}
        day={day}
        disabled={disabled}
        className={className}
      />
    );
  }

  const line = tripSeatLine(trip, locale);
  if (line) {
    return (
      <div className={`flex items-baseline justify-between gap-3 text-sm ${className}`}>
        <span className="text-foreground/70">
          <span className="font-semibold text-foreground">{t.title}</span>{" "}
          <span className="text-foreground/50">({line.list})</span>
        </span>
        <span className="shrink-0 whitespace-nowrap font-bold text-sunset-orange">+${line.amount}</span>
      </div>
    );
  }

  return (
    <p className={`flex items-start gap-2 text-xs leading-relaxed text-foreground/60 ${className}`}>
      <svg className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground/40" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
      </svg>
      <span>{notice === "cart" ? t.none.cart : t.none.saved(day)}</span>
    </p>
  );
}
