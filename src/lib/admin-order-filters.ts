import { z } from "zod";

export const adminOrderFilters = z.object({
  store_id: z.string().uuid(),
  status: z.string().max(40).default(""),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).default(""),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).default(""),
});

export function scopeOrderQuery<T extends { eq: (key: string, value: string) => T }>(query: T, storeId: string): T {
  return query.eq("store_id", z.string().uuid().parse(storeId));
}