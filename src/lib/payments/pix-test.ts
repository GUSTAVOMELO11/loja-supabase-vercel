import { z } from "zod";
import { digits, isValidCpfCnpj } from "@/lib/format";
import { PAYMENT_PROVIDERS, type PaymentProviderId } from "./catalog";
import type { PixTestDiagnostic } from "./pix-test-diagnostic";

export type PixTestProvider = Exclude<PaymentProviderId, "none">;

export function parsePixTestMoney(value: string): number {
  let text = value.trim().replace(/^R\$\s*/, "");
  if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return NaN;
  return Math.round(Number(text) * 100);
}
export const pixTestTargetSchema = z.object({
  store_id: z.uuid(),
  provider: z
    .string()
    .refine(
      (value): value is PixTestProvider =>
        PAYMENT_PROVIDERS.some((p) => p.id === value && p.supportsPix),
      "Gateway não disponível para Pix.",
    ),
});
const phoneSchema = z
  .string()
  .transform((value) => {
    const number = digits(value);
    return /^55\d{10,11}$/.test(number) ? number.slice(2) : number;
  })
  .refine((value) => /^\d{10,11}$/.test(value), "Informe um telefone válido com DDD.");
export const pixTestProfileSchema = z
  .object({
    customer: z.object({
      name: z.string().trim().min(3, "Informe seu nome completo.").max(120),
      email: z.email("Informe um e-mail válido.").max(160),
      document: z
        .string()
        .transform(digits)
        .refine(isValidCpfCnpj, "Confira o CPF/CNPJ informado."),
      phone: phoneSchema,
    }),
    address: z.object({
      zip_code: z
        .string()
        .transform(digits)
        .refine((value) => /^\d{8}$/.test(value), "Confira o CEP."),
      street: z.string().trim().min(2, "Informe a rua ou avenida.").max(160),
      street_number: z.string().trim().min(1, "Informe o número ou s/n.").max(20),
      complement: z.string().trim().max(120).default(""),
      neighborhood: z.string().trim().min(2, "Informe o bairro.").max(100),
      city: z.string().trim().min(2, "Informe a cidade.").max(100),
      state: z.enum(
        [
          "AC",
          "AL",
          "AP",
          "AM",
          "BA",
          "CE",
          "DF",
          "ES",
          "GO",
          "MA",
          "MT",
          "MS",
          "MG",
          "PA",
          "PB",
          "PR",
          "PE",
          "PI",
          "RJ",
          "RN",
          "RS",
          "RO",
          "RR",
          "SC",
          "SP",
          "SE",
          "TO",
        ],
        "Selecione o estado.",
      ),
      country: z.literal("BR").default("BR"),
    }),
    amount_cents: z.number().int().min(1, "Informe o valor do teste.").max(1000000),
    shipping_cents: z.number().int().min(0).default(0),
  })
  .refine(
    (value) => value.shipping_cents < value.amount_cents,
    "O valor total deve incluir o produto e o frete.",
  );

export type PixTestProfile = z.infer<typeof pixTestProfileSchema>;
export type PixTestAttempt = {
  id: string;
  provider: string;
  environment: string;
  configuration_version: number;
  status: "creating" | "generated" | "refused" | "uncertain" | "paid" | "expired";
  amount_cents: number;
  shipping_cents: number;
  created_at: string;
  transaction_id: string | null;
  result: {
    diagnostic?: PixTestDiagnostic;
    error?: string;
    qr_code?: string | null;
    copy_paste?: string | null;
    expires_at?: string | null;
    provider_status?: string;
  };
};
export type PixTestSettings = {
  profile: (PixTestProfile & { updated_at: string }) | null;
  environment: string;
  configuration_version: number;
  attempts: PixTestAttempt[];
};

/** Never substitute another field or claim the customer is at fault without provider evidence. */
export function pixTestGuidance(attempt: PixTestAttempt): string {
  if (attempt.status === "creating" || attempt.status === "uncertain")
    return "A geração ainda precisa ser confirmada. Confira esta referência no painel do gateway antes de iniciar outro teste.";
  if (attempt.status === "generated")
    return "Pix gerado. O gateway aceitou esta solicitação. Você não precisa pagar para testar a geração.";
  if (attempt.status === "paid")
    return "Pagamento confirmado pelo gateway para esta cobrança de teste.";
  if (attempt.status === "expired")
    return "O prazo deste Pix terminou. Você pode iniciar um novo teste.";
  if (attempt.result.diagnostic?.http_status === null)
    return "A solicitação não foi enviada ao gateway. Confira a validação abaixo.";
  const fields = attempt.result.diagnostic?.fields ?? [];
  if (fields.some((field) => /(?:cpf|cnpj|document)/i.test(field)))
    return "O gateway apontou um problema no documento. Confira o CPF/CNPJ usado no teste.";
  if (fields.some((field) => /email/i.test(field)))
    return "O gateway apontou um problema no e-mail usado no teste.";
  if (fields.some((field) => /phone/i.test(field)))
    return "O gateway apontou um problema no telefone. Confira o número e o DDD.";
  if (
    attempt.result.diagnostic?.http_status === 401 ||
    attempt.result.diagnostic?.http_status === 403
  )
    return "O gateway recusou a autenticação ou a permissão. Confira as credenciais e a liberação da conta.";
  return "O gateway recusou a solicitação. Veja o retorno abaixo para identificar o motivo.";
}

export const pixTestStatusLabel: Record<PixTestAttempt["status"], string> = {
  creating: "Gerando Pix",
  generated: "Pix gerado",
  refused: "Solicitação recusada",
  uncertain: "Aguardando confirmação",
  paid: "Pago",
  expired: "Expirado",
};
