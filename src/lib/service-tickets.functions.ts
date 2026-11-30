import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
import { requireAdminAuth } from "./admin-auth-middleware";
import { ATTACHMENT_KINDS } from "./service-tickets";

export const createServiceTicket = createServerFn({ method: "POST" })
  .inputValidator((data: FormData) => {
    if (!(data instanceof FormData)) throw new Error("Formulário inválido.");
    return data;
  })
  .handler(async ({ data }) => {
    const { getRequestHeader, setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const { submitServiceTicket } = await import("./service-tickets.server");
    return submitServiceTicket(
      data,
      getRequestHeader("cf-connecting-ip") ||
        getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ||
        "unknown",
    );
  });
const scope = z.object({ store_id: z.string().uuid() });
const request = scope.extend({ id: z.string().uuid() });
type AdminContext = {
  userId: string;
  supabase: SupabaseClient<Database>;
};
async function authorized(context: AdminContext, store: string) {
  // Use the same verified user client and live role/store rules as the panel.
  const client = context.supabase;
  const { data: admin, error } = await client.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !admin) throw new Error("Acesso restrito ao administrador.");
  const { data: row, error: denied } = await client
    .from("store_settings")
    .select("id")
    .eq("id", store)
    .maybeSingle();
  if (denied || !row) throw new Error("Loja não encontrada.");
}
export const getServiceTickets = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) =>
    scope.extend({ page: z.number().int().min(0).max(10000).default(0) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await authorized(context, data.store_id);
    const { listServiceTickets } = await import("./service-tickets.server");
    return listServiceTickets(data.store_id, data.page);
  });
export const getServiceTicket = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) => request.parse(d))
  .handler(async ({ data, context }) => {
    await authorized(context, data.store_id);
    const { readServiceTicket, serviceTicketStatus } = await import("./service-tickets.server");
    const row = await readServiceTicket(data.store_id, data.id);
    if (!row) throw new Error("Chamado não encontrado nesta loja.");
    // Internal quota/idempotency hashes never leave the server.
    const { fingerprint: _fingerprint, body_hash: _bodyHash, ...ticket } = row;
    return { ...ticket, status: await serviceTicketStatus(data.store_id, data.id) };
  });
export const updateServiceTicket = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) =>
    request.extend({ status: z.enum(["new", "in_review", "closed"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await authorized(context, data.store_id);
    const { changeServiceTicket } = await import("./service-tickets.server");
    return changeServiceTicket(data.store_id, data.id, data.status, context.userId);
  });
export const getServiceAttachment = createServerFn({ method: "POST" })
  .middleware([requireAdminAuth])
  .inputValidator((d: unknown) => request.extend({ kind: z.enum(ATTACHMENT_KINDS) }).parse(d))
  .handler(async ({ data, context }) => {
    await authorized(context, data.store_id);
    const { serviceAttachmentUrl } = await import("./service-tickets.server");
    return serviceAttachmentUrl(data.store_id, data.id, data.kind);
  });
