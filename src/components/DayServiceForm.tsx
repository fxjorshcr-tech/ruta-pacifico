"use client";

import { useEffect, useState } from "react";
import DatePicker from "@/components/DatePicker";
import PhoneInput from "@/components/PhoneInput";
import { useLocale } from "@/components/LocaleProvider";
import { localePath } from "@/lib/i18n";
import { useSafeRouter } from "@/lib/safeNavigation";
import { whatsappUrl } from "@/lib/contact";
import { earliestPickupDate } from "@/lib/leadTime";
import {
  DAY_SERVICES,
  LAS_CATALINAS_DAY,
  dayServiceDateProblem,
  dayServicePrice,
  formatClock,
  pickupZoneOf,
  type DayServiceId,
} from "@/lib/dayServices";
import { DAY_SERVICE_LIMITS, dayServiceDateMessage } from "@/lib/dayServiceBooking";
import { childSeatsPrice, sanitizeChildSeats, type ChildSeats } from "@/lib/childSeats";
import { ChildSeatPicker } from "@/components/ChildSeats";
import { DAY_SERVICE_FORM, dayServiceWhatsAppText } from "@/i18n/dayServices";
import { BOOKING } from "@/i18n/booking";
import { CHECKOUT } from "@/i18n/checkout";

const FIELD =
  "mt-2 w-full rounded-xl border border-black/10 bg-light-surface px-4 py-3 text-sm text-foreground outline-none transition focus:border-sunset-orange focus:ring-2 focus:ring-sunset-orange/20";
const LABEL = "text-sm font-medium text-foreground/70";
const GROUP_LABEL = "mb-3 text-sm font-semibold text-foreground/70";
const STEP_BUTTON =
  "flex h-10 w-10 items-center justify-center rounded-full border-2 text-foreground transition disabled:cursor-not-allowed disabled:opacity-30";

function Stepper({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  removeLabel,
  addLabel,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  removeLabel: string;
  addLabel: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border-2 border-black/5 bg-white p-5">
      <div className="min-w-0 flex-1">
        <div className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-foreground/40">{label}</div>
        <div className="text-xs text-foreground/50">{hint}</div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={removeLabel}
          className={`${STEP_BUTTON} border-black/10 hover:border-sunset-orange hover:text-sunset-orange`}
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
          </svg>
        </button>
        <span className="w-7 text-center text-xl font-bold tabular-nums text-foreground">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={addLabel}
          className={`${STEP_BUTTON} border-sunset-orange/30 bg-sunset-orange/5 text-sunset-orange hover:border-sunset-orange hover:bg-sunset-orange hover:text-white`}
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m7-7H5" />
          </svg>
        </button>
      </div>
    </div>
  );
}

/**
 * Booking form of a full-day service (src/lib/dayServices.ts), shared by
 * /private-driver-la-fortuna and /las-catalinas-day-trip. It posts to
 * /api/day-service, which prices and saves the day, and then sends the
 * customer to the checkout's pay-by-link screen to pay by card. The total
 * shown here (the day, the guide and the child seats) is for the eye only:
 * the server computes its own.
 */
export default function DayServiceForm({ service }: { service: DayServiceId }) {
  const locale = useLocale();
  const router = useSafeRouter();
  const t = DAY_SERVICE_FORM[locale];
  const tb = BOOKING[locale].form;
  const tc = CHECKOUT[locale].details;
  const config = DAY_SERVICES[service];
  const isFortuna = service === "la-fortuna-driver";
  const kind = isFortuna ? "fortuna" : "catalinas";

  const [date, setDate] = useState("");
  const [time, setTime] = useState<string>(config.defaultTime);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  // Child seats (src/lib/childSeats.ts): optional and paid, per seat for the
  // day. Chosen by the customer once the group has children.
  const [childSeats, setChildSeats] = useState<ChildSeats | undefined>(undefined);
  const seats = sanitizeChildSeats(childSeats, children);
  const [zone, setZone] = useState("");
  const [hotel, setHotel] = useState("");
  const [guide, setGuide] = useState(false);
  const [plan, setPlan] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The offer email links here with ?zone=<area>: open with it chosen.
  useEffect(() => {
    if (isFortuna) return;
    const asked = pickupZoneOf(new URLSearchParams(window.location.search).get("zone"));
    if (asked) setZone((current) => current || asked.zone);
  }, [isFortuna]);

  const pax = adults + children;
  const total = dayServicePrice(service, isFortuna && guide) + childSeatsPrice(seats);
  // Earliest bookable day, read from the real clock on every render like the
  // transfer form: it only feeds the calendar popup, which opens on a click.
  const minDate = new Date(earliestPickupDate() + "T00:00:00");
  // Closed day, holiday window or a date that fell behind the noon cutoff
  // while the page was open: said under the date as soon as it is picked.
  const dateProblem = date ? dayServiceDateProblem(date, undefined, pax, service) : null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    if (!date) {
      setError(t.chooseDate);
      return;
    }
    const problem = dayServiceDateProblem(date, undefined, pax, service);
    if (problem) {
      setError(dayServiceDateMessage(problem, date, locale));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/day-service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service,
          date,
          time,
          adults,
          children,
          zone: isFortuna ? undefined : zone,
          hotel,
          plan,
          guide: isFortuna ? guide : undefined,
          childSeats: seats,
          name,
          email,
          phone,
          locale,
        }),
      });
      const data = (await res.json().catch(() => null)) as { bookingId?: string; error?: string } | null;
      if (!res.ok || !data?.bookingId) throw new Error(data?.error ?? t.errorGeneric);
      // Same screen the owner's payment links open: the saved day, ready to pay.
      router.push(localePath(locale, `/private-shuttle/checkout?pay=${encodeURIComponent(data.bookingId)}`));
    } catch (err) {
      setSubmitting(false);
      setError(err instanceof Error && err.message ? err.message : t.errorGeneric);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
      {/* Day + pickup time */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className={GROUP_LABEL}>{t.day}</div>
          <DatePicker
            value={date}
            onChange={(iso) => {
              setDate(iso);
              setError(null);
            }}
            minDate={minDate}
          />
        </div>
        <div>
          <label htmlFor="day-time" className={`block ${GROUP_LABEL}`}>
            {t.time}
          </label>
          <select
            id="day-time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="min-h-[5.75rem] w-full cursor-pointer rounded-2xl border-2 border-black/5 bg-white px-5 text-base font-semibold text-foreground outline-none transition hover:border-sunset-orange/40 focus:border-sunset-orange focus:ring-4 focus:ring-sunset-orange/15"
          >
            {config.times.map((slot) => (
              <option key={slot} value={slot}>
                {formatClock(slot, locale)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="mt-3 text-xs text-foreground/50">
        {tb.leadTimeHint} {t.timeHint[kind]}
      </p>
      {dateProblem && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {dayServiceDateMessage(dateProblem, date, locale)}
        </p>
      )}

      {/* Travellers */}
      <div className="mt-8">
        <div className={GROUP_LABEL}>{t.travelers}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Stepper
            label={tb.adults}
            hint={tb.adultsHint}
            value={adults}
            onChange={setAdults}
            min={1}
            max={config.maxPax - children}
            removeLabel={tb.removeAdult}
            addLabel={tb.addAdult}
          />
          <Stepper
            label={tb.children}
            hint={tb.childrenHint}
            value={children}
            onChange={(n) => {
              // One child fewer takes a seat with it.
              setChildren(n);
              setChildSeats((current) => sanitizeChildSeats(current, n));
            }}
            min={0}
            max={config.maxPax - adults}
            removeLabel={tb.removeChild}
            addLabel={tb.addChild}
          />
        </div>
        {/* Child seats: shown as soon as a child travels. */}
        <ChildSeatPicker
          childCount={children}
          value={seats}
          onChange={setChildSeats}
          day
          disabled={submitting}
          className="mt-4 rounded-2xl border-2 border-black/5 bg-light-surface p-5"
        />
        <p className="mt-3 text-xs text-foreground/50">
          {t.paxLimit}{" "}
          <a href={whatsappUrl(dayServiceWhatsAppText(service, locale))} className="font-semibold text-sunset-orange hover:text-sunset-red">
            {t.paxLimitCta}
          </a>
        </p>
      </div>

      {/* Where, and what */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {!isFortuna && (
          <div>
            <label htmlFor="day-zone" className={LABEL}>
              {t.zone}
            </label>
            <select id="day-zone" required value={zone} onChange={(e) => setZone(e.target.value)} className={FIELD}>
              <option value="" disabled>
                {t.zonePlaceholder}
              </option>
              {LAS_CATALINAS_DAY.pickupZones.map((z) => (
                <option key={z.zone} value={z.zone}>
                  {z.short}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className={isFortuna ? "sm:col-span-2" : undefined}>
          <label htmlFor="day-hotel" className={LABEL}>
            {t.hotel}
          </label>
          <input
            id="day-hotel"
            type="text"
            required
            maxLength={DAY_SERVICE_LIMITS.hotel}
            value={hotel}
            onChange={(e) => setHotel(e.target.value)}
            placeholder={t.hotelPlaceholder}
            className={FIELD}
          />
        </div>

        {isFortuna && (
          <label
            htmlFor="day-guide"
            className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-5 transition sm:col-span-2 ${
              guide ? "border-sunset-orange bg-sunset-orange/5" : "border-black/5 bg-white hover:border-sunset-orange/40"
            }`}
          >
            <input
              id="day-guide"
              type="checkbox"
              checked={guide}
              onChange={(e) => setGuide(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-sunset-orange"
            />
            <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{t.guideTitle}</span>
            <span className="shrink-0 text-sm font-bold text-sunset-orange">{t.guidePrice}</span>
          </label>
        )}

        <div className="sm:col-span-2">
          <label htmlFor="day-plan" className={LABEL}>
            {t.plan[kind]} <span className="text-foreground/40">{tb.optional}</span>
          </label>
          <textarea
            id="day-plan"
            rows={3}
            maxLength={DAY_SERVICE_LIMITS.plan}
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            placeholder={t.planPlaceholder[kind]}
            className={`${FIELD} resize-none`}
          />
          <p className="mt-2 text-xs text-foreground/50">{t.planHint[kind]}</p>
        </div>
      </div>

      {/* Your details */}
      <div className="mt-8">
        <div className={GROUP_LABEL}>{t.details}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="day-name" className={LABEL}>
              {tc.name}
            </label>
            <input
              id="day-name"
              type="text"
              required
              autoComplete="name"
              maxLength={DAY_SERVICE_LIMITS.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="day-email" className={LABEL}>
              {tc.email}
            </label>
            <input
              id="day-email"
              type="email"
              required
              autoComplete="email"
              maxLength={DAY_SERVICE_LIMITS.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={FIELD}
            />
          </div>
          <div>
            <label htmlFor="day-phone" className={LABEL}>
              {tc.phone}
            </label>
            <div className="mt-2">
              <PhoneInput id="day-phone" value={phone} onChange={setPhone} required />
            </div>
          </div>
        </div>
      </div>

      {/* Total + submit */}
      <div className="mt-8 flex flex-col gap-4 rounded-2xl bg-foreground p-5 text-white sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-white/50">{t.total}</div>
          <div className="text-3xl font-bold tabular-nums" aria-live="polite">
            US${total}
          </div>
          <div className="mt-1 text-xs text-white/50">{t.totalNote}</div>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-sunset-red via-sunset-orange to-sunset-gold px-8 py-4 text-sm font-bold text-white shadow-lg shadow-sunset-orange/25 transition hover:shadow-xl hover:shadow-sunset-orange/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? t.submitting : t.submit(total)}
        </button>
      </div>
      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <p className="mt-4 text-xs text-foreground/50">{t.payNote}</p>
    </form>
  );
}
