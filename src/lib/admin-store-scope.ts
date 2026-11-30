import { z } from "zod";

export const storeScopeInput = z.object({ store_id: z.string().uuid().optional() }).refine(
  (input) => Boolean(input.store_id), { message: "Selecione uma loja.", path: ["store_id"] },
);

export function requireStoreId(storeId: string | undefined): string {
  return z.string().uuid("Selecione uma loja.").parse(storeId);
}

export function scopeStoreQuery<T extends { eq: (column: string, value: string) => T }>(query: T, storeId: string | undefined): T {
  return query.eq("store_id", requireStoreId(storeId));
}

export function assertStoreProducts(storeId: string, ids: string[], rows: Array<{ id: string; store_id: string | null }>) {
  if (ids.some((id) => !rows.some((row) => row.id === id && row.store_id === storeId))) {
    throw new Error("Produto não encontrado nesta loja.");
  }
}