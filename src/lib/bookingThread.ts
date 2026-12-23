/**
 * One email conversation per booking.
 *
 * The emails of a web booking are sent by the site, and the mail provider
 * gives each one a Message-ID nobody here gets to know. So the payment link
 * the owner sends afterwards from the panel had nothing to answer and reached
 * the customer as a separate email, outside the booking's conversation.
 *
 * The id below is one both sides can work out from the booking code. The
 * booking emails carry it in `References`; the payment link from the panel
 * answers it (`in_reply_to` of its row in `mail_inbox`) with the subject
 * "Re: " + the subject of the booking email. With the shared reference and the
 * same subject, the customer's mailbox shows the link inside the conversation
 * of the booking. (Owner's rule, 22-12-2026: "El correo sigue el mismo hilo".)
 *
 * Same id as cwt-web/reservas-app/src/lib/booking-thread.ts, with each
 * brand's domain.
 */
const THREAD_DOMAIN = "rutapacifico.com";

export function bookingThreadId(code: string): string {
  const safe = code.trim().replace(/[^A-Za-z0-9._-]/g, "");
  return `<booking.${safe}@${THREAD_DOMAIN}>`;
}

/** The headers a booking email carries so later emails can join its conversation. */
export function bookingThreadHeaders(code: string): Record<string, string> {
  return { References: bookingThreadId(code) };
}
