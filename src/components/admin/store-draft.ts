import type { StoreSettings } from "@/lib/product-types";

export type StoreDraft = StoreSettings & { active: boolean; is_default?: boolean };
