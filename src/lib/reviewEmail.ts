import { sendEmail, escapeHtml, getAdminRecipients, EMAIL_FONT_STACK, EMAIL_FONT_LINK } from "@/lib/email";
import { HTML_LANG, INTL_LOCALE, type Locale } from "@/lib/i18n";
import { GOOGLE_REVIEW_URL, RESERVATIONS_EMAIL } from "@/lib/contact";
import { isDayServiceLeg } from "@/lib/reminderEmail";
import { REVIEW_EMAIL } from "@/i18n/reviewEmail";
import type { ReviewRequest } from "@/lib/reviewRequest";

/**
 * The review request: one short email after the customer's last service,
 * with a single button to our Google profile's "write a review" form. Who
 * gets it and when is decided in src/lib/reviewRequest.ts; it is sent by
 * the daily /api/cron/booking-reminder run.
 */

const SITE_URL = "https://rutapacifico.com";
const ORANGE = "#e36414";
const DARK = "#1a1a1a";

type Copy = (typeof REVIEW_EMAIL)[Locale];

function longDate(iso: string, locale: Locale): string {
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(INTL_LOCALE[locale], { weekday: "long", month: "long", day: "numeric" });
}

export function renderReviewEmail(
  input: ReviewRequest,
): { subject: string; html: string; text: string; locale: Locale } {
  const locale: Locale = input.customerLanguage === "es" ? "es" : "en";
  const t: Copy = REVIEW_EMAIL[locale];
  const firstName = input.customerName.split(/\s+/)[0] || (locale === "es" ? "viajero" : "traveler");
  const many = input.rides > 1;
  const subject = t.subject(firstName);
  const thanks = input.afterAirport
    ? many ? t.thanks.airportMany : t.thanks.airport
    : many ? t.thanks.otherMany : t.thanks.other;
  // A full-day service is stored with its name where a transfer has its drop-off.
  const day = isDayServiceLeg({ dropoffLocation: input.dropoffLocation });
  const rows: Array<{ label: string; value: string }> = [
    { label: t.labels.date, value: longDate(input.serviceDate, locale) },
    ...(input.pickupLocation ? [{ label: day ? t.labels.pickup : t.labels.from, value: input.pickupLocation }] : []),
    ...(input.dropoffLocation ? [{ label: day ? t.labels.service : t.labels.to, value: input.dropoffLocation }] : []),
    ...(input.driverFirstName ? [{ label: t.labels.driver, value: input.driverFirstName }] : []),
  ];
  const cardTitle = many ? t.cardTitle.many : t.cardTitle.one;
  const tip = t.tip(input.driverFirstName);

  const html = `<!DOCTYPE html>
<html lang="${HTML_LANG[locale]}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">${EMAIL_FONT_LINK}<title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f6f3ee;font-family:${EMAIL_FONT_STACK};">
  <div style="display:none;max-height:0;overflow:hidden;color:#f6f3ee;">${escapeHtml(t.preheader)}</div>
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#f6f3ee;"><tr><td align="center" style="padding:20px 10px;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,.06);">
    <tr><td style="background:linear-gradient(135deg,#c2410c 0%,${ORANGE} 60%,#f59e0b 100%);padding:30px 28px;text-align:center;">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.8);">Ruta Pacifico</div>
      <h1 style="margin:8px 0 0;font-size:24px;line-height:1.25;color:#fff;">${escapeHtml(t.title)}</h1>
    </td></tr>
    <tr><td style="padding:26px 28px 16px;font-size:15px;color:${DARK};line-height:1.6;">
      <p style="margin:0 0 8px;font-weight:700;">${escapeHtml(t.hello(firstName))}</p>
      <p style="margin:0;color:#444;">${escapeHtml(thanks)}</p>
    </td></tr>
    <tr><td style="padding:0 28px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #ececec;border-radius:14px;overflow:hidden;background:#fff;">
        <tr><td style="padding:16px 20px;border-left:4px solid ${ORANGE};">
          <div style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${ORANGE};">${escapeHtml(cardTitle)}</div>
          <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;table-layout:fixed;">
            ${rows
              .map(
                (r) =>
                  `<tr><td style="width:84px;padding:5px 12px 5px 0;font-size:13px;color:#8a8a8a;vertical-align:top;">${escapeHtml(r.label)}</td><td style="padding:5px 0;text-align:right;font-size:14px;color:${DARK};word-break:break-word;">${escapeHtml(r.value)}</td></tr>`,
              )
              .join("")}
          </table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:0 28px 6px;font-size:15px;color:#444;line-height:1.6;">
      <p style="margin:0;">${escapeHtml(t.ask)}</p>
    </td></tr>
    <tr><td align="center" style="padding:16px 28px 8px;">
      <a href="${GOOGLE_REVIEW_URL}" style="display:inline-block;background:${ORANGE};color:#fff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:999px;">${escapeHtml(t.button)}</a>
      <p style="margin:12px 0 0;font-size:13px;color:#8a8a8a;line-height:1.5;">${escapeHtml(tip)}</p>
    </td></tr>
    <tr><td style="padding:14px 28px 28px;font-size:15px;color:#444;line-height:1.6;">
      <p style="margin:0;">${escapeHtml(t.notRight)}</p>
      <p style="margin:14px 0 0;font-weight:700;color:${DARK};">${escapeHtml(t.signOff)}</p>
    </td></tr>
  </table>
  <p style="margin:16px 0 0;font-size:12px;color:#9a9a9a;">${escapeHtml(t.once)}</p>
  <p style="margin:6px 0 0;font-size:12px;color:#9a9a9a;">${escapeHtml(t.footer)} · <a href="mailto:${RESERVATIONS_EMAIL}" style="color:#9a9a9a;">${RESERVATIONS_EMAIL}</a> · <a href="${SITE_URL}" style="color:#9a9a9a;">rutapacifico.com</a></p>
  </td></tr></table>
</body></html>`;

  const text = [
    t.hello(firstName),
    "",
    thanks,
    "",
    cardTitle,
    ...rows.map((r) => `${r.label}: ${r.value}`),
    "",
    t.ask,
    "",
    `${t.button}: ${GOOGLE_REVIEW_URL}`,
    tip,
    "",
    t.notRight,
    "",
    t.signOff,
    "",
    t.once,
  ].join("\n");

  return { subject, html, text, locale };
}

/** Send the request now. Returns whether Resend took it. Never throws. */
export async function sendReviewEmail(input: ReviewRequest): Promise<boolean> {
  try {
    if (!/\S+@\S+\.\S+/.test(input.email || "")) return false;
    const { subject, html, text } = renderReviewEmail(input);
    const r = await sendEmail({
      to: input.email,
      subject,
      html,
      text,
      // "Reply to this email and tell me" has to reach the owner.
      replyTo: getAdminRecipients()[0] ?? RESERVATIONS_EMAIL,
    });
    if (!r.ok) console.error("[Email] Review request failed:", r.error);
    return r.ok;
  } catch (err) {
    console.error("[Email] Review request threw:", err);
    return false;
  }
}
