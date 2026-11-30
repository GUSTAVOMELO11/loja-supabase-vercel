/** Payment window for newly generated Pix codes throughout the store. */
export const PIX_VALIDITY_MINUTES = 30;
export const PIX_VALIDITY_SECONDS = PIX_VALIDITY_MINUTES * 60;
export const PIX_VALIDITY_MS = PIX_VALIDITY_SECONDS * 1000;

/** Converte a validade do gateway em ms absolutos (UTC). Aceita ISO com/sem fuso e Unix (s ou ms). Sem fuso = horário de Brasília. */
export function parseGatewayDate(v: string | number): number {
  if (typeof v === "number" || /^\d+$/.test(String(v).trim())) {
    const n = Number(v);
    return n < 1e12 ? n * 1000 : n;
  }
  const s = String(v).trim().replace(" ", "T");
  const hasTz = /(Z|[+-]\d{2}:?\d{2})$/i.test(s);
  const withTz = !hasTz && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) ? `${s}-03:00` : s;
  return Date.parse(withTz);
}

/** A shorter bank expiry always wins. Apply only at creation, never on refresh. */
export function newPixWindow(
  charge: { expires_in?: number; expiration_date?: string | null; provider_status?: string },
  now = Date.now(),
) {
  const nativeDate = charge.expiration_date ? parseGatewayDate(charge.expiration_date) : NaN;
  // Some providers send year 0001 as an absent date for an otherwise pending Pix.
  const usableDate = Number.isFinite(nativeDate) && nativeDate >= 0;
  const status = charge.provider_status?.toLowerCase();
  const pending = ["pending", "processing", "waiting_payment", "awaiting_payment", "aguardando_pagamento", "pendente"].includes(status ?? "");
  const positiveTtl = Number.isFinite(charge.expires_in) && (charge.expires_in ?? 0) > 0;
  const seconds =
    positiveTtl
      ? Math.min(PIX_VALIDITY_SECONDS, charge.expires_in!)
      : PIX_VALIDITY_SECONDS;
  // A newly created pending charge can carry a stale date alongside a positive TTL.
  // Prefer that TTL to the contradictory date; never apply this when reopening a code.
  const stalePendingDate = usableDate && nativeDate <= now && pending && positiveTtl;
  const deadline =
    status === "expired"
      ? now
      : Math.min(now + seconds * 1000, usableDate && !stalePendingDate ? nativeDate : Infinity);
  return {
    expires_in: Math.max(0, Math.floor((deadline - now) / 1000)),
    expiration_date: new Date(Math.max(now, deadline)).toISOString(),
  };
}
