import type { getAdminProduct } from "@/lib/admin.functions";

export type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  title?: string;
  price: number;
  previous_price: number;
  stock: number;
  active: boolean;
  store_id?: string | null;
};

export type StoreChoice = { id: string; name: string };

export type Detail = Awaited<ReturnType<typeof getAdminProduct>>;
