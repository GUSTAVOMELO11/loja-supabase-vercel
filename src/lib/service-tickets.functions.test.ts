import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  admin: true,
  store: true,
  middleware: [] as unknown[],
  list: vi.fn(),
  read: vi.fn(),
  change: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const b = {
      middleware: (m: unknown[]) => {
        state.middleware.push(m);
        return b;
      },
      inputValidator: () => b,
      handler: (h: unknown) => h,
    };
    return b;
  },
}));
vi.mock("./admin-auth-middleware", () => ({ requireAdminAuth: { verifiedMfa: true } }));
vi.mock("./service-tickets.server", () => ({
  listServiceTickets: state.list,
  readServiceTicket: state.read,
  changeServiceTicket: state.change,
  serviceAttachmentUrl: state.sign,
  serviceTicketStatus: async () => "new",
}));
import {
  getServiceAttachment,
  getServiceTicket,
  getServiceTickets,
  updateServiceTicket,
} from "./service-tickets.functions";
type Handler = (v: { data: Record<string, unknown>; context: unknown }) => Promise<unknown>;
function context() {
  return {
    userId: "admin",
    supabase: {
      rpc: async () => ({ data: state.admin, error: null }),
      from: () => {
        const q = {
          select: () => q,
          eq: () => q,
          maybeSingle: async () => ({ data: state.store ? { id: "selected" } : null, error: null }),
        };
        return q;
      },
    },
  };
}
beforeEach(() => {
  state.admin = true;
  state.store = true;
  vi.clearAllMocks();
});
describe("administrative ticket gates", () => {
  it("attaches the verified MFA middleware to every private operation", () => {
    expect(state.middleware).toHaveLength(4);
    expect(state.middleware.every((m) => JSON.stringify(m).includes("verifiedMfa"))).toBe(true);
  });
  it("rejects a non-admin before listing, reading, updating or signing a file", async () => {
    state.admin = false;
    for (const fn of [
      getServiceTickets,
      getServiceTicket,
      updateServiceTicket,
      getServiceAttachment,
    ])
      await expect(
        (fn as unknown as Handler)({
          data: { store_id: "selected", id: "ticket", page: 0, status: "closed", kind: "invoice" },
          context: context(),
        }),
      ).rejects.toThrow(/administrador/);
    expect(state.list).not.toHaveBeenCalled();
    expect(state.read).not.toHaveBeenCalled();
    expect(state.change).not.toHaveBeenCalled();
    expect(state.sign).not.toHaveBeenCalled();
  });
  it("rejects an inaccessible store before private storage is queried", async () => {
    state.store = false;
    await expect(
      (getServiceTickets as unknown as Handler)({
        data: { store_id: "other", page: 0 },
        context: context(),
      }),
    ).rejects.toThrow(/Loja/);
    expect(state.list).not.toHaveBeenCalled();
  });
  it("keeps the selected store and omits internal hashes in the detail response", async () => {
    state.read.mockResolvedValue({
      id: "ticket",
      store_id: "selected",
      fingerprint: "private",
      body_hash: "secret",
      payload: { name: "Cliente" },
    });
    const result = await (getServiceTicket as unknown as Handler)({
      data: { store_id: "selected", id: "ticket" },
      context: context(),
    });
    expect(state.read).toHaveBeenCalledWith("selected", "ticket");
    expect(result).not.toHaveProperty("fingerprint");
    expect(result).not.toHaveProperty("body_hash");
  });
});
