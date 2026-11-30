import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Paperclip } from "lucide-react";
import { createServiceTicket } from "@/lib/service-tickets.functions";
import {
  ATTACHMENT_KINDS,
  ATTACHMENT_LABELS,
  SERVICE_STATES,
  WARRANTY_LABELS,
  formatServiceCep,
  serviceToday,
  ticketFileError,
  ticketPayloadSchema,
} from "@/lib/service-tickets";

export default function ServiceTicketForm({
  storeId,
  sectionId,
  productId,
  cep,
  lines,
  preview = false,
}: {
  storeId: string;
  sectionId: string;
  productId?: string | undefined;
  cep: string;
  lines: string[];
  preview?: boolean;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [protocol, setProtocol] = useState("");
  const [fileNames, setFileNames] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const requestId = useRef("");
  const submitting = useRef(false);
  const root = useRef<HTMLElement | null>(null);
  function input(
    name: string,
    label: string,
    options: { type?: string; placeholder?: string; max?: number; auto?: string } = {},
  ) {
    return (
      <label className="service-ticket-field" key={name}>
        <span>
          {label} <span aria-hidden="true">*</span>
        </span>
        <input
          name={name}
          type={options.type ?? "text"}
          placeholder={options.placeholder}
          autoComplete={options.auto}
          maxLength={options.max ?? 180}
          required
          aria-invalid={!!fieldErrors[name]}
          aria-describedby={fieldErrors[name] ? `${sectionId}-${name}-error` : undefined}
          {...(name === "cep"
            ? {
                defaultValue: formatServiceCep(cep),
                inputMode: "numeric" as const,
                onInput: (e: FormEvent<HTMLInputElement>) => {
                  e.currentTarget.value = formatServiceCep(e.currentTarget.value);
                },
              }
            : name === "cpf" || name === "phone"
              ? { inputMode: "numeric" as const }
              : name === "purchase_date"
                ? { max: serviceToday() }
                : {})}
        />
        {fieldErrors[name] && <small id={`${sectionId}-${name}-error`}>{fieldErrors[name]}</small>}
      </label>
    );
  }
  async function submit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    if (submitting.current) return;
    if (preview) {
      setError("A prévia não envia chamados. Use a loja publicada para solicitar atendimento.");
      return;
    }
    if (!(e.currentTarget instanceof HTMLFormElement)) return;
    const form = new FormData(e.currentTarget);
    const parsed = ticketPayloadSchema.safeParse(Object.fromEntries(form));
    const errors: Record<string, string> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    for (const kind of ATTACHMENT_KINDS) {
      const file = form.get(kind);
      const problem = ticketFileError(kind, typeof file === "string" || !file ? null : file);
      if (problem) errors[kind] = problem;
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setError("Confira os campos destacados antes de enviar.");
      root.current?.querySelector<HTMLElement>(`[name="${Object.keys(errors)[0]}"]`)?.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    setError("");
    requestId.current ||= crypto.randomUUID();
    form.set("request_id", requestId.current);
    form.set("store_id", storeId);
    form.set("section_id", sectionId);
    if (productId) form.set('product_id', productId);
    try {
      const result = await createServiceTicket({ data: form });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setProtocol(result.protocol);
    } catch {
      setError(
        "Não foi possível confirmar o envio. Seus dados continuam no formulário; tente novamente.",
      );
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }
  if (protocol)
    return (
      <div className="service-ticket-success" role="status">
        <CheckCircle2 size={36} aria-hidden />
        <h3>Chamado enviado</h3>
        <p>Recebemos sua solicitação para análise.</p>
        <p>
          Guarde seu protocolo: <strong>{protocol}</strong>
        </p>
      </div>
    );
  const FormRoot = preview ? 'div' : 'form';
  return (
    <FormRoot
      ref={(node: HTMLElement | null) => { root.current = node; }}
      className="service-ticket-form"
      onSubmit={preview ? undefined : submit}
      onKeyDown={preview ? e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); setError('A prévia não envia chamados. Use a loja publicada para solicitar atendimento.'); } } : undefined}
      onChange={() => {
        if (!submitting.current) requestId.current = "";
      }}
      {...(!preview ? { noValidate: true } : {})}
      role={preview ? 'form' : undefined}
      aria-label="Formulário de assistência técnica"
      aria-busy={pending}
    >
      <p>Preencha os dados abaixo. Nossa equipe analisará sua solicitação.</p>
      <fieldset disabled={pending} className="service-ticket-group">
        <legend>Dados pessoais</legend>
        {input("name", "Nome", { placeholder: "Digite seu nome completo", max: 120, auto: "name" })}
        {input("cpf", "CPF", { placeholder: "Somente números", max: 14, auto: "off" })}
        {input("email", "E-mail", { type: "email", placeholder: "seu@email.com", auto: "email" })}
        {input("phone", "Telefone", {
          type: "tel",
          placeholder: "Telefone com DDD",
          max: 20,
          auto: "tel",
        })}
      </fieldset>
      <fieldset disabled={pending} className="service-ticket-group">
        <legend>Endereço</legend>
        {input("cep", "CEP", { placeholder: "00000-000", max: 9, auto: "postal-code" })}
        {input("address", "Endereço", {
          placeholder: "Rua, número e complemento",
          max: 250,
          auto: "street-address",
        })}
        <label className="service-ticket-field">
          <span>Estado *</span>
          <select name="state" defaultValue="" required aria-invalid={!!fieldErrors["state"]}>
            <option value="">Selecione</option>
            {SERVICE_STATES.map((uf) => (
              <option key={uf}>{uf}</option>
            ))}
          </select>
          {fieldErrors["state"] && <small>{fieldErrors["state"]}</small>}
        </label>
        {input("city", "Cidade", { placeholder: "Sua cidade", max: 100, auto: "address-level2" })}
      </fieldset>
      <fieldset disabled={pending} className="service-ticket-group">
        <legend>Dados do produto</legend>
        {input("purchase_date", "Data da compra", { type: "date" })}
        <label className="service-ticket-field">
          <span>Linha *</span>
          <select
            name="product_line"
            defaultValue=""
            required
            aria-invalid={!!fieldErrors["product_line"]}
          >
            <option value="">Selecione</option>
            {lines.map((line) => (
              <option key={line}>{line}</option>
            ))}
          </select>
          {fieldErrors["product_line"] && <small>{fieldErrors["product_line"]}</small>}
        </label>
        <label className="service-ticket-field">
          <span>Garantia *</span>
          <select name="warranty" defaultValue="" required aria-invalid={!!fieldErrors["warranty"]}>
            <option value="">Selecione</option>
            {Object.entries(WARRANTY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {fieldErrors["warranty"] && <small>{fieldErrors["warranty"]}</small>}
        </label>
        {input("subject", "Assunto", { placeholder: "Informe um assunto", max: 160 })}
        <label className="service-ticket-field">
          <span>Mensagem *</span>
          <textarea
            name="message"
            rows={5}
            maxLength={4000}
            placeholder="Descreva o problema"
            required
            aria-invalid={!!fieldErrors["message"]}
          />
          {fieldErrors["message"] && <small>{fieldErrors["message"]}</small>}
        </label>
      </fieldset>
      <fieldset disabled={pending} className="service-ticket-group">
        <legend>Anexos</legend>
        {ATTACHMENT_KINDS.map((kind) => (
          <label key={kind} className="service-ticket-upload">
            <Paperclip size={23} aria-hidden />
            <span>
              <strong>{ATTACHMENT_LABELS[kind]} *</strong>
              <span>
                {fileNames[kind] ||
                  (kind === "problem" ? "Adicionar foto ou vídeo" : "Adicionar arquivo legível")}
              </span>
              <small>
                {kind === "invoice"
                  ? "JPG, PNG, WebP ou PDF · até 8 MB"
                  : kind === "serial"
                    ? "JPG, PNG ou WebP · até 8 MB"
                    : "Imagem até 8 MB · vídeo MP4, WebM ou MOV até 25 MB"}
              </small>
            </span>
            <input
              name={kind}
              type="file"
              required
              aria-label={ATTACHMENT_LABELS[kind]}
              aria-invalid={!!fieldErrors[kind]}
              accept={
                kind === "invoice"
                  ? "image/jpeg,image/png,image/webp,application/pdf"
                  : kind === "serial"
                    ? "image/jpeg,image/png,image/webp"
                    : "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
              }
              onChange={(e) =>
                setFileNames((names) => ({ ...names, [kind]: e.target.files?.[0]?.name ?? "" }))
              }
            />
            {fieldErrors[kind] && (
              <small className="service-ticket-upload-error">{fieldErrors[kind]}</small>
            )}
          </label>
        ))}
      </fieldset>
      <div className="service-ticket-honeypot" aria-hidden="true">
        <label>
          Site
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="service-ticket-privacy">
        * Campos obrigatórios. Os dados e anexos serão usados pela equipe da loja para analisar este
        atendimento.
      </p>
      {error && (
        <p role="alert" className="service-ticket-error">
          {error}
        </p>
      )}
      <button
        className="service-locator-button"
        data-store-button=""
        type={preview ? 'button' : 'submit'}
        onClick={preview ? () => setError('A prévia não envia chamados. Use a loja publicada para solicitar atendimento.') : undefined}
        disabled={pending}
      >
        {pending ? (
          <>
            <Loader2 size={18} className="animate-spin" aria-hidden />
            Enviando chamado…
          </>
        ) : (
          "Enviar chamado"
        )}
      </button>
    </FormRoot>
  );
}
