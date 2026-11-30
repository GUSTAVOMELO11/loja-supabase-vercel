import { beforeEach, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ writes: vi.fn(), versions: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (input: unknown): unknown => input;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      handler: (fn: (args: unknown) => unknown) => (args: { data: unknown; context: unknown }) =>
        fn({ ...args, data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@/lib/admin-auth-middleware", () => ({ requireAdminAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        single: async () => ({ data: { checkout: { model: "live" }, header: {} }, error: null }),
        insert: (value: unknown) => {
          calls.versions(value);
          return query;
        },
        update: (value: unknown) => {
          calls.writes(value);
          return query;
        },
        then: (resolve: (value: unknown) => unknown) => resolve({ error: null }),
      };
      return query;
    },
  },
}));
import { publishEditorTheme } from "./theme-editor.functions";
const context = {
  userId: "admin",
  supabase: {
    rpc: vi.fn().mockResolvedValue({ data: true }),
    from: () => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }),
  },
};
const input = (look = {}) => ({
  store_id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
  label: "Visual clean",
  snapshot: {
    home: {
      collection_list: {
        model: "clean",
        preset_version: 1,
        title: "Categorias",
        background: "#ffffff",
        icon_background: "#ffe7ea",
        separators: false,
        size: 85,
        layout: "grid",
        ...look,
      },
    },
  },
});
beforeEach(() => vi.clearAllMocks());
it("validates and publishes the actual collection appearance without saving versions or touching checkout activation", async () => {
  await expect(
    (publishEditorTheme as unknown as (args: unknown) => Promise<unknown>)({
      data: input(),
      context,
    }),
  ).resolves.toEqual({ ok: true });
  expect(calls.writes).toHaveBeenCalledWith(input().snapshot);
  expect(calls.versions).not.toHaveBeenCalled();
});
it("rejects invalid appearance before recording or publishing a snapshot", async () => {
  expect(() =>
    (publishEditorTheme as unknown as (args: unknown) => unknown)({
      data: input({ size: 10 }),
      context,
    }),
  ).toThrow();
  expect(calls.writes).not.toHaveBeenCalled();
  expect(calls.versions).not.toHaveBeenCalled();
});
