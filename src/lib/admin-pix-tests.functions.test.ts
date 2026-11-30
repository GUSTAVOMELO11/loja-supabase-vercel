import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PixTestAttempt, PixTestProfile } from "./payments/pix-test";
import type { GatewayConfig, PixChargeInput } from "./payments/providers.server";

const state = vi.hoisted(() => ({
  from: vi.fn(),
  role: vi.fn(),
  load: vi.fn(),
  create: vi.fn(),
  status: vi.fn(),
  profiles: [] as Record<string, unknown>[],
  attempts: [] as Record<string, unknown>[],
  stores: [] as Record<string, unknown>[],
  failUpdate: false,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: (value: unknown) => unknown = (value) => value;
    const b = {
      middleware: () => b,
      inputValidator: (fn: typeof validator) => {
        validator = fn;
        return b;
      },
      handler:
        (fn: (args: { data: unknown; context: unknown }) => unknown) =>
        async (args: { data: unknown; context: unknown }) =>
          fn({ ...args, data: validator(args.data) }),
    };
    return b;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => new Request("https://store.example/admin/pagamentos"),
}));
vi.mock("@/lib/admin-auth-middleware", () => ({ requireAdminAuth: { fixture: "MFA-required" } }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: state.from } }));
vi.mock("@/lib/payments/resolve.server", () => ({
  loadStorePayment: state.load,
  toGatewayConfig: (row: Record<string, unknown>) => ({
    provider: row["provider"],
    environment: row["environment"],
    secrets: row["secret_data"],
    publicData: row["public_data"],
  }),
}));
vi.mock("@/lib/payments/providers.server", () => ({
  getProvider: () => ({ createPix: state.create, getStatus: state.status }),
}));

import {
  createAdminPixTest,
  getAdminPixTestSettings,
  refreshAdminPixTest,
  saveAdminPixTestProfile,
} from "./admin-pix-tests.functions";

const storeId = "00000000-0000-4000-8000-000000000001";
const otherStore = "00000000-0000-4000-8000-000000000099";
const attemptId = "00000000-0000-4000-8000-000000000002";
const nextId = "00000000-0000-4000-8000-000000000003";
const now = "2026-11-23T12:00:00.000Z";
const profile: PixTestProfile = {
  customer: {
    name: "Cliente Teste",
    email: "cliente@example.com",
    document: "52998224725",
    phone: "11999999999",
  },
  address: {
    street: "Rua de Teste",
    street_number: "10",
    complement: "",
    neighborhood: "Centro",
    city: "São Paulo",
    state: "SP",
    zip_code: "01001000",
    country: "BR",
  },
  amount_cents: 2000,
  shipping_cents: 500,
};
const context = { userId: "00000000-0000-4000-8000-000000000004", supabase: { rpc: state.role } };
const target = { store_id: storeId, provider: "invictuspay" };
const data = { ...target, id: attemptId, configuration_version: 1, profile_updated_at: now };
type Handler<T> = (args: { data: unknown; context: typeof context }) => Promise<T>;
const create = createAdminPixTest as unknown as Handler<PixTestAttempt>;
const refresh = refreshAdminPixTest as unknown as Handler<PixTestAttempt>;
const load = getAdminPixTestSettings as unknown as Handler<{
  profile: PixTestProfile;
  attempts: PixTestAttempt[];
}>;
const save = saveAdminPixTestProfile as unknown as Handler<{ updated_at: string }>;

function query(table: string) {
  let operation = "read";
  let input: Record<string, unknown> = {};
  const filters: [string, unknown][] = [];
  let or = "";
  let count = Infinity;
  const dataset = () =>
    table === "store_settings"
      ? state.stores
      : table === "store_pix_test_profiles"
        ? state.profiles
        : table === "store_pix_tests"
          ? state.attempts
          : (() => {
              throw new Error(`Unexpected table: ${table}`);
            })();
  const matches = (row: Record<string, unknown>) =>
    filters.every(([key, value]) => row[key] === value) &&
    (!or ||
      row["id"] === or.match(/id\.eq\.([^,]+)/)?.[1] ||
      ["creating", "uncertain"].includes(String(row["status"])));
  const execute = (single: boolean) => {
    let rows = dataset();
    if (operation === "insert") {
      if (
        rows.some(
          (row) =>
            row["id"] === input["id"] ||
            (row["store_id"] === input["store_id"] &&
              row["provider"] === input["provider"] &&
              ["creating", "uncertain"].includes(String(row["status"]))),
        )
      )
        return { data: null, error: { code: "23505" } };
      const row = { ...input, created_at: now, updated_at: now, transaction_id: null, result: {} };
      rows.push(row);
      rows = [row];
    } else if (operation === "upsert") {
      const old = rows.find((row) => row["store_id"] === input["store_id"]);
      if (old) Object.assign(old, input, { updated_at: now });
      else rows.push({ ...input, updated_at: now });
      rows = rows.filter((row) => row["store_id"] === input["store_id"]);
    } else {
      rows = rows.filter(matches);
      if (operation === "update") {
        if (state.failUpdate) return { data: null, error: { code: "STORAGE_ERROR" } };
        rows.forEach((row) => Object.assign(row, input));
      }
    }
    return {
      data: single ? (rows[0] ?? null) : rows.slice().reverse().slice(0, count),
      error: null,
    };
  };
  const b = {
    select: () => b,
    eq: (key: string, value: unknown) => {
      filters.push([key, value]);
      return b;
    },
    or: (value: string) => {
      or = value;
      return b;
    },
    order: () => b,
    limit: (value: number) => {
      count = value;
      return b;
    },
    insert: (value: typeof input) => {
      operation = "insert";
      input = value;
      return b;
    },
    update: (value: typeof input) => {
      operation = "update";
      input = value;
      return b;
    },
    upsert: (value: typeof input) => {
      operation = "upsert";
      input = value;
      return b;
    },
    maybeSingle: async () => execute(true),
    single: async () => execute(true),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve(execute(false)).then(resolve),
  };
  return b;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.profiles = [{ store_id: storeId, ...profile, updated_at: now }];
  state.attempts = [];
  state.stores = [{ id: storeId }, { id: otherStore }];
  state.failUpdate = false;
  state.from.mockImplementation(query);
  state.role.mockResolvedValue({ data: true, error: null });
  state.load.mockImplementation(async (store_id, provider) => ({
    store_id,
    provider,
    environment: "production",
    configuration_version: 1,
    enabled: true,
    public_data: {},
    secret_data: { api_key: "fixture-private-credential" },
    pix_config: {},
  }));
  state.create.mockImplementation(async (config: GatewayConfig) => {
    config.observe?.({ stage: "request" });
    config.observe?.({ stage: "response", http_status: 201, body: {} });
    return {
      ok: true,
      transaction_id: "test-transaction",
      amount_cents: 2000,
      qr_code: null,
      copy_paste: "00020101021226820014br.gov.bcb.pix/FIXTURE",
      expires_in: 1800,
      provider_status: "pending",
    };
  });
  state.status.mockResolvedValue({
    paid: true,
    status: "paid",
    transaction_id: "test-transaction",
    amount_cents: 2000,
  });
});

describe("Authenticated administrative Pix tests", () => {
  it("loads the selected store's saved profile without creating a charge", async () => {
    const result = await load({ data: target, context });
    expect(result.profile.customer.email).toBe("cliente@example.com");
    expect(result.attempts).toEqual([]);
    expect(state.load).toHaveBeenCalledWith(storeId, "invictuspay");
    expect(state.create).not.toHaveBeenCalled();
  });
  it("saves only the private profile, not gateway configuration or a charge", async () => {
    await save({ data: { store_id: storeId, profile }, context });
    expect(state.profiles[0]).toMatchObject({ updated_by: context.userId, store_id: storeId });
    expect(state.from.mock.calls.map((call) => call[0])).toEqual([
      "store_settings",
      "store_pix_test_profiles",
    ]);
    expect(state.create).not.toHaveBeenCalled();
    expect(state.load).not.toHaveBeenCalled();
  });
  it("rejects an invalid CPF before persisting a profile", async () => {
    await expect(
      save({
        data: {
          store_id: storeId,
          profile: { ...profile, customer: { ...profile.customer, document: "11111111111" } },
        },
        context,
      }),
    ).rejects.toThrow();
    expect(state.from).not.toHaveBeenCalled();
  });
  it.each(["load", "save", "create", "refresh"])(
    "%s checks the live administrative role before accessing private tables",
    async (operation) => {
      state.role.mockResolvedValue({ data: false, error: null });
      const run =
        operation === "load"
          ? () => load({ data: target, context })
          : operation === "save"
            ? () => save({ data: { store_id: storeId, profile }, context })
            : operation === "create"
              ? () => create({ data, context })
              : () => refresh({ data: { ...target, id: attemptId }, context });
      await expect(run()).rejects.toThrow("Acesso restrito");
      expect(state.from).not.toHaveBeenCalled();
      expect(state.load).not.toHaveBeenCalled();
      expect(state.create).not.toHaveBeenCalled();
    },
  );
  it("creates one charge in the explicit gateway, including shipping, without an order or activation", async () => {
    const result = await create({ data, context });
    expect(result.status).toBe("generated");
    expect(result.transaction_id).toBe("test-transaction");
    expect(state.create).toHaveBeenCalledTimes(1);
    const input = state.create.mock.calls[0]![1] as PixChargeInput;
    expect(input.amountCents).toBe(2000);
    expect(input.shipping!.fee).toBe(500);
    expect(input.items![0]!.unit_price).toBe(1500);
    expect(input.checkoutUrl).toBe("https://store.example/checkout-v1");
    expect(state.attempts[0]).toMatchObject({
      store_id: storeId,
      provider: "invictuspay",
      status: "generated",
      created_by: context.userId,
    });
    expect(result).not.toHaveProperty("customer");
    expect(result).not.toHaveProperty("address");
    expect(
      state.from.mock.calls.every((call) =>
        ["store_settings", "store_pix_test_profiles", "store_pix_tests"].includes(call[0]),
      ),
    ).toBe(true);
  });
  it("replays the same idempotency ID as a read, even after credentials change", async () => {
    const first = await create({ data, context });
    state.load.mockRejectedValue(new Error("configuration changed"));
    expect(await create({ data, context })).toEqual(first);
    expect(state.create).toHaveBeenCalledTimes(1);
  });
  it("blocks a concurrent tab with another ID before sending a second POST", async () => {
    let resolve: (value: unknown) => void = () => {};
    state.create.mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const first = create({ data, context });
    await vi.waitFor(() => expect(state.create).toHaveBeenCalledTimes(1));
    const second = await create({ data: { ...data, id: nextId }, context });
    expect(second.id).toBe(attemptId);
    expect(second.status).toBe("creating");
    expect(state.create).toHaveBeenCalledTimes(1);
    resolve({ ok: false, error: "Recusa local" });
    await first;
  });
  it("preserves an ambiguous POST lock across new IDs and page reopen", async () => {
    state.create.mockImplementationOnce(async (config: GatewayConfig) => {
      config.observe?.({ stage: "request" });
      throw new Error("network failed");
    });
    const first = await create({ data, context });
    expect(first.status).toBe("uncertain");
    const second = await create({ data: { ...data, id: nextId }, context });
    expect(second.id).toBe(attemptId);
    expect(second.status).toBe("uncertain");
    expect(state.create).toHaveBeenCalledTimes(1);
    expect((await load({ data: target, context })).attempts[0]!.status).toBe("uncertain");
  });
  it.each([200, 302, 408, 500, 502])(
    "HTTP %s without a usable transaction stays uncertain",
    async (http_status) => {
      state.create.mockImplementationOnce(async (config: GatewayConfig) => {
        config.observe?.({ stage: "request" });
        config.observe?.({ stage: "response", http_status, body: { message: "Não confirmado" } });
        return { ok: false, error: "Generic refusal" };
      });
      expect((await create({ data, context })).status).toBe("uncertain");
    },
  );
  it("shows the actual 422 reason and allows a fresh explicit test after a definite refusal", async () => {
    state.create.mockImplementationOnce(async (config: GatewayConfig) => {
      config.observe?.({ stage: "request" });
      config.observe?.({
        stage: "response",
        http_status: 422,
        body: {
          message: "Telefone rejeitado",
          errors: { "customer.phone": ["Informe DDD válido"] },
          secret: "fixture-private-credential",
        },
      });
      return { ok: false, error: "Alguns dados não foram aceitos" };
    });
    const rejected = await create({ data, context });
    expect(rejected.status).toBe("refused");
    expect(rejected.result.diagnostic).toMatchObject({
      http_status: 422,
      fields: ["customer.phone"],
    });
    expect(rejected.result.diagnostic!.message).toContain("Telefone rejeitado");
    expect(JSON.stringify(rejected)).not.toContain("fixture-private-credential");
    expect((await create({ data: { ...data, id: nextId }, context })).status).toBe("generated");
    expect(state.create).toHaveBeenCalledTimes(2);
  });
  it("keeps the creating lock when persistence fails after generation", async () => {
    state.failUpdate = true;
    expect((await create({ data, context })).status).toBe("creating");
    expect((await create({ data: { ...data, id: nextId }, context })).id).toBe(attemptId);
    expect(state.create).toHaveBeenCalledTimes(1);
  });
  it.each([{ configuration_version: 2 }, { profile_updated_at: "2026-11-23T12:01:00Z" }])(
    "rejects a stale configuration/profile before the POST: %j",
    async (patch) => {
      await expect(create({ data: { ...data, ...patch }, context })).rejects.toThrow(/mudaram/);
      expect(state.create).not.toHaveBeenCalled();
      expect(state.attempts).toEqual([]);
    },
  );
  it("never reads or reuses another store's attempt ID or saved test identity", async () => {
    state.attempts.push({
      id: attemptId,
      store_id: otherStore,
      provider: "invictuspay",
      status: "generated",
      result: { copy_paste: "FOREIGN-CODE" },
    });
    await expect(create({ data, context })).rejects.toThrow("Nenhuma nova solicitação");
    await expect(refresh({ data: { ...target, id: attemptId }, context })).rejects.toThrow(
      "não encontrada",
    );
    expect(state.create).not.toHaveBeenCalled();
    expect(state.status).not.toHaveBeenCalled();
    state.profiles = [{ store_id: otherStore, ...profile, updated_at: now }];
    await expect(create({ data: { ...data, id: nextId }, context })).rejects.toThrow(
      "Salve seus dados",
    );
    expect(state.create).not.toHaveBeenCalled();
  });
  it("refuses an incorrectly resolved store's gateway configuration", async () => {
    const config = await state.load(storeId, "invictuspay");
    state.load.mockResolvedValue({ ...config, store_id: otherStore });
    await expect(create({ data, context })).rejects.toThrow("Configure as credenciais");
    expect(state.create).not.toHaveBeenCalled();
  });
  it("polls only the saved provider/transaction and marks only the private test as paid", async () => {
    await create({ data, context });
    const result = await refresh({ data: { ...target, id: attemptId }, context });
    expect(result.status).toBe("paid");
    expect(state.status).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ provider: "invictuspay" }),
      "test-transaction",
      expect.any(Object),
    );
    expect(
      state.from.mock.calls.every((call) =>
        ["store_settings", "store_pix_test_profiles", "store_pix_tests"].includes(call[0]),
      ),
    ).toBe(true);
  });
  it("never forwards a status adapter's exception or credentials to the browser", async () => {
    await create({ data, context });
    state.status.mockRejectedValue(new Error("bad header fixture-private-credential"));
    await expect(refresh({ data: { ...target, id: attemptId }, context })).rejects.toThrow(
      "Não foi possível consultar o gateway",
    );
    expect(state.attempts[0]!["status"]).toBe("generated");
  });
  it("never marks a divergent amount paid or polls with replacement credentials", async () => {
    await create({ data, context });
    state.status.mockResolvedValue({ paid: true, status: "paid", amount_cents: 999 });
    await expect(refresh({ data: { ...target, id: attemptId }, context })).rejects.toThrow(
      "divergentes",
    );
    expect(state.attempts[0]!["status"]).toBe("generated");
    const config = await state.load(storeId, "invictuspay");
    state.load.mockResolvedValue({ ...config, configuration_version: 2 });
    state.status.mockClear();
    await expect(refresh({ data: { ...target, id: attemptId }, context })).rejects.toThrow(
      "credenciais mudaram",
    );
    expect(state.status).not.toHaveBeenCalled();
  });
});
