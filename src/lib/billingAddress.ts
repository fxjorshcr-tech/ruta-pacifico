// src/lib/billingAddress.ts
// Dirección de facturación de la tarjeta, pedida antes de abrir la página
// de pago. Se le envía al procesador para que el banco del cliente pueda
// compararla con la que tiene registrada (AVS): un cobro desde otro país
// que llega sin dirección ni código postal es el que más rechazan los bancos
// de Estados Unidos.
//
// Solo calle y código postal, que es lo que el banco compara. No se pide ni
// se envía el país: con país, la verificación 3-D Secure puede exigir además
// el estado, y un dato de más que falle ahí frenaría el pago.
//
// Piezas puras: las usan el formulario (cliente) y /api/powertranz/start
// (servidor), que vuelve a limpiar lo que reciba.

export interface BillingAddress {
  /** Calle y número, como aparece en el estado de cuenta. */
  line1: string;
  postalCode: string;
}

const clean = (value: unknown, max: number) =>
  (typeof value === 'string' ? value : '')
    // Sin saltos de línea ni caracteres de control: va en un JSON hacia el procesador.
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/**
 * Limpia lo que vino del formulario. Devuelve null si no hay nada útil: sin
 * código postal no hay con qué comparar, así que la dirección sola no se envía.
 */
export function parseBillingAddress(raw: unknown): BillingAddress | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const postalCode = clean(data.postalCode, 12).toUpperCase().replace(/[^A-Z0-9 -]/g, '');
  if (postalCode.replace(/[ -]/g, '').length < 3) return null;
  return { line1: clean(data.line1, 50), postalCode };
}

/** ¿El formulario está completo? Calle con número y código postal. */
export function isBillingComplete(address: BillingAddress): boolean {
  return address.line1.trim().length >= 4 && address.postalCode.replace(/[ -]/g, '').length >= 3;
}

/** Los campos de dirección tal como los espera Powertranz dentro de BillingAddress. */
export function gatewayAddressFields(address: BillingAddress | null | undefined): Record<string, string> {
  if (!address) return {};
  return {
    ...(address.line1 ? { Line1: address.line1 } : {}),
    PostalCode: address.postalCode,
  };
}

/** Llave de admin_settings que apaga el envío de la dirección al procesador sin desplegar ('off'). */
export const BILLING_ADDRESS_SWITCH = 'ptz_billing_address';
