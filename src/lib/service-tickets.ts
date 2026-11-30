import { z } from "zod";
import { isValidCpfCnpj } from "./format";

export const SERVICE_BUCKET = "store-service-tickets";
export const SERVICE_STATES = [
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
] as const;
export const TICKET_STATUSES = {
  new: "Novo",
  in_review: "Em análise",
  closed: "Concluído",
} as const;
export const WARRANTY_LABELS = {
  in_warranty: "Dentro da garantia",
  out_of_warranty: "Fora da garantia",
  unsure: "Não sei informar",
} as const;
export const ATTACHMENT_LABELS = {
  invoice: "Nota fiscal",
  serial: "Etiqueta com nº de série",
  problem: "Foto ou vídeo do problema",
} as const;
export const ATTACHMENT_KINDS = ["invoice", "serial", "problem"] as const;
export const ATTACHMENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;
const digits = (v: string) => v.replace(/\D/g, "");
export const formatServiceCep = (v: string) =>
  digits(v)
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, "$1-$2");
export function serviceToday() {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export const ticketPayloadSchema = z.object({
  name: z.string().trim().min(3, "Informe seu nome completo.").max(120),
  cpf: z
    .string()
    .transform(digits)
    .refine((v) => v.length === 11 && isValidCpfCnpj(v), "Informe um CPF válido."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(180),
  phone: z
    .string()
    .transform(digits)
    .refine((v) => /^(?:55)?\d{10,11}$/.test(v), "Informe o telefone com DDD."),
  cep: z
    .string()
    .transform(digits)
    .refine((v) => v.length === 8, "Informe um CEP com 8 dígitos."),
  address: z.string().trim().min(4, "Informe o endereço e número.").max(250),
  state: z.enum(SERVICE_STATES, { error: "Selecione o estado." }),
  city: z.string().trim().min(2, "Informe a cidade.").max(100),
  purchase_date: z
    .string()
    .refine(
      (v) =>
        /^\d{4}-\d{2}-\d{2}$/.test(v) &&
        !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) &&
        new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v &&
        v >= "1970-01-01" &&
        v <= serviceToday(),
      "Confira a data da compra.",
    ),
  product_line: z.string().trim().min(1, "Selecione a linha do produto.").max(60),
  warranty: z.enum(["in_warranty", "out_of_warranty", "unsure"], {
    error: "Selecione a situação da garantia.",
  }),
  subject: z.string().trim().min(3, "Informe o assunto.").max(160),
  message: z.string().trim().min(10, "Descreva o problema com pelo menos 10 caracteres.").max(4000),
});
export type TicketPayload = z.infer<typeof ticketPayloadSchema>;
export const attachmentSchema = z.object({
  kind: z.enum(ATTACHMENT_KINDS),
  name: z.string().max(180),
  path: z.string().max(300),
  content_type: z.enum(ATTACHMENT_TYPES),
  size: z
    .number()
    .int()
    .positive()
    .max(25 * 1024 * 1024),
});
export type TicketAttachment = z.infer<typeof attachmentSchema>;
export const ticketRecordSchema = z.object({
  version: z.literal(1),
  id: z.string().uuid(),
  store_id: z.string().uuid(),
  section_id: z.string().min(1).max(80),
  product_id: z.string().uuid().optional(),
  protocol: z.string().max(50),
  created_at: z.string().datetime(),
  fingerprint: z.string().length(64),
  body_hash: z.string().length(64),
  payload: ticketPayloadSchema,
  attachments: z.array(attachmentSchema).length(3),
});
export type TicketRecord = z.infer<typeof ticketRecordSchema>;
export const ticketStatusSchema = z.object({
  status: z.enum(["new", "in_review", "closed"]),
  updated_at: z.string().datetime(),
  updated_by: z.string().uuid(),
});
export function ticketFileError(
  kind: (typeof ATTACHMENT_KINDS)[number],
  file: Pick<File, "name" | "size" | "type"> | null,
): string | null {
  if (!file || !file.size) return `Adicione o arquivo: ${ATTACHMENT_LABELS[kind]}.`;
  const allowed =
    kind === "invoice"
      ? ["image/jpeg", "image/png", "image/webp", "application/pdf"]
      : kind === "serial"
        ? ["image/jpeg", "image/png", "image/webp"]
        : ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
  if (!allowed.includes(file.type)) return `${ATTACHMENT_LABELS[kind]}: formato não suportado.`;
  if (file.size > (file.type.startsWith("video/") ? 25 : 8) * 1024 * 1024)
    return `${ATTACHMENT_LABELS[kind]}: máximo ${file.type.startsWith("video/") ? 25 : 8} MB.`;
  return null;
}
