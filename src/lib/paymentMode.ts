// Does the site charge the card itself? One switch for the whole app.
//
// On: the checkout opens the BAC Credomatic (Powertranz) card step and the
// booking is confirmed when the charge is approved.
// Off: the checkout keeps the "confirm now, we email the payment link" flow.
// The customer gets the "booking received" email and the team gets the
// "New booking" alert, to send the payment link (BAC Compra Click) by hand.
//
// Paused from 2026-12-20 to 2027-01-01 (owner's rule). Can't Wait Travel's
// merchant account started declining every charge on 2026-12-18 (ISO 12,
// with 3-D Secure approved) once its month reached about US$15,000 approved.
// This account had no such decline, but passed the same amount on
// 2026-12-20, so the owner paused it too rather than risk declined
// customers. Resumed on 2027-01-01, with the new month. If ISO 12 shows up,
// or the month nears that amount, set CARD_PAYMENTS_PAUSED to true and
// deploy; nothing else needs to change.

/** True while the site must not attempt any card charge. */
export const CARD_PAYMENTS_PAUSED: boolean = false;

/** True when the checkout shows the card step (the env flag is read at build time). */
export const CARD_PAYMENTS_ENABLED: boolean =
  !CARD_PAYMENTS_PAUSED && process.env.NEXT_PUBLIC_PAYMENT_PROVIDER === "powertranz";
