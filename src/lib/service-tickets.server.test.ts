// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHomeSection } from "./home-sections";
import { DEFAULT_ASSISTANCE_FLOW } from "./service-locator";
import { SERVICE_BUCKET } from "./service-tickets";
import { createCustomSection } from './product-custom-page';
import type { HomeSettings } from './product-types';
const state = vi.hoisted(() => ({
  objects: new Map<string, string>(),
  bucket: null as null | { public: boolean },
  fail: "",
  live: true,
  enabled: true,
  stores: new Set<string>(),
  home: null as HomeSettings | null,
  product: null as { id:string; store_id:string; active:boolean; catalog:{status:string} } | null,
  uploads: vi.fn(),
  remove: vi.fn(),
}));
const STORE = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const OTHER = "11111111-1111-4111-8111-111111111111";
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let id = "", storeId = '';
      const q = {
        select: () => q,
        eq: (k: string, v: string) => {
          if (k === "id") id = v;
          if (k === 'store_id') storeId = v;
          return q;
        },
        maybeSingle: async () => ({
          data: table === 'products' ? (state.product?.id === id && state.product.store_id === storeId ? state.product : null) : state.stores.has(id)
            ? {
                id,
                active: state.live,
                home: state.home ?? {
                  sections: [
                    {
                      ...createHomeSection("service-locator", "assistencia"),
                      enabled: state.enabled,
                      locator: {
                        ...createHomeSection("service-locator").locator!,
                        assistance: { ...DEFAULT_ASSISTANCE_FLOW, enabled: state.enabled },
                      },
                    },
                  ],
                },
              }
            : null,
          error: null,
        }),
      };
      return q;
    },
    storage: {
      getBucket: async () =>
        state.bucket ? { data: state.bucket, error: null } : { data: null, error: { status: 404 } },
      createBucket: async (_name: string, options: { public: boolean }) => {
        state.bucket = { public: options.public };
        return { data: state.bucket, error: null };
      },
      from: (name: string) => {
        if (name !== "store-service-tickets") throw Error("Wrong bucket");
        return {
          upload: async (path: string, value: string | File, options: { upsert: boolean }) => {
            state.uploads(path);
            if (state.fail && path.includes(state.fail)) return { error: { status: 500 } };
            if (!options.upsert && state.objects.has(path)) return { error: { status: 409 } };
            state.objects.set(path, typeof value === "string" ? value : "file");
            return { error: null };
          },
          download: async (path: string) =>
            state.objects.has(path)
              ? { data: new Blob([state.objects.get(path)!]), error: null }
              : { data: null, error: { status: 404 } },
          remove: async (paths: string[]) => {
            state.remove(paths);
            for (const path of paths) state.objects.delete(path);
            return { error: null };
          },
          list: async (prefix: string, { offset, limit }: { offset: number; limit: number }) => ({
            data: [...state.objects.keys()]
              .filter((k) => k.startsWith(prefix + "/"))
              .slice(offset, offset + limit)
              .map((k) => ({ name: k.split("/").pop() })),
            error: null,
          }),
          createSignedUrl: async (path: string, seconds: number) => ({
            data: { signedUrl: `https://storage.invalid/${path}?ttl=${seconds}` },
            error: null,
          }),
        };
      },
    },
  },
}));
import {
  changeServiceTicket,
  listServiceTickets,
  readServiceTicket,
  serviceAttachmentUrl,
  submitServiceTicket,
} from "./service-tickets.server";
const valid = {
  name: "Cliente de teste",
  cpf: "529.982.247-25",
  email: "teste@example.com",
  phone: "11999998888",
  cep: "01001-000",
  address: "Rua de teste, 10",
  state: "SP",
  city: "São Paulo",
  purchase_date: "2026-01-02",
  product_line: "Lava-louças",
  warranty: "in_warranty",
  subject: "Produto com problema",
  message: "O produto precisa de análise técnica.",
};
function form(id = crypto.randomUUID()) {
  const data = new FormData();
  for (const [k, v] of Object.entries({
    ...valid,
    store_id: STORE,
    section_id: "assistencia",
    request_id: id,
  }))
    data.set(k, v);
  data.set("invoice", new File(["%PDF-1.4 teste"], "nota.pdf", { type: "application/pdf" }));
  const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  data.set("serial", new File([png], "etiqueta.png", { type: "image/png" }));
  data.set("problem", new File([png], "foto.png", { type: "image/png" }));
  return data;
}
beforeEach(() => {
  state.objects.clear();
  state.bucket = null;
  state.fail = "";
  state.live = true;
  state.enabled = true;
  state.stores = new Set([STORE, OTHER]);
  state.home = null;
  state.product = null;
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only-private-key");
});
describe("private service ticket storage", () => {
  it("commits only once for concurrent retries and removes redundant attempt files", async () => {
    const data = form();
    const [a, b] = await Promise.all([
      submitServiceTicket(data, "same-client"),
      submitServiceTicket(data, "same-client"),
    ]);
    expect(a.ok).toBe(true);
    expect(b).toEqual(a);
    expect([...state.objects.keys()].filter((k) => k.includes("/tickets/"))).toHaveLength(1);
    expect([...state.objects.keys()].filter((k) => k.includes("/attachments/"))).toHaveLength(3);
  });
  it("rolls back attachments when the final ticket write fails and allows a real retry", async () => {
    const data = form();
    state.fail = "/tickets/";
    expect((await submitServiceTicket(data, "retry-client")).ok).toBe(false);
    expect(
      [...state.objects.keys()].filter(
        (k) => k.includes("/tickets/") || k.includes("/attachments/"),
      ),
    ).toHaveLength(0);
    state.fail = "";
    expect((await submitServiceTicket(data, "retry-client")).ok).toBe(true);
  });
  it("creates only a private bucket, commits three attachments then the ticket, and returns a receipt without PII", async () => {
    const data = form();
    const response = await submitServiceTicket(data, "198.51.100.1");
    expect(response).toEqual({ ok: true, protocol: expect.stringMatching(/^AT-/) });
    expect(state.bucket).toEqual({ public: false });
    const id = String(data.get("request_id"));
    const ticket = await readServiceTicket(STORE, id);
    expect(ticket?.payload.cpf).toBe("52998224725");
    expect(ticket?.attachments).toHaveLength(3);
    expect(JSON.stringify(response)).not.toContain("529");
    expect(state.uploads.mock.calls.at(-1)?.[0]).toBe(`${STORE}/tickets/${id}.json`);
    expect(SERVICE_BUCKET).toBe("store-service-tickets");
  });
  it("retries the same submission without a second ticket or quota slot", async () => {
    const data = form();
    const first = await submitServiceTicket(data, "198.51.100.2");
    const count = state.uploads.mock.calls.length;
    expect(await submitServiceTicket(data, "198.51.100.2")).toEqual(first);
    expect(state.uploads).toHaveBeenCalledTimes(count);
    data.set("subject", "Outro assunto");
    expect((await submitServiceTicket(data, "198.51.100.2")).ok).toBe(false);
  });
  it("enforces the quota with atomic unique objects across submissions", async () => {
    for (let i = 0; i < 3; i++)
      expect((await submitServiceTicket(form(), "198.51.100.3")).ok).toBe(true);
    const blocked = await submitServiceTicket(form(), "198.51.100.3");
    expect(blocked).toMatchObject({ ok: false, error: expect.stringMatching(/Muitos envios/) });
    expect([...state.objects.keys()].filter((p) => p.includes("/tickets/"))).toHaveLength(3);
    expect([...state.objects.values()].some((v) => v.includes("198.51.100.3"))).toBe(false);
  });
  it("never stores documents in a bucket that is public", async () => {
    state.bucket = { public: true };
    expect((await submitServiceTicket(form(), "ip")).ok).toBe(false);
    expect(state.uploads).not.toHaveBeenCalled();
  });
  it("rejects missing attachments, invalid CPF, disguised files and honeypot submissions before writes", async () => {
    const a = form();
    a.delete("invoice");
    expect((await submitServiceTicket(a, "ip")).ok).toBe(false);
    const b = form();
    b.set("cpf", "11111111111");
    expect((await submitServiceTicket(b, "ip")).ok).toBe(false);
    const c = form();
    c.set("serial", new File(["<script>bad</script>"], "foto.png", { type: "image/png" }));
    expect((await submitServiceTicket(c, "ip")).ok).toBe(false);
    const d = form();
    d.set("website", "spam");
    expect((await submitServiceTicket(d, "ip")).ok).toBe(false);
    expect(state.uploads).not.toHaveBeenCalled();
  });
  it("checks the published home section and store before accepting a ticket", async () => {
    state.enabled = false;
    expect((await submitServiceTicket(form(), "ip")).ok).toBe(false);
    state.enabled = true;
    const a = form();
    a.set("section_id", "foreign-section");
    expect((await submitServiceTicket(a, "ip")).ok).toBe(false);
    const b = form();
    b.set("store_id", crypto.randomUUID());
    expect((await submitServiceTicket(b, "ip")).ok).toBe(false);
    expect(state.uploads).not.toHaveBeenCalled();
  });
  it('accepts published product assistance, records its scope privately and keeps retries idempotent', async () => {
    const productId=crypto.randomUUID();
    const block=createCustomSection('service_locator');
    block.locator!.section.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:true};
    state.home={product_pages:{[productId]:{mode:'custom',sections:[block]}}};
    state.product={id:productId,store_id:STORE,active:true,catalog:{status:'active'}};
    const data=form();data.set('product_id',productId);data.set('section_id',block.locator!.section.id);
    const first=await submitServiceTicket(data,'product-client');
    expect(first.ok).toBe(true);
    expect(await submitServiceTicket(data,'product-client')).toEqual(first);
    expect((await readServiceTicket(STORE,String(data.get('request_id'))))?.product_id).toBe(productId);
    expect([...state.objects.keys()].filter(k=>k.includes('/tickets/'))).toHaveLength(1);
  });
  it('rejects unknown, foreign, inactive and draft products and hidden or disabled sections before writes', async () => {
    const productId=crypto.randomUUID(), block=createCustomSection('service_locator');
    block.locator!.section.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:true};
    const product={id:productId,store_id:STORE,active:true,catalog:{status:'active'}};
    state.home={product_pages:{[productId]:{mode:'custom',sections:[block]}}};
    const data=form();data.set('product_id',productId);data.set('section_id',block.locator!.section.id);
    for (const candidate of [null,{...product,store_id:OTHER},{...product,active:false},{...product,catalog:{status:'draft'}},{...product,catalog:{status:'archived'}}]) {
      state.product=candidate;
      expect((await submitServiceTicket(data,'product-client')).ok).toBe(false);
    }
    state.product=product;block.hidden=true;
    expect((await submitServiceTicket(data,'product-client')).ok).toBe(false);
    block.hidden=false;block.locator!.section.enabled=false;
    expect((await submitServiceTicket(data,'product-client')).ok).toBe(false);
    block.locator!.section.enabled=true;block.locator!.section.locator!.assistance.tickets_enabled=false;
    expect((await submitServiceTicket(data,'product-client')).ok).toBe(false);
    expect(state.uploads).not.toHaveBeenCalled();
  });
  it("cleans partial uploads and never reports success when an upload fails", async () => {
    state.fail = "-serial";
    const data = form();
    expect((await submitServiceTicket(data, "ip")).ok).toBe(false);
    expect(state.remove).toHaveBeenCalledOnce();
    expect(
      [...state.objects.keys()].filter(
        (k) => k.includes("/tickets/") || k.includes("/attachments/"),
      ),
    ).toHaveLength(0);
  });
  it("lists, updates and signs downloads only under the explicit store path", async () => {
    const data = form();
    await submitServiceTicket(data, "ip");
    const id = String(data.get("request_id"));
    expect((await listServiceTickets(OTHER, 0)).items).toEqual([]);
    await expect(changeServiceTicket(OTHER, id, "closed", OTHER)).rejects.toThrow(/nesta loja/);
    await expect(serviceAttachmentUrl(OTHER, id, "invoice")).rejects.toThrow(/nesta loja/);
    await changeServiceTicket(STORE, id, "in_review", OTHER);
    expect((await listServiceTickets(STORE, 0)).items[0]?.status).toBe("in_review");
    expect((await serviceAttachmentUrl(STORE, id, "invoice")).url).toContain("ttl=60");
  });
});
