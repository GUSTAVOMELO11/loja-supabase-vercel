import { CARD_PROVIDERS } from "../payment-methods";
import { providerSpec } from "./catalog";
import { missingGatewayFields, type GatewaySettings } from "./gateway-settings";

export const GATEWAY_VALIDATION_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export type GatewayValidation = { configuration_version: number; ok: boolean; reason: string | null; checked_at: string };
export type ActivationMethod = "pix" | "card";

/**
 * Methods each gateway can be activated for: Pix when the catalog has a Pix adapter,
 * card only when the checkout card adapter is ready. Mirrored by public.gateway_supports_method.
 */
export function gatewayMethods(provider: string): ActivationMethod[] {
  const spec = providerSpec(provider);
  if (spec.id === "none" || !spec.supportsPix) return [];
  const card = CARD_PROVIDERS.some((p) => p.id === provider && p.ready);
  return card ? ["pix", "card"] : ["pix"];
}
export const hasSafeActivation = (provider: string) => gatewayMethods(provider).length > 0;

export function gatewayActivationBlock(row: GatewaySettings & { configuration_version: number }, validation: GatewayValidation | null, now = Date.now(), method?: ActivationMethod): string | null {
  const methods = gatewayMethods(row.provider);
  const name = providerSpec(row.provider).name;
  if (!methods.length) return "Este gateway não possui integração de cobrança disponível.";
  if (method && !methods.includes(method)) return `${name} não suporta ${method === "card" ? "cartão" : "Pix"} nesta plataforma.`;
  const missing = missingGatewayFields(row);
  if (missing.length) return `Credenciais obrigatórias ausentes: ${missing.join(", ")}.`;
  if (!validation) return `Teste a conexão da ${name} para salvar a validação antes de ativar.`;
  if (validation.configuration_version !== row.configuration_version) return "As credenciais mudaram após o último teste. Teste a conexão novamente.";
  if (!validation.ok) return validation.reason || "O último teste de conexão falhou. Teste novamente antes de ativar.";
  const age = now - Date.parse(validation.checked_at);
  if (!Number.isFinite(age) || age < 0 || age >= GATEWAY_VALIDATION_MAX_AGE_MS) return "A validação expirou. Teste a conexão novamente (validade de 24 horas).";
  return null;
}

/** Only known credential-free messages may cross the server boundary. */
export function activationFailure(code?: string, provider?: string, method?: ActivationMethod): string {
  const spec = providerSpec(provider ?? "none");
  const name = spec.id === "none" ? "do gateway" : `da ${spec.name}`;
  const required = spec.fields.filter((f) => f.required).map((f) => f.label).join(", ");
  const messages: Record<string, string> = {
    GW_NOT_CONFIGURED: "Gateway não cadastrado nesta loja. Salve as credenciais primeiro.",
    GW_CREDENTIALS_MISSING: required ? `Credenciais não configuradas: ${required}.` : "Credenciais não configuradas.",
    GW_VALIDATION_MISSING: `Teste não encontrado. Teste a conexão ${name} antes de ativar.`,
    GW_VALIDATION_FAILED: "O último teste de conexão falhou (credenciais inválidas ou API indisponível). Teste novamente antes de ativar.",
    GW_CONFIGURATION_CHANGED: "As credenciais mudaram após o teste. Teste a conexão novamente.",
    GW_VALIDATION_EXPIRED: "A validação expirou. Teste a conexão novamente (validade de 24 horas).",
    GW_UNSUPPORTED: spec.id !== "none" && method ? `${spec.name} não suporta ${method === "card" ? "cartão" : "Pix"} nesta plataforma.` : "Gateway incompatível com o método selecionado.",
    GW_ADMIN_REQUIRED: "Erro de autorização: acesso restrito ao administrador.",
    GW_STORE_MISSING: "Loja não encontrada.",
  };
  return messages[code ?? ""] ?? "Falha no banco de dados ao atualizar o gateway ativo. A configuração anterior foi mantida.";
}
