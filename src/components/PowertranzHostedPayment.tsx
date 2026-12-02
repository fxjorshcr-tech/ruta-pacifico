"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import PaymentBadges from "@/components/PaymentBadges";
import { PAYMENT } from "@/i18n/payment";
import { isBillingComplete, parseBillingAddress, type BillingAddress } from "@/lib/billingAddress";

/**
 * Card step of the checkout, powered by BAC Credomatic / Powertranz
 * (SPI + 3-D Secure 2.x + Hosted Payment Page).
 *
 *   1. POST /api/powertranz/start { bookingId } → RedirectData (HTML)
 *   2. Render it in an <iframe srcdoc>. Powertranz shows its hosted card
 *      form there and runs 3-D Secure (frictionless or challenge).
 *   3. Powertranz posts the result to /api/powertranz/callback inside that
 *      iframe; the callback finalises the charge and postMessages the
 *      outcome back to this page.
 *   4. ok → onSuccess(). Declined → message, retry (a brand-new session) and,
 *      only then, the "email me a payment link" fallback.
 *
 * Card data never touches our DOM or our servers.
 */
interface Props {
  bookingId: string;
  amount: number;
  onSuccess: (result: { redirectUrl?: string }) => void;
  onPayLater?: () => void;
  /** The server says this booking is already paid (back button after a payment). */
  onAlreadyPaid?: () => void;
}

/** Powertranz's SPI token lives 5 minutes; stop the customer a little earlier than the gateway does. */
const SESSION_MS = 5 * 60 * 1000 - 15 * 1000;

/** Where the address is remembered while the tab lives, so a retry does not ask for it again. */
const BILLING_KEY = "ptz_billing_address";

function savedBilling(): BillingAddress | null {
  try {
    const parsed = parseBillingAddress(JSON.parse(window.sessionStorage.getItem(BILLING_KEY) || "null"));
    return parsed && isBillingComplete(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

type Stage =
  // Before the hosted card page opens, the card's billing address is asked for.
  | { kind: "billing" }
  | { kind: "loading" }
  | { kind: "iframe"; tx: string; html: string }
  | { kind: "checking"; tx: string }
  | { kind: "approved" }
  | { kind: "failed"; message: string; canRetry: boolean }
  | { kind: "expired" }
  | { kind: "unavailable" };

interface ResultMessage {
  type: "powertranz:result";
  tx: string;
  ok: boolean;
  status: "approved" | "declined" | "error" | "duplicate";
  message: string;
  redirectUrl?: string;
}

const Spinner = () => (
  <div className="h-8 w-8 animate-spin rounded-full border-4 border-sunset-orange/20 border-t-sunset-orange" />
);

export default function PowertranzHostedPayment({ bookingId, amount, onSuccess, onPayLater, onAlreadyPaid }: Props) {
  const locale = useLocale();
  const t = PAYMENT[locale];

  const [stage, setStage] = useState<Stage>({ kind: "loading" });
  // The address the session is opened with; a ref so "Try again" reuses it.
  const billingRef = useRef<BillingAddress | null>(null);
  const [form, setForm] = useState<BillingAddress>({ line1: "", postalCode: "" });
  const [payLaterState, setPayLaterState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  // What the server actually sent to the gateway; the prop is the estimate until then.
  const [serverAmount, setServerAmount] = useState<number | null>(null);
  const currentTx = useRef<string | null>(null);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const onAlreadyPaidRef = useRef(onAlreadyPaid);
  onAlreadyPaidRef.current = onAlreadyPaid;
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const unavailableCopy = useRef(t.unavailable);
  unavailableCopy.current = t.unavailable;

  const start = useCallback(async () => {
    setStage({ kind: "loading" });
    currentTx.current = null;
    try {
      const res = await fetch("/api/powertranz/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, locale, billing: billingRef.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 503 || data?.code === "not_configured") {
        setStage({ kind: "unavailable" });
        return;
      }
      if (res.status === 409) {
        setStage({ kind: "approved" });
        onAlreadyPaidRef.current?.();
        return;
      }
      if (!res.ok || !data?.redirectData || !data?.transactionId) {
        setStage({ kind: "failed", message: data?.error || unavailableCopy.current, canRetry: true });
        return;
      }
      currentTx.current = data.transactionId;
      if (typeof data.amount === "number") setServerAmount(data.amount);
      setExpiresAt(Date.now() + SESSION_MS);
      setStage({ kind: "iframe", tx: data.transactionId, html: data.redirectData });
    } catch {
      setStage({ kind: "failed", message: unavailableCopy.current, canRetry: true });
    }
  }, [bookingId, locale]);

  // On entry: if the address was already given in this tab the payment opens
  // right away; otherwise it is asked for first.
  useEffect(() => {
    if (!billingRef.current) billingRef.current = savedBilling();
    if (billingRef.current) {
      setForm(billingRef.current);
      start();
    } else {
      setStage({ kind: "billing" });
    }
  }, [start]);

  // Not a <form>: this step lives inside the checkout's own form, and a form
  // inside a form is invalid HTML (submitting it would submit the outer one).
  const submitBilling = () => {
    const address = parseBillingAddress(form);
    if (!address || !isBillingComplete(address)) return;
    billingRef.current = address;
    try {
      window.sessionStorage.setItem(BILLING_KEY, JSON.stringify(address));
    } catch {
      /* no storage (private mode): it is asked again after a reload */
    }
    start();
  };

  const onBillingKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    submitBilling();
  };

  // Session clock: swap the frame for an "expired" notice before the
  // gateway's token dies (which otherwise leaves a blank frame).
  useEffect(() => {
    if (stage.kind !== "iframe" || !expiresAt) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= expiresAt) setStage({ kind: "expired" });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [stage.kind, expiresAt]);

  // Outcome posted by the callback page rendered inside the iframe (same origin).
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data as ResultMessage | undefined;
      if (!msg || msg.type !== "powertranz:result") return;
      if (currentTx.current && msg.tx && msg.tx !== currentTx.current) return;
      if (msg.ok) {
        setStage({ kind: "approved" });
        onSuccessRef.current({ redirectUrl: msg.redirectUrl });
        return;
      }
      if (msg.status === "duplicate" && msg.tx) {
        setStage({ kind: "checking", tx: msg.tx });
        return;
      }
      setStage({ kind: "failed", message: msg.message, canRetry: true });
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, []);

  // Recovery: poll /status until the attempt settles.
  const checkingTx = stage.kind === "checking" ? stage.tx : null;
  useEffect(() => {
    if (!checkingTx) return;
    let cancelled = false;
    let attempts = 0;
    const tick = async () => {
      attempts += 1;
      try {
        const res = await fetch(`/api/powertranz/status?tx=${encodeURIComponent(checkingTx)}&lang=${locale}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data?.ok) {
          setStage({ kind: "approved" });
          onSuccessRef.current({ redirectUrl: data.redirectUrl });
          return;
        }
        if (data?.status && data.status !== "initiated" && data.status !== "authenticating") {
          setStage({ kind: "failed", message: data.message || unavailableCopy.current, canRetry: true });
          return;
        }
      } catch {
        /* keep polling */
      }
      if (attempts < 10) setTimeout(tick, 2000);
      else setStage({ kind: "failed", message: unavailableCopy.current, canRetry: true });
    };
    tick();
    return () => {
      cancelled = true;
    };
  }, [checkingTx, locale]);

  const requestPayLater = async () => {
    setPayLaterState("sending");
    try {
      const res = await fetch("/api/powertranz/pay-later", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });
      if (!res.ok) throw new Error("pay-later failed");
      setPayLaterState("sent");
      onPayLater?.();
    } catch {
      setPayLaterState("failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 text-xs text-foreground/60">
        <div className="flex items-center gap-2">
          <svg className="h-4 w-4 text-green-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z" />
          </svg>
          <span>{t.trustHeader}</span>
        </div>
        <span className="font-semibold text-foreground">{t.amount((serverAmount ?? amount).toFixed(2))}</span>
      </div>

      {stage.kind === "iframe" && expiresAt !== null && expiresAt - now <= 120_000 && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
          ⏱ {t.expiresIn(`${Math.floor(Math.max(0, expiresAt - now) / 60000)}:${String(Math.floor((Math.max(0, expiresAt - now) % 60000) / 1000)).padStart(2, "0")}`)}
        </p>
      )}

      {stage.kind === "expired" && (
        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">{t.expiredTitle}</p>
          <p className="text-sm text-amber-800">{t.expiredBody}</p>
          <button
            type="button"
            onClick={() => start()}
            className="w-full rounded-xl bg-sunset-orange px-4 py-3 text-sm font-semibold text-white transition hover:bg-sunset-gold"
          >
            {t.reopen}
          </button>
        </div>
      )}

      {stage.kind === "billing" && (
        <div className="space-y-3 rounded-2xl border border-black/5 bg-white p-4">
          <div>
            <p className="text-sm font-semibold text-foreground">{t.billingTitle}</p>
            <p className="mt-1 text-xs text-foreground/60">{t.billingHint}</p>
          </div>
          <label className="block text-xs font-medium text-foreground/70">
            {t.billingLine1}
            <input
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              autoComplete="billing address-line1"
              placeholder={t.billingLine1Placeholder}
              maxLength={50}
              onKeyDown={onBillingKey}
              className="mt-1 block h-11 w-full rounded-xl border border-black/10 px-3 text-sm text-foreground"
            />
          </label>
          <label className="block text-xs font-medium text-foreground/70">
            {t.billingPostal}
            <input
              value={form.postalCode}
              onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              autoComplete="billing postal-code"
              maxLength={12}
              onKeyDown={onBillingKey}
              className="mt-1 block h-11 w-full rounded-xl border border-black/10 px-3 text-sm text-foreground"
            />
          </label>
          <button
            type="button"
            onClick={submitBilling}
            disabled={!isBillingComplete(form)}
            className="w-full rounded-xl bg-sunset-orange px-4 py-3 text-sm font-semibold text-white transition hover:bg-sunset-gold disabled:opacity-50"
          >
            {t.billingContinue}
          </button>
        </div>
      )}

      {(stage.kind === "loading" || stage.kind === "checking") && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-foreground/60">
          <Spinner />
          <p className="text-sm">{stage.kind === "loading" ? t.loading : t.checking}</p>
          {stage.kind === "checking" && <p className="text-xs text-amber-700">{t.dontRefresh}</p>}
        </div>
      )}

      {stage.kind === "approved" && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-green-700">
          <p className="text-sm font-semibold">{t.approved}</p>
        </div>
      )}

      {(stage.kind === "iframe" || stage.kind === "failed") && billingRef.current && (
        <p className="text-xs text-foreground/60">
          {t.billingSummary} {[billingRef.current.line1, billingRef.current.postalCode].filter(Boolean).join(", ")}{" · "}
          <button type="button" onClick={() => setStage({ kind: "billing" })} className="font-medium text-sunset-orange underline">
            {t.billingChange}
          </button>
        </p>
      )}

      {stage.kind === "iframe" && (
        <p className="rounded-xl border border-black/5 bg-white px-3 py-2 text-xs text-foreground/60">⏳ {t.afterSubmit}</p>
      )}

      {stage.kind === "iframe" && (
        <div className="overflow-hidden rounded-2xl border border-black/5 bg-white">
          {/* RedirectData is a complete HTML document from Powertranz. srcDoc
              keeps it same-origin so the callback page can reach
              window.parent; the form inside posts to Powertranz / the bank. */}
          <iframe
            key={stage.tx}
            title="Secure payment — Powertranz"
            srcDoc={stage.html}
            className="w-full border-0"
            style={{ minHeight: 720 }}
            allow="payment"
          />
        </div>
      )}

      {stage.kind === "failed" && (
        <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-semibold text-red-900">{t.failedTitle}</p>
          <p className="text-sm text-red-800">{stage.message}</p>
          {stage.canRetry && (
            <p className="rounded-md border border-red-100 bg-white/60 p-2.5 text-xs text-red-800/90">{t.bankTip}</p>
          )}
          {stage.canRetry && (
            <button
              type="button"
              onClick={() => start()}
              className="w-full rounded-xl bg-sunset-orange px-4 py-3 text-sm font-semibold text-white transition hover:bg-sunset-gold"
            >
              {t.retry}
            </button>
          )}
        </div>
      )}

      {stage.kind === "unavailable" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">{t.unavailable}</p>
        </div>
      )}

      {/* Payment-link fallback — ONLY once the card step failed or the gateway is unavailable. */}
      {(stage.kind === "failed" || stage.kind === "unavailable") && (
        <div className="space-y-2">
          {payLaterState === "sent" ? (
            <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{t.payLaterSent}</p>
          ) : (
            <button
              type="button"
              onClick={requestPayLater}
              disabled={payLaterState === "sending"}
              className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-foreground transition hover:border-sunset-orange hover:text-sunset-orange disabled:opacity-60"
            >
              {payLaterState === "sending" ? t.sending : stage.kind === "unavailable" ? t.payLaterUnavailable : t.payLater}
            </button>
          )}
          {payLaterState === "failed" && <p className="text-xs text-red-700">{t.payLaterFailed}</p>}
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 border-t border-black/5 pt-3 text-[11px] text-foreground/50 sm:flex-row sm:items-center">
        <span>🔒 {t.hostedNote}</span>
        <PaymentBadges locale={locale} variant="checkout" className="shrink-0" />
      </div>
    </div>
  );
}
