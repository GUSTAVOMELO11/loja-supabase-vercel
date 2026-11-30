import { CARD_PROVIDERS } from "@/lib/payment-methods";
import { PAYMENT_PROVIDERS, type PaymentProviderId } from "./catalog";

export type GatewayMethod = "pix" | "card";
export type GatewayAudit = { id: Exclude<PaymentProviderId, "none">; name: string; method: GatewayMethod; implemented: boolean };
/** Only shipped adapters, not provider marketing capabilities. */
export const GATEWAY_AUDIT: GatewayAudit[] = [
  ...PAYMENT_PROVIDERS.filter(p => p.id !== "none" && p.supportsPix).map(p => ({ id: p.id as Exclude<PaymentProviderId, "none">, name: p.name, method: "pix" as const, implemented: true })),
  ...CARD_PROVIDERS.filter(p => p.id !== "none").map(p => ({ id: p.id as Exclude<PaymentProviderId, "none">, name: p.name, method: "card" as const, implemented: p.ready })),
];
export function filterGateways(method: GatewayMethod, search: string) {
  const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const query = normalize(search.trim());
  const list = GATEWAY_AUDIT.filter(g => g.method === method && normalize(`${g.name} ${g.method === "pix" ? "Pix" : "cartão crédito card"}`).includes(query));
  if (!query) return list;
  const rank = (name: string) => (normalize(name).startsWith(query) ? 0 : normalize(name).includes(query) ? 1 : 2);
  return [...list].sort((a, b) => rank(a.name) - rank(b.name));
}
export function gatewayManagementStatus(input: { implemented: boolean; configured: boolean; selected: boolean; enabled: boolean; testing?: boolean; connection?: boolean }) {
  if (!input.implemented) return "Indisponível";
  if (input.testing) return "Em teste";
  if (input.selected && input.enabled && input.configured) return "Ativo";
  if (!input.configured) return "Requer configuração";
  return "Disponível";
}