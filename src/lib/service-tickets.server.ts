import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { prepareStoreAssistance, publishedAssistanceSection } from "./service-assistance";
import {
  ATTACHMENT_KINDS,
  SERVICE_BUCKET,
  ticketFileError,
  ticketPayloadSchema,
  ticketRecordSchema,
  ticketStatusSchema,
  type TicketAttachment,
  type TicketRecord,
} from "./service-tickets";
import type { StoreSettings } from "./product-types";

const UNAVAILABLE =
  "Não foi possível enviar seu chamado agora. Seus dados continuam no formulário. Tente novamente.";
const missing = (
  e: {
    status?: number | string | undefined;
    statusCode?: number | string | undefined;
    message?: string | undefined;
  } | null,
) =>
  Number(e?.status ?? e?.statusCode) === 404 || /not found|does not exist/i.test(e?.message ?? "");
const duplicate = (
  e: {
    status?: number | string | undefined;
    statusCode?: number | string | undefined;
    message?: string | undefined;
  } | null,
) =>
  Number(e?.status ?? e?.statusCode) === 409 || /already exists|duplicate/i.test(e?.message ?? "");
const storage = () => supabaseAdmin.storage.from(SERVICE_BUCKET);
const ticketPath = (store: string, id: string) => `${store}/tickets/${id}.json`;
const statePath = (store: string, id: string) => `${store}/states/${id}.json`;
export async function ensureServiceBucket() {
  let { data, error } = await supabaseAdmin.storage.getBucket(SERVICE_BUCKET);
  if (error && !missing(error)) throw new Error(UNAVAILABLE);
  if (!data) {
    const created = await supabaseAdmin.storage.createBucket(SERVICE_BUCKET, {
      public: false,
      fileSizeLimit: 25 * 1024 * 1024,
      allowedMimeTypes: [
        "application/json",
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
        "video/mp4",
        "video/webm",
        "video/quicktime",
      ],
    });
    if (created.error && !duplicate(created.error)) throw new Error(UNAVAILABLE);
    ({ data, error } = await supabaseAdmin.storage.getBucket(SERVICE_BUCKET));
  }
  if (error || !data || data.public !== false) throw new Error(UNAVAILABLE);
}
async function readJSON(path: string): Promise<unknown | null> {
  const { data, error } = await storage().download(path);
  if (error) {
    if (missing(error)) return null;
    throw new Error("Não foi possível acessar o chamado.");
  }
  if (!data) throw new Error("Não foi possível acessar o chamado.");
  return JSON.parse(await data.text());
}
export async function readServiceTicket(store: string, id: string): Promise<TicketRecord | null> {
  const raw = await readJSON(ticketPath(store, id));
  if (!raw) return null;
  const ticket = ticketRecordSchema.parse(raw);
  if (
    ticket.store_id !== store ||
    ticket.id !== id ||
    ticket.attachments.some(
      (a) => !a.path.startsWith(`${store}/attachments/${id}/`) || a.path.includes(".."),
    )
  )
    throw new Error("Chamado não encontrado nesta loja.");
  return ticket;
}
export async function serviceTicketStatus(store: string, id: string) {
  const raw = await readJSON(statePath(store, id));
  return raw ? ticketStatusSchema.parse(raw).status : ("new" as const);
}
async function hash(text: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
async function fingerprint(ip: string) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error(UNAVAILABLE);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const value = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`service-ticket:${ip}`),
  );
  return [...new Uint8Array(value)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
/** Atomic upsert:false claims enforce the same quota across worker instances.
 * The limiter stores a keyed IP hash, never a raw IP or customer data. */
async function reserveQuota(store: string, client: string) {
  const hour = new Date()
    .toISOString()
    .slice(0, 13)
    .replace(/[^\dT]/g, "");
  for (let slot = 0; slot < 3; slot++) {
    const { error } = await storage().upload(
      `${store}/limits/${hour}/${client}-${slot}.json`,
      JSON.stringify({ at: new Date().toISOString() }),
      { contentType: "application/json", cacheControl: "0", upsert: false },
    );
    if (!error) return true;
    if (!duplicate(error)) throw new Error(UNAVAILABLE);
  }
  return false;
}
function cleanFilename(name: string) {
  return name.replace(/[\\/\u0000-\u001f\u007f]/g, "_").slice(0, 180) || "arquivo";
}
async function validFileContent(file: File) {
  const a = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const text = new TextDecoder().decode(a);
  if (file.type === "image/jpeg") return a[0] === 255 && a[1] === 216 && a[2] === 255;
  if (file.type === "image/png")
    return [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => a[i] === b);
  if (file.type === "image/webp") return text.startsWith("RIFF") && text.slice(8, 12) === "WEBP";
  if (file.type === "application/pdf") return text.startsWith("%PDF-");
  if (file.type === "video/webm") return [26, 69, 223, 163].every((b, i) => a[i] === b);
  return text.slice(4, 8) === "ftyp";
}
const receipt = (ticket: TicketRecord) => ({ ok: true as const, protocol: ticket.protocol });
export async function submitServiceTicket(form: FormData, ip: string) {
  // Honeypot is checked before validation, uploads and any storage operation.
  if (String(form.get("website") ?? "").trim())
    return { ok: false as const, error: "Não foi possível validar o envio. Recarregue a página." };
  const scope = z
    .object({
      store_id: z.string().uuid(),
      section_id: z.string().min(1).max(80),
      request_id: z.string().uuid(),
      product_id: z.string().uuid().optional(),
    })
    .safeParse(Object.fromEntries(form));
  const payload = ticketPayloadSchema.safeParse(Object.fromEntries(form));
  if (!scope.success || !payload.success)
    return {
      ok: false as const,
      error: payload.error?.issues[0]?.message ?? "Confira os dados do chamado.",
    };
  const files: { kind: (typeof ATTACHMENT_KINDS)[number]; file: File }[] = [];
  for (const kind of ATTACHMENT_KINDS) {
    const raw = form.get(kind);
    if (!raw || typeof raw === "string")
      return { ok: false as const, error: ticketFileError(kind, null)! };
    const error = ticketFileError(kind, raw);
    if (error) return { ok: false as const, error };
    if (!(await validFileContent(raw)))
      return {
        ok: false as const,
        error: "Um dos anexos não corresponde ao formato informado. Escolha um arquivo válido.",
      };
    files.push({ kind, file: raw });
  }
  const { store_id, section_id, request_id, product_id } = scope.data;
  const { data: store, error: storeError } = await supabaseAdmin
    .from("store_settings")
    .select("id,active,home")
    .eq("id", store_id)
    .eq("active", true)
    .maybeSingle();
  if (storeError || !store || !store.active)
    return { ok: false as const, error: "O atendimento desta loja está indisponível." };
  if (product_id) {
    const { data: product, error: productError } = await supabaseAdmin
      .from('products')
      .select('id,store_id,active,catalog')
      .eq('id', product_id)
      .eq('store_id', store_id)
      .eq('active', true)
      .maybeSingle();
    const status = (product?.catalog as { status?: string } | null)?.status;
    if (productError || !product || product.store_id !== store_id || !product.active || (status && status !== 'active'))
      return { ok: false as const, error: 'O atendimento deste produto está indisponível.' };
  }
  const home = prepareStoreAssistance(store as unknown as StoreSettings).home;
  const section = publishedAssistanceSection(home, section_id, product_id);
  if (
    !section ||
    !section.locator?.assistance?.enabled ||
    section.locator.assistance.tickets_enabled === false
  )
    return { ok: false as const, error: "A abertura de chamados está desativada nesta seção." };
  if (
    !(
      section.locator.assistance.line_options ?? ["Lava-louças", "Máquinas de lavar", "Outros"]
    ).includes(payload.data.product_line)
  )
    return { ok: false as const, error: "Selecione uma linha de produto disponível." };
  const uploaded: string[] = [];
  try {
    await ensureServiceBucket();
    const client = await fingerprint(ip);
    const bodyHash = await hash(
      JSON.stringify({
        ...(product_id ? { product_id, section_id } : {}),
        payload: payload.data,
        files: files.map(({ kind, file }) => ({
          kind,
          name: file.name,
          type: file.type,
          size: file.size,
        })),
      }),
    );
    const prior = await readServiceTicket(store_id, request_id);
    if (prior)
      return prior.fingerprint === client && prior.body_hash === bodyHash
        ? receipt(prior)
        : { ok: false as const, error: "Atualize o formulário antes de enviar novamente." };
    if (!(await reserveQuota(store_id, client)))
      return {
        ok: false as const,
        error: "Muitos envios em pouco tempo. Aguarde antes de tentar novamente.",
      };
    const attempt = crypto.randomUUID();
    const attachments: TicketAttachment[] = [];
    for (const { kind, file } of files) {
      const ext: Record<string, string> = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "application/pdf": "pdf",
        "video/mp4": "mp4",
        "video/webm": "webm",
        "video/quicktime": "mov",
      };
      const path = `${store_id}/attachments/${request_id}/${attempt}-${kind}.${ext[file.type]}`;
      const { error } = await storage().upload(path, file, {
        contentType: file.type,
        cacheControl: "0",
        upsert: false,
      });
      if (error) throw new Error(UNAVAILABLE);
      uploaded.push(path);
      attachments.push({
        kind,
        path,
        name: cleanFilename(file.name),
        content_type: file.type as TicketAttachment["content_type"],
        size: file.size,
      });
    }
    const ticket: TicketRecord = {
      version: 1,
      id: request_id,
      store_id,
      section_id,
      ...(product_id ? { product_id } : {}),
      fingerprint: client,
      body_hash: bodyHash,
      created_at: new Date().toISOString(),
      protocol: `AT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${request_id.replace(/-/g, "").slice(0, 12).toUpperCase()}`,
      payload: payload.data,
      attachments,
    };
    const { error } = await storage().upload(
      ticketPath(store_id, request_id),
      JSON.stringify(ticket),
      { contentType: "application/json", cacheControl: "0", upsert: false },
    );
    if (error) {
      const saved = await readServiceTicket(store_id, request_id);
      if (saved?.fingerprint === client && saved.body_hash === bodyHash) {
        const redundant = uploaded.filter(
          (path) => !saved.attachments.some((a) => a.path === path),
        );
        if (redundant.length) await storage().remove(redundant);
        return receipt(saved);
      }
      throw new Error(UNAVAILABLE);
    }
    return receipt(ticket);
  } catch {
    // A timed-out write may have committed. Never remove committed attachments.
    try {
      const saved = await readServiceTicket(store_id, request_id);
      const unused = uploaded.filter((path) => !saved?.attachments.some((a) => a.path === path));
      if (unused.length) await storage().remove(unused);
    } catch {
      /* keep uncertain files private; do not destroy a completed ticket */
    }
    return { ok: false as const, error: UNAVAILABLE };
  }
}

/** Authenticated callers must pass the live role/store gate in .functions.ts. */
export async function listServiceTickets(store: string, page: number) {
  const bucket = await supabaseAdmin.storage.getBucket(SERVICE_BUCKET);
  if (missing(bucket.error)) return { items: [], has_more: false };
  if (bucket.error || bucket.data?.public !== false)
    throw new Error("Não foi possível acessar os chamados.");
  const { data, error } = await storage().list(`${store}/tickets`, {
    limit: 21,
    offset: page * 20,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error) throw new Error("Não foi possível carregar os chamados.");
  const items = await Promise.all(
    (data ?? []).slice(0, 20).map(async (file) => {
      const id = z
        .string()
        .uuid()
        .parse(file.name.replace(/\.json$/, ""));
      const ticket = await readServiceTicket(store, id);
      if (!ticket) throw new Error("Não foi possível carregar um chamado. Atualize a lista.");
      return {
        id,
        protocol: ticket.protocol,
        created_at: ticket.created_at,
        name: ticket.payload.name,
        subject: ticket.payload.subject,
        status: await serviceTicketStatus(store, id),
      };
    }),
  );
  return { items, has_more: (data?.length ?? 0) > 20 };
}
export async function changeServiceTicket(
  store: string,
  id: string,
  status: "new" | "in_review" | "closed",
  user: string,
) {
  if (!(await readServiceTicket(store, id))) throw new Error("Chamado não encontrado nesta loja.");
  const next = ticketStatusSchema.parse({
    status,
    updated_at: new Date().toISOString(),
    updated_by: user,
  });
  const { error } = await storage().upload(statePath(store, id), JSON.stringify(next), {
    contentType: "application/json",
    cacheControl: "0",
    upsert: true,
  });
  if (error) throw new Error("Não foi possível alterar a situação do chamado.");
  return { ok: true as const };
}
export async function serviceAttachmentUrl(
  store: string,
  id: string,
  kind: (typeof ATTACHMENT_KINDS)[number],
) {
  const ticket = await readServiceTicket(store, id);
  const attachment = ticket?.attachments.find((a) => a.kind === kind);
  if (!attachment) throw new Error("Anexo não encontrado nesta loja.");
  const { data, error } = await storage().createSignedUrl(attachment.path, 60, {
    download: attachment.name,
  });
  if (error || !data?.signedUrl) throw new Error("Não foi possível abrir o anexo.");
  return { url: data.signedUrl };
}
